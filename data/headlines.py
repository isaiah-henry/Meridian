"""Refresh Meridian's public headline index. Retain existing links through partial outages."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode, urlsplit, quote
from urllib.request import Request, urlopen
import html
import json
import re
import time

ROOT = Path(__file__).resolve().parents[1]
ENDPOINT = 'https://api.tickertick.com/feed?'
NOW = datetime.now(timezone.utc)
ROSTER = [s for group in json.loads((ROOT/'src/stocks.json').read_text()) for s, name in group]
TOP = 'NVDA TSLA AAPL GOOGL GOOG AMZN META MSFT ANT SPCX AMD NFLX'.split()
GROUPS = [TOP[:4],TOP[4:8],TOP[8:]]
OTHERS = [s for s in ROSTER if s not in TOP]
GROUPS += [OTHERS[i:i+9] for i in range(0,len(OTHERS),9)]
last_call = 0


def get_stories(tickers):
    global last_call
    query = '(or '+' '.join('z:'+s.lower() for s in tickers)+')' if len(tickers)>1 else 'tt:'+tickers[0].lower()
    url = ENDPOINT + urlencode({'q':query,'n':200},safe=':()',quote_via=quote)
    # TickerTick allows five calls per rolling 30 seconds. Leave headroom.
    time.sleep(max(0,6.6-(time.monotonic()-last_call)))
    last_call=time.monotonic()
    req=Request(url,headers={'User-Agent':'Meridian/1.0 financial news reader'})
    with urlopen(req,timeout=28) as response:
        return json.loads(response.read(8_000_000))['stories']


def safe_link(url):
    if not isinstance(url,str) or len(url)>1500 or re.search(r'[\s<>"\\\x00-\x1f]',url):
        return False
    try:
        parsed=urlsplit(url)
        return (parsed.scheme=='https' and parsed.hostname and '.' in parsed.hostname
                and parsed.username is None and parsed.password is None and parsed.port in (None,443))
    except ValueError:
        return False


def parse(story):
    url=story.get('url','')
    if not safe_link(url):
        return
    host=urlsplit(url).hostname.removeprefix('www.')
    if host in ('reddit.com','x.com','twitter.com','youtube.com','stocktwits.com','finance.yahoo.co.jp'):
        return
    title=' '.join(html.unescape(story.get('title') or '').split())
    title=re.sub(r'\s*\|\s*\$[A-Z.]+$','',title)
    if not 14<=len(title)<=260 or re.search(r'(trading\s*view|<[^>]+>)',title+' '+url,re.I):
        return
    dt=datetime.fromtimestamp(int(story['time'])/1000,timezone.utc)
    if dt>datetime.now(timezone.utc)+timedelta(minutes=5) or dt<NOW-timedelta(days=30):
        return
    symbols={s.upper() for s in story.get('tickers') or []}
    if not symbols or len(symbols)>6:
        return
    if symbols & {'GOOG','GOOGL'}:
        symbols.update(('GOOG','GOOGL'))
    return symbols, [dt.date().isoformat(),host,title,url,len(symbols-{'GOOG'})>1,dt.isoformat(timespec='seconds')]


def run():
    dest=ROOT/'src/market.json'
    tape=json.loads(dest.read_text())
    items={s:{} for s in ROSTER}
    completed=0
    def collect(batch):
        nonlocal completed
        try:
            stories=get_stories(batch)
            if not isinstance(stories,list):
                raise ValueError('unexpected feed')
            for story in stories:
                try:
                    result=parse(story)
                except (OverflowError,ValueError,AttributeError,KeyError,TypeError):
                    continue
                if not result:
                    continue
                syms,row=result
                key=re.sub('[^a-z0-9]','',row[2].lower())[:76]
                for sym in syms.intersection(ROSTER):
                    if sym in batch or (sym in ('GOOG','GOOGL') and {'GOOG','GOOGL'}.intersection(batch)):
                        items[sym].setdefault(key,row)
            completed+=1
            print('Checked',','.join(batch),len(stories),'stories',flush=True)
        except Exception as err:
            print('Feed unavailable',batch,str(err)[:100],flush=True)
            if getattr(err,'code',None)==429:
                time.sleep(32)
    for batch in GROUPS:
        collect(batch)
        if completed==0 and batch==GROUPS[2]:
            raise RuntimeError('No successful news feeds')
    cutoff=(NOW-timedelta(hours=48)).isoformat()
    for sym,stories in items.items():
        if not any(x[5]>=cutoff for x in stories.values()) or len(stories)<3:
            collect([sym])
    if not any(items.values()):
        raise RuntimeError('No usable news returned')
    for sym,stories in items.items():
        for row in tape['news'].get(sym,[]):
            if safe_link(row[3]) and row[0]>=(NOW-timedelta(days=30)).date().isoformat():
                stories.setdefault(re.sub('[^a-z0-9]','',row[2].lower())[:76],row)
        tape['news'][sym]=sorted(stories.values(),key=lambda r:r[5] if len(r)>5 else r[0],reverse=True)[:8]
    tape['newsChecked']=datetime.now(timezone.utc).isoformat(timespec='seconds')
    tape['newsRequestsCompleted']=completed
    tmp=dest.with_suffix('.news.tmp')
    tmp.write_text(json.dumps(tape,separators=(',',':'),allow_nan=False))
    tmp.replace(dest)
    print('Stocks with headlines',sum(bool(v) for v in tape['news'].values()))


if __name__=='__main__':
    run()

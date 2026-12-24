"""Check that Lician's public earnings card shows an upcoming analyst EPS consensus.
Only keep coverage flags. The prices and projections remain inside the official widget.
"""
from datetime import datetime, timezone
from html import unescape
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request,urlopen
import json
import re
import time

ROOT=Path(__file__).resolve().parents[1]
DEST=ROOT/'src/consensus.json'


def check(sym):
    url='https://lician.com/embed/earnings/'+sym.lower()
    req=Request(url,headers={'User-Agent':'Meridian/1.0 embedded earnings widget availability check'})
    try:
        with urlopen(req,timeout=20) as response:
            markup=response.read(200000).decode('utf8')
    except HTTPError as exc:
        if exc.code==404:
            return 'unlisted'
        raise
    markup=re.sub(r'<(script|style)[^>]*>.*?</\1>',' ',markup,flags=re.S)
    text=' '.join(unescape(re.sub('<[^>]*>',' ',markup)).split())
    if 'Data by Lician' not in text:
        raise ValueError('Unexpected widget')
    date=re.search(r'Next report ([A-Za-z]{3} \d{1,2}, 20\d\d)',text)
    forecast=re.search(r'EPS consensus [($−+\-€£¥\s]*\d[\d,]*(\.\d+)?\)? Analyst consensus',text)
    if date and forecast and datetime.strptime(date[1],'%b %d, %Y').date()>=datetime.now(timezone.utc).date():
        return 'consensus'
    return 'history'


def run():
    result=json.loads(DEST.read_text()) if DEST.exists() else {}
    verified=0
    for sym,name in sorted(item for group in json.loads((ROOT/'src/stocks.json').read_text()) for item in group):
        if sym=='GOOG':
            continue
        try:
            status=check(sym)
            result[sym]={'status':status,'checked':datetime.now(timezone.utc).date().isoformat()}
            verified+=1
            print(sym,status,flush=True)
        except Exception as exc:
            print(sym,str(exc)[:120],flush=True)
            result.setdefault(sym,{'status':'unknown','checked':None})
            if getattr(exc,'code',None) in (403,429):
                break
        time.sleep(0.8)
    if verified<80:
        raise RuntimeError('Unable to verify coverage, retained previous earnings card map')
    tmp=DEST.with_suffix('.tmp')
    tmp.write_text(json.dumps(result,sort_keys=True))
    tmp.replace(DEST)
    print('Available EPS consensus cards',sum(v['status']=='consensus' for v in result.values()))


if __name__=='__main__':
    run()

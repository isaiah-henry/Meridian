"""Build a dated daily-price tape  from AlphaDojo Parquet snapshots."""
import argparse
import datetime as dt
import hashlib
import json
import math
import shutil
import tempfile
from pathlib import Path
from urllib.request import urlopen


import duckdb

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://huggingface.co/datasets/AlphaDojo/dojo_stock_{}/resolve/main/data.parquet'
symbols = {item[0] for group in json.loads((ROOT/'src/stocks.json').read_text()) for item in group}


def fetch(folder, key):
    with urlopen(SOURCE.format(key), timeout=120) as response, (folder/(key+'.parquet')).open('wb') as out:
        shutil.copyfileobj(response, out)


def market(folder):
    prices = {k: [] for k in sorted(symbols)}
    rows = duckdb.sql("""SELECT symbol,cast(bar_time as date),open,high,low,close,vol
        FROM read_parquet(?) WHERE kline_t='1D' AND symbol IN (SELECT unnest(?))
        ORDER BY 2 DESC""", params=[str(folder/'kline.parquet'),list(symbols)]).fetchall()
    sessions = sorted({row[1] for row in rows})[-253:]
    end = sessions[-1]
    if end > dt.datetime.now(dt.timezone.utc).date():
        raise ValueError("Future price")
    normalized = 0
    for sym,date,o,h,l,c,v in reversed(rows):
        if date < sessions[0]:
            continue
        if date not in sessions or not all(math.isfinite(x) and x > 0 for x in [o,h,l,c,v]):
            raise ValueError((sym,date))
        if prices[sym] and prices[sym][-1][0]>=str(date):
            raise ValueError('duplicate bar')
        if not l <= c <= h or not l <= o <= h:
            # The reported opening auction occasionally falls outside the continuous range.
            if not l <= c <= h or not l*.99 <= o <= h*1.01:
                raise ValueError((sym,date,'invalid range'))
            l, h = min(o,l), max(o,h)
            normalized += 1
        prices[sym].append([str(date),*[round(x,4) for x in (o,h,l,c)],int(v)])
    for sym,bars in prices.items():
        if len(bars)<2 or [r[0] for r in bars[-2:]] != list(map(str,sessions[-2:])):
            raise ValueError(sym+' missing latest session')
    print(end,len(prices),'stocks,',sum(map(len,prices.values())),'daily bars,',normalized,'ranges including opening print')
    return dict(date=str(end),sessions=list(map(str,sessions)),prices=prices,normalized=normalized)


def build(folder):
    target=ROOT/'src/market.json'
    previous=json.loads(target.read_text())
    with (folder/'kline.parquet').open('rb') as f:
        digest=hashlib.file_digest(f,'sha256').hexdigest()
    tape=market(folder)
    if previous['date']>tape['date']:
        raise ValueError('Stale market snapshot')
    previous.update(tape)
    previous['priceDigest']=digest
    tmp=target.with_suffix('.tmp')
    tmp.write_text(json.dumps(previous,separators=(',',':'),allow_nan=False))
    tmp.replace(target)


def refresh():
    tree='https://huggingface.co/api/datasets/AlphaDojo/dojo_stock_kline/tree/main'
    previous=json.loads((ROOT/'src/market.json').read_text())
    with urlopen(tree,timeout=30) as r:
        digest=next(x['lfs']['oid'] for x in json.load(r) if x['path']=='data.parquet')
    if previous.get('priceDigest')==digest:
        print('Unchanged source, latest close',previous['date'])
        return
    with tempfile.TemporaryDirectory() as tmp:
        folder=Path(tmp)
        fetch(folder,'kline')
        build(folder)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--from-dir',type=Path)
    args=parser.parse_args()
    if args.from_dir:
        build(args.from_dir)
    else:
        refresh()

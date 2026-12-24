"""Build a complete SEC snapshot. Requires a real contact in SEC_USER_AGENT."""
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import time
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

BASE = Path(__file__).resolve().parent
DEST = BASE.parent / 'src' / 'financials.json'


def fetch(cik, target, contact):
    url = f'https://data.sec.gov/api/xbrl/companyfacts/CIK{cik:010d}.json'
    request = Request(url, headers={'User-Agent': contact, 'Accept': 'application/json'})
    for attempt in range(4):
        time.sleep(0.55 if attempt == 0 else 15 * 2 ** (attempt - 1))
        try:
            with urlopen(request, timeout=45) as response:
                body = response.read()
            record = json.loads(body)
            if int(record['cik']) != cik or not record['facts']:
                raise ValueError(f'Unexpected issuer or empty response for {cik}')
            target.write_bytes(body)
            return
        except (URLError, TimeoutError, json.JSONDecodeError) as exc:
            if isinstance(exc, HTTPError) and exc.code < 500 and exc.code != 429:
                raise
            if attempt == 3:
                raise


def main():
    contact = os.environ.get('SEC_USER_AGENT', '').strip()
    if '@' not in contact or ' ' not in contact or not contact.isascii() or not contact.isprintable():
        sys.exit('Set SEC_USER_AGENT to a project name and valid contact email.')
    roster = json.loads((BASE / 'ciks.json').read_text())
    if len(set(roster.values())) != 100 or roster['GOOG'] != roster['GOOGL']:
        sys.exit('Review issuer mapping before refreshing.')
    with TemporaryDirectory(dir=DEST.parent) as folder:
        raw = Path(folder)
        for symbol, cik in roster.items():
            if symbol != 'GOOG':
                print(f'Checking {symbol}', flush=True)
                fetch(cik, raw / (symbol + '.json'), contact)
        cutoff = datetime.now(timezone.utc).date().isoformat()
        staged = raw / 'financials.json'
        subprocess.run([sys.executable, str(BASE / 'prepare.py'), str(raw), cutoff, str(staged)], check=True)
        staged.replace(DEST)


if __name__ == '__main__':
    main()

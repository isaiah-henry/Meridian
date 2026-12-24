"""Refresh in a private staging folder. Publish only a tested snapshot."""
from datetime import datetime, timezone
from pathlib import Path
import argparse
import fcntl
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

ROOT=Path(__file__).resolve().parents[1]
FILES={'prices':('market.py','market.json'),'news':('headlines.py','market.json'),
       'statements':('refresh.py','financials.json'),'consensus':('consensus.py','consensus.json')}


def replace(src,dest):
    dest.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=dest.parent,delete=False) as tmp:
        staged=Path(tmp.name)
        with src.open('rb') as inp:
            shutil.copyfileobj(inp,tmp)
        os.fchmod(tmp.fileno(),0o644)
    staged.replace(dest)


def run(args):
    local=args.local
    now=datetime.now(timezone.utc)
    contact=os.environ.pop('SEC_USER_AGENT','')
    if local:
        if (local/'sec-contact').exists():
            contact=(local/'sec-contact').read_text().strip()
        state=local/'status.json'
        status=json.loads(state.read_text()) if state.exists() else {}
    else:
        status={}
    plan=[key for key in FILES if key in args.jobs or not args.jobs]
    failures=[]
    changes=[]
    with tempfile.TemporaryDirectory(prefix='meridian-') as temp:
        project=Path(temp)/'Meridian-Nova'
        shutil.copytree(ROOT,project,ignore=shutil.ignore_patterns('.git','__pycache__','node_modules','public','.venv','.env*'))
        for key in plan:
            script,filename=FILES[key]
            previous=status.get(key,{}).get('success',0)
            if local and not args.force:
                if key in ('statements','consensus') and datetime.fromtimestamp(previous,timezone.utc).date()==now.date():
                    continue
                if key=='news' and time.time()-previous<7200:
                    continue
            if key=='statements' and not contact:
                print('No SEC contact configured. Keeping saved statements.',flush=True)
                continue
            status.setdefault(key,{})['attempt']=int(time.time())
            print('Refreshing',key,now.isoformat(),flush=True)
            try:
                env=dict(os.environ)
                if key=='statements':
                    env['SEC_USER_AGENT']=contact
                subprocess.run([sys.executable,'-u','data/'+script],cwd=project,env=env,check=True,timeout=1800)
                changes.append(key)
            except (subprocess.SubprocessError,OSError) as err:
                print('Retaining previous',key,str(err),flush=True)
                failures.append(key)
        if changes or args.verify:
            node=args.node or 'node'
            for script in ('build.mjs','tests/check.cjs','tests/financials.cjs'):
                subprocess.run([node,script],cwd=project,check=True,timeout=120)
            # Generated output never includes the SEC contact or local scheduler state.
            for f in ('index.html','coverage.csv'):
                if contact and contact.split()[-1] in (project/f).read_text():
                    raise ValueError('Private contact in public output')
            for f in set('src/'+FILES[k][1] for k in changes)|{'coverage.csv','index.html'}:
                replace(project/f,ROOT/f)
            if args.output:
                replace(project/'index.html',args.output)
                replace(project/'coverage.csv',args.output.with_name(args.output.stem+'-coverage.csv'))
            for key in changes:
                status[key]['success']=int(time.time())
            status['lastBuild']=datetime.now(timezone.utc).isoformat()
        status['errors']=failures
        status['lastRun']=datetime.now(timezone.utc).isoformat()
        if local:
            tmp=state.with_suffix('.tmp')
            tmp.write_text(json.dumps(status,indent=2))
            tmp.replace(state)
        print('Completed',json.dumps(status),flush=True)
        if failures and changes and args.allow_partial:
            print('::warning::Kept previous data for ' + ', '.join(failures))
            return 0
        return 1 if failures else 0


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--local',type=Path,help='Private scheduler state folder')
    parser.add_argument('--node')
    parser.add_argument('--output',type=Path)
    parser.add_argument('--allow-partial',action='store_true',help='Publish validated partial updates when a feed fails')
    parser.add_argument('--force',action='store_true')
    parser.add_argument('--verify',action='store_true')
    parser.add_argument('jobs',nargs='*')
    options=parser.parse_args()
    if set(options.jobs)-set(FILES):
        parser.error('Unknown refresh task')
    if options.local:
        options.local.mkdir(mode=0o700,exist_ok=True)
        lock=(options.local/'update.lock').open('a')
        try:
            fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError:
            sys.exit('Refresh already running')
    sys.exit(run(options))

"""Normalise public company facts and segment data into a dated, static snapshot."""
from datetime import date,timedelta
from pathlib import Path
from collections import defaultdict
import json,csv,sys
base=Path(__file__).resolve().parent
root=Path(sys.argv[1]) if len(sys.argv)>1 else base/'raw'
tick=json.loads((base/'ciks.json').read_text())
# The scheduled job passes a UTC cutoff and a staging file. Offline rebuilds
# default to the original archived date.
refresh=len(sys.argv)>2
asof=date.fromisoformat(sys.argv[2]).isoformat() if refresh else '2026-12-23'
output=Path(sys.argv[3]) if refresh else base.parent/'src'/'financials.json'
tags={
'r':'Revenues RegulatedAndUnregulatedOperatingRevenue Revenue RevenueFromContractWithCustomerExcludingAssessedTax RevenueFromContractWithCustomerIncludingAssessedTax SalesRevenueNet',
'n':'NetIncomeLoss ProfitLossAttributableToOwnersOfParent ProfitLoss',
'o':'OperatingIncomeLoss ProfitLossFromOperatingActivities',
'g':'GrossProfit',
'd':'ResearchAndDevelopmentExpense ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost',
'e':'EarningsPerShareDiluted DilutedEarningsLossPerShare EarningsPerShareBasicAndDiluted',
'a':'Assets','l':'Liabilities','b':'StockholdersEquity EquityAttributableToOwnersOfParent Equity StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest',
'c':'CashAndCashEquivalentsAtCarryingValue CashAndCashEquivalents',
'v':'CommonStockDividendsPerShareDeclared DividendsRecognisedAsDistributionsToOwnersPerShare',
'p':'PaymentsOfDividendsCommonStock PaymentsOfDividends DividendsPaidClassifiedAsFinancingActivities',
'f':'NetCashProvidedByUsedInOperatingActivities CashFlowsFromUsedInOperatingActivities',
'i':'NetCashProvidedByUsedInInvestingActivities CashFlowsFromUsedInInvestingActivities',
'j':'NetCashProvidedByUsedInFinancingActivities CashFlowsFromUsedInFinancingActivities',
'x':'PaymentsToAcquirePropertyPlantAndEquipment PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities',
's':'CommonStockSharesOutstanding NumberOfSharesOutstanding',
'h':'WeightedAverageNumberOfDilutedSharesOutstanding AdjustedWeightedAverageShares DilutedWeightedAverageShares',
}
def days(a,b):return (date.fromisoformat(b)-date.fromisoformat(a)).days+1
def normalise(t):
 d=json.load(open(root/(t+'.json')))
 assert int(d['cik'])==tick[t]
 g=d['facts'].get('us-gaap',d['facts'].get('ifrs-full',{}))
 cur={'PDD':'CNY','ASML':'EUR','FER':'EUR','CCEP':'EUR'}.get(t,'USD')
 facts=defaultdict(dict)
 originals=defaultdict(dict)
 for key,names in tags.items():
  unit=cur+'/shares' if key in 'ev' else 'shares' if key in 'sh' else cur
  for k,tag in enumerate(names.split()):
   for r in g.get(tag,{}).get('units',{}).get(unit,[]):
    if r['filed']>asof or r['end']<'2019-01-01' or r['form'].split('/')[0] not in ['10-K','10-Q','20-F','40-F','6-K','8-K']:continue
    start=r.get('start','')
    if (key in 'albcs')!= (not start):continue
    duration=days(start,r['end']) if start else 0
    typ='I' if not duration else 'Q' if 76<=duration<=104 else 'Y' if 350<=duration<=380 else 'H' if 165<=duration<=198 else 'N' if 255<=duration<=290 else None
    if not typ:continue
    score=(r['filed'],-k)
    uid=(typ,r['end'])
    original=originals[uid].get(key)
    if original is None or r['filed']<original[0]:originals[uid][key]=(r['filed'],r['val'])
    if key not in facts[uid] or score>facts[uid][key][0]:
     facts[uid][key]=(score,r['val'],start,tag)
 # Use one reporting currency and avoid predecessor / non-consolidated records.
 for uid,vals in list(facts.items()):
  typ,end=uid
  if typ not in ['Y','H','N']:continue
  prev={'Y':'N','H':'Q','N':'H'}[typ]
  earlier=next((e for (p,e) in facts if p==prev and 76<=days(e,end)-1<=104),None)
  if not earlier:continue
  prior=facts[prev,earlier]
  out=facts['Q',end]
  for key in 'rnogdpfijx':
   if key in out or key not in vals or key not in prior:continue
   a,b=vals[key],prior[key]
   # Reject mismatched restatements such as a recast fiscal year against an unrevised nine-month total.
   orig_a=originals[typ,end][key][1];orig_b=originals[prev,earlier][key][1]
   if (orig_a!=a[1]) != (orig_b!=b[1]) and abs((orig_a-orig_b)-(a[1]-b[1]))>max(1,abs(orig_a-orig_b))*.025:continue
   if key in 'px' and a[1]<b[1]:continue
   if key=='r' and a[1]<=b[1]:continue
   if a[2]==b[2] and a[3]==b[3]:
    out[key]=(a[0],a[1]-b[1],a[2],a[3]);out['derived']=out.get('derived','')+key
 result={'unit':cur,'y':[],'q':[]}
 for (typ,end),v in sorted(facts.items()):
  if typ not in ('Y','Q') or end<'2020' or 'r' not in v or not any(k in v for k in 'neog'):continue
  if t=='NBIS' and end<'2023':continue
  item={'end':end}
  for k,value in {**v,**facts.get(('I',end),{})}.items():
   if k=='derived':item['calc']=value;continue
   item[k]=round(value[1],5)
  if t=='AAPL' and typ=='Q' and end=='2026-09-26':item.setdefault('e',2.1)
  result[typ.lower()].append(item)
 result['y']=result['y'][-7:];result['q']=result['q'][-14:]
 # Avoid comparing older EPS in pre-split units with restated per-share figures.
 for rows in [result['q'],result['y']]:
  for j in range(len(rows)-1,0,-1):
   old,new=rows[j-1],rows[j]
   if old.get('h') and new.get('h') and not .56 < new['h']/old['h'] < 1.8:
    for v in rows[:j]:
     for k in ['e','v','h']:v.pop(k,None)
    break
 return result
data={t:normalise(t) for t in tick if t!='GOOG'}
# Anthropic's company facts snapshot contains only fee metadata.
fallback_y=[dict(end=str(y)+'-12-31',r=r*1000000,n=n*1000000,o=o*1000000,e=e) for y,r,n,o,e in [(2023,41,-1531,-551,-1.42),(2024,386,-8309,-2980,-5.43),(2025,4585,-41965,-8060,-23.04)]]
fallback_q=[dict(end=day,r=r*1000000,n=n*1000000) for day,r,n in zip(['2025-03-31','2025-06-30','2025-09-30','2025-12-31','2026-03-31','2026-06-30','2026-09-30'],[376,787,1382,2040,4731,11555,16956],[-6592,-6377,-12138,-16858,-14439,-66309,-23291])]
for freq,fallback,size in [('y',fallback_y,7),('q',fallback_q,14)]:
 rows={x['end']:x for x in fallback}
 rows.update({x['end']:x for x in data['ANT'][freq]})
 data['ANT'][freq]=[rows[k] for k in sorted(rows)[-size:]]
# Direct company disclosures for missing per-share facts. Monster annual data adjusted for 2026 two-for-one split.
for name,mode,amounts in [
 ('ABNB','y',{'2023-12-31':7.24,'2024-12-31':4.11,'2025-12-31':4.03}),
 ('MNST','y',{'2023-12-31':1.54/2,'2024-12-31':1.49/2,'2025-12-31':1.94/2}),
 ('MNST','q',{'2025-09-30':.27,'2026-09-30':.29})]:
 for row in data[name][mode]:
  if row['end'] in amounts:row.setdefault('e',amounts[row['end']])
if refresh:
 # Retain historical sources, dropping splits that no longer reconcile after restatements.
 previous=json.loads((base.parent/'src'/'financials.json').read_text())
 if data.keys()!=previous.keys():raise ValueError('Roster changed, review issuer mapping')
 for symbol,d in data.items():
  old=previous[symbol]
  for freq in ('q','y'):
   if old[freq] and (not d[freq] or d[freq][-1]['end']<old[freq][-1]['end']):
    raise ValueError('Regressed reporting date for '+symbol)
   for row in d[freq]:
    if date.fromisoformat(row['end']).isoformat()!=row['end'] or row['end']>asof:raise ValueError(symbol)
  d['checked']=asof
  for key in ('wiki','cap'):
   if key in old:d[key]=old[key]
  revenue={x['end']:x['r'] for x in d['y']}
  for key in ('segment','revenue'):
   for end,parts in old.get(key,[]):
    if revenue.get(end) and abs(sum(n for _,n in parts)/revenue[end]-1)<=.012:
     d.setdefault(key,[]).append([end,parts])
else:
 caps=defaultdict(dict)
 for row in json.load(open(root/'capwik.json'))['results']['bindings']:
  t=row['ticker']['value']
  if t not in data:continue
  day=row['date']['value'][:10];cap=float(row['cap']['value'])
  if day>asof or (t=='AMZN' and cap<1e11):continue
  caps[t][day[:4]]=(day,int(cap))
  data[t]['wiki']=row['co']['value'].split('/')[-1]
 for t,d in caps.items():data[t]['cap']=sorted(d.values())[-7:]
 segments=defaultdict(list)
 for r in csv.DictReader(open(root/'segments.csv')):
  t=r['ticker']
  if t=='GOOG':continue
  if t not in data or int(r['cik'])!=tick[t] or r['line_type'] not in ('revenue','segment') or r['filed_at']>asof:continue
  if r['currency']!=data[t]['unit']:continue
  segments[t,r['line_type'],r['period_end']].append([r['label'],int(float(r['amount']))])
 for (t,kind,end),rows in sorted(segments.items()):
  yr=next((y for y in data[t]['y'] if y['end']==end),None)
  if not yr or len(rows)<2 or any(x[1]<=0 for x in rows) or abs(sum(x[1] for x in rows)/yr['r']-1)>.012:continue
  data[t].setdefault(kind,[]).append([end,rows])
for t,x in data.items():
 if not x['y'] or not x['q'] or x['y'][-1]['end']<'2025' or 'e' not in x['y'][-1]:print(t,[(k,len(x[k]), x[k][-1]['end'] if x[k] else '-') for k in ('y','q')])
print({key:sum(bool(x.get(key)) for x in data.values()) for key in ['y','q','cap','segment','revenue']})
print('segments',sum(bool(x.get('segment') or x.get('revenue')) for x in data.values()))
output.write_text(json.dumps(data,separators=(',',':'),allow_nan=False))

"""Pure reference policy, not the game reducer. Input = committed round-start snapshot.
Run with Python 3. No dependencies. Port this contract to TypeScript and compare fixtures.
"""
from copy import deepcopy

def fnv(text):
 h=2166136261
 for b in text.encode('utf-8'):
  h=((h^b)*16777619)&0xffffffff
 return h

def special(kind):
 return {'kind':kind,'name':'Repair weapons' if kind=='repair' else 'Attempting to flee','damage':0,'target':None,'systemDamage':0,'amount':1 if kind=='repair' else 0,'interruptible':True,'note':'Weapons disabled: restore one integrity.' if kind=='repair' else 'Escapes if its engines still work at resolution.'}

def choose(d,s):
 """Returns a copy of an intent plus an explanation. Does not mutate state or consume RNG."""
 e=s['enemy']; w=e['systems']['weapons']; sh=e['systems']['shields']; eng=e['systems']['engines']
 def result(i,why): return deepcopy(i),why
 if e['hull']<=0: raise ValueError('Destroyed ship cannot choose an intent')
 if d['canFlee'] and e['hull']<=d['fleeHullThreshold'] and eng>0: return result(special('flee'),'Hull threshold reached; engines operational.')
 # Fixed patterns retain the exact order, including an occasional wasted recharge/repair.
 if d['ai']['mode']=='pattern':
  i=d['pattern'][s['patternIndex']%len(d['pattern'])]
  return result(special('repair'),'Weapons disabled: emergency repair.') if i['kind']=='attack' and w==0 else result(i,'Published repeating pattern.')
 if w==0:return result(special('repair'),'Weapons disabled: emergency repair.')
 p=d['ai']; entries=[]; r=s['round']; player=s['player']; mem=s['memory']; deficit=max(0,d['shield']-e['shield'])
 for n,i in enumerate(d['pattern']):
  if i['kind']!='attack':continue
  t=i['target']; integrity=player['systems'][t]; effective=max(0,i['damage']-player['shield']); heavy=int(i['systemDamage']>1 or i['damage']>=7)
  score=6+p['targetWeights'].get(t,0)+p['pressureWeight']*int(effective>0)+min(2,effective)+p['heavyWeight']*heavy
  score+=2 if integrity==1 else 0
  if integrity==0:score-=5
  if heavy and mem['lastHeavyRound']==r-1:score-=5
  if mem['consecutiveAttacks']>=2:score-=5
  entries.append((score,n,i,f'Attack score {score}; target {t}, integrity {integrity}, shield snapshot {player["shield"]}.'))
 # Voluntary recovery is bounded, never a full-shield stall. Emergency repairs remain legal.
 for n,i in enumerate(d['pattern']):
  if i['kind']=='recharge' and sh>0 and deficit>=2 and r-mem['lastRechargeRound']>=2:
   score=4+p['rechargeWeight']+min(deficit,i['amount'])+int(e['hull']*2<=d['hull'])*2
   entries.append((score,n,i,f'Recharge score {score}; shield deficit {deficit}.'))
 if w<3 and mem['voluntaryRepairs']<3 and r-mem['lastRepairRound']>=2:
  score=3+p['repairWeight']+(3 if w==1 else 0)
  entries.append((score,len(d['pattern']),special('repair'),f'Repair score {score}; weapons integrity {w}.'))
 assert entries
 # A stable hash (not PRNG draw) breaks ties across seeds. Include candidate index for uniqueness.
 def key(x):return (x[0],fnv(f'{s["seed"]}:{s["encounterKey"]}:{d["id"]}:{r}:{x[1]}'),-x[1])
 score,n,i,why=max(entries,key=key)
 return result(i,why)

def resolve_intent_after_orders(planned,enemy,ion_hit=False):
 """Resolve only the intent selection, not damage, defense or retreat rewards."""
 if enemy['hull']<=0:return None,'Enemy destroyed before acting.'
 if planned['kind']=='attack' and enemy['systems']['weapons']==0:return special('repair'),'Weapons disabled; attack becomes repair.'
 if planned['kind']=='attack' and ion_hit and planned['interruptible']:return None,'Ion interrupted the announced attack.'
 # recharge at broken shields / flee at broken engines: existing reducer logs zero effect.
 return deepcopy(planned),'Announced action retained.'

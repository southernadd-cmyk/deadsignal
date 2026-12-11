from pathlib import Path
import json,sys,zipfile,itertools,collections
root=Path(__file__).resolve().parents[2]; d=json.loads((root/'content/dead-signal/factions.content03.json').read_text()); groups={g['id']:g for g in d['organisations']}; rules=d['standingRules']; standings=set(rules['ids']); assert len(groups)==6 and standings=={'relay_authority','free_haulers','choir_of_silence'}
assert {g['id'] for g in groups.values() if g['parentId'] is None}==standings
assert all(g['standingId'] in standings and (g['parentId'] is None or g['parentId']==g['standingId']) for g in groups.values())
assert sorted(v for t in rules['tiers'] for v in range(t['min'],t['max']+1))==list(range(-3,4)); assert all(set(g['dialogueByTier'])=={t['id'] for t in rules['tiers']} for g in groups.values())
pairs=[frozenset((r['groupA'],r['groupB'])) for r in d['relations']];assert len(pairs)==15 and set(pairs)==set(map(frozenset,itertools.combinations(groups,2)))
resources={'fuel','supplies','scrap','parts'}; clues={'relay_log','echo_map','crew_manifest','source_key'}; assets={g['artPath'] for g in groups.values()}; stats=collections.Counter(); es=d['encounters']; assert len(es)==18 and len({e['id'] for e in es})==18;assert collections.Counter(e['organisationId'] for e in es)==dict.fromkeys(groups,3)
for e in es:
 assert e['oncePerRun'] and e['startSceneId']=='start' and set(e['sectorIds'])<={'the_drift','the_shattered_relay','the_quiet_beyond'} and e['sectorIds']
 assert len(e['scenes'])==1
 for s in e['scenes']:
  assert s['id']=='start' and s['text']; assets.update([s['art']['path'],s['art']['fallbackPath']]); assert len(s['choices'])==4 and len({c['id'] for c in s['choices']})==4
  assert any(c['id']=='leave' and not c['requirements'] and not c['outcomes']['fixed']['effects'] for c in s['choices'])
  for c in s['choices']:
   stats['authored_choices' if c['id']!='leave' else 'exit_choices']+=1; assert c['label'] and c['preview']; check=c.get('check'); stats['skill_checks']+=bool(check)
   assert set(c['outcomes'])==({'success','failure'} if check else {'fixed'})
   if check: assert check['threshold']==2 and check['qualifiedSuccessPercent']==75 and check['unqualifiedSuccessPercent']==40 and check['skill'] in {'engineering','navigation','diplomacy'} and check['requiresConsciousCrew']
   mins={r['id']:r['value'] for r in c['requirements'] if r['type']=='minResource'}
   for r in c['requirements']:
    assert (r['type']=='minResource' and r['id'] in resources and r['value']>0) or (r['type']=='hasClue' and r['id'] in clues)
   for o in c['outcomes'].values():
    stats['outcomes']+=1; assert o['text'] and o['next']=={'type':'resolve'}; costs=collections.Counter()
    for f in o['effects']:
     assert f['id'] in {'resourceDelta':resources,'standingDelta':standings,'addClue':clues}[f['type']]
     if f['type']!='addClue': assert isinstance(f['delta'],int) and f['delta']!=0
     if f['type']=='resourceDelta' and f['delta']<0: costs[f['id']]-=f['delta']
    assert all(mins.get(k,0)>=v for k,v in costs.items())
# Cross-pack references and ID collisions, if earlier packs are beside this one.
parent=root.parent; cross=[]
for num,name in [(1,'encounters'),(2,'crew')]:
 p=parent/f'DEAD_SIGNAL_CONTENT0{num}'/'content/dead-signal'/f'{name}.content0{num}.json'
 if p.exists():
  prior=json.loads(p.read_text()); assert not set(e['id'] for e in es)&{e['id'] for e in prior.get('encounters',[])+prior.get('recruitEncounters',[])};cross.append(f'CONTENT0{num}')
if len(sys.argv)>1:
 public=Path(sys.argv[1]);assert all((public/a).is_file() for a in assets); art='verified public folder'
else:
 z=parent/'DEAD_SIGNAL_ART_PACK_04.zip';art='not checked: provide public folder'
 if z.exists():
  with zipfile.ZipFile(z) as f: assert all('public/'+a in f.namelist() for a in assets)
  art='verified against ART04 ZIP'
report={'organisations':len(groups),'standing_tracks':len(standings),'political_relationships':len(pairs),'tier_dialogue_lines':sum(len(g['dialogueByTier']) for g in groups.values()),'missions':len(es),**stats,'art':art,'cross_pack_checks':cross,'status':'structural validation passed; runtime, economy balance and physical switch tests outstanding'}
(root/'docs/content03/validation-report.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))

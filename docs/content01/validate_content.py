from pathlib import Path
from collections import Counter
import json,sys,zipfile
root=Path(__file__).resolve().parents[2]
p=json.loads((root/'content/dead-signal/encounters.content01.json').read_text())
assert p['schemaVersion']=='1.0.0-proposed'
es=p['encounters'];assert len(es)==100 and len({e['id'] for e in es})==len({e['title'] for e in es})==100
cats=Counter(e['category'] for e in es);assert len(cats)==10 and set(cats.values())=={10}
allowed={'resourceDelta':{'fuel','supplies','scrap','parts','hull','oxygen'},'integrityDelta':{'bridge','reactor','weapons','shields','engines','life_support','medbay','cargo'},'standingDelta':{'relay_authority','free_haulers','choir_of_silence'},'crewDelta':{'morale','fatigue','crew_hp'},'addClue':{'relay_log','echo_map','crew_manifest','source_key'},'recruit':{'sana','tomas','elias','vesper','amara','kit','dax','lyra','rafi'}}
stats=Counter();assets=set();catalog=['# CONTENT01 — Encounter catalogue','', '| ID | Category | Title | Scenes |','|---|---|---|---:|']
for e in es:
    scenes={s['id']:s for s in e['scenes']};assert len(scenes)==len(e['scenes']) and e['startSceneId'] in scenes and e['oncePerRun']
    catalog.append(f"| {e['id']} | {e['category']} | {e['title']} | {len(scenes)} |")
    visited=set()
    def check_scene(sid,ancestors):
        assert sid not in ancestors, (e['id'],sid,'cycle');visited.add(sid);s=scenes[sid];assert s['text'] and s['title'];cs=s['choices'];assert 3<=len(cs)<=4 and len({c['id'] for c in cs})==len(cs)
        assets.update([s['art']['path'],s['art']['fallbackPath']]);assert set(s['art']['requiredLivingCrewIds'])<={'mara','ivo','nia'}
        assert any(not c['requirements'] and 'check' not in c for c in cs), (e['id'],sid,'no unconditional choice')
        for c in cs:
            assert c['label'] and c['preview'] and isinstance(c['confirm'],bool);stats['choice_entries']+=1;stats['exit_choices']+=c['id']=='leave'
            check=c.get('check');assert set(c['outcomes'])==({'success','failure'} if check else {'fixed'});stats['skill_checks']+=bool(check)
            if check:assert check['skill'] in {'navigation','engineering','gunnery','medicine','diplomacy'} and 0<check['unqualifiedSuccessPercent']<check['qualifiedSuccessPercent']<100
            for r in c['requirements']:
                if r['type']=='minResource':assert r['id'] in {'fuel','supplies','scrap','parts'} and r['value']>0
                elif r['type']=='hasClue':assert r['id'] in allowed['addClue']
                elif r['type']=='canRecruit':assert r['id'] in allowed['recruit']
                elif r['type']=='minStanding':assert r['id'] in allowed['standingDelta'] and -3<=r['value']<=3
                else:raise AssertionError(r)
            for o in c['outcomes'].values():
                stats['outcomes']+=1;assert o['text'];mins={r['id']:r['value'] for r in c['requirements'] if r['type']=='minResource'};spent=Counter()
                for ef in o['effects']:
                    assert ef['id'] in allowed[ef['type']],ef
                    if 'delta' in ef:assert isinstance(ef['delta'],int) and ef['delta']
                    if ef['type']=='resourceDelta' and ef['id'] in {'fuel','supplies','scrap','parts'} and ef['delta']<0:spent[ef['id']]+=-ef['delta']
                    if ef['type']=='recruit':assert {'type':'canRecruit','id':ef['id']} in c['requirements']
                assert all(mins.get(k,0)>=v for k,v in spent.items())
                n=o['next'];assert n['type'] in {'resolve','combat','scene'}
                if n['type']=='combat':assert n['enemyId'] in {'raider','drone','interceptor','sentinel'};stats['combat_outcomes']+=1
                if n['type']=='scene':assert n['sceneId'] in scenes;check_scene(n['sceneId'],ancestors|{sid})
    check_scene(e['startSceneId'],set());assert visited==set(scenes)
    stats['scenes']+=len(scenes)
assert stats['scenes']==110 and stats['choice_entries']-stats['exit_choices']==330
if len(sys.argv)>1:
    public=Path(sys.argv[1]);assert all((public/a).is_file() for a in assets)
    art_check='All referenced images found under '+str(public)
else:
    parent=root.parent
    zips=[parent/f'DEAD_SIGNAL_ART_PACK_{n:02d}.zip' for n in (4,5)]
    if all(z.exists() for z in zips):
        paths=set()
        for z in zips:
            with zipfile.ZipFile(z) as f:paths.update(f.namelist())
        assert all('public/'+a in paths for a in assets),assets
        art_check='All referenced images found in ART04/ART05 ZIPs'
    else:art_check='Image existence not checked (provide public directory argument)'
(root/'docs/content01/catalog.md').write_text('\n'.join(catalog)+'\n')
report={'encounters':len(es),'categories':dict(cats),**stats,'distinct_art_paths':len(assets),'art_check':art_check,'status':'Structural validation passed; engine, balance and physical switch testing not performed'}
(root/'docs/content01/validation-report.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))

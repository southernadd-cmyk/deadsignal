import argparse, itertools, json
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[2]
p=argparse.ArgumentParser();p.add_argument('--content01',type=Path);p.add_argument('--public',type=Path);args=p.parse_args()
data=json.loads((ROOT/'content/dead-signal/crew.content02.json').read_text())
crew=data['crew']; ids={c['id'] for c in crew}; assert len(crew)==len(ids)==12
assert {c['id'] for c in crew if c['startingCrew']}=={'mara','ivo','nia'}
perks={p['id'] for p in data['progression']['perks']};assert len(perks)==6
skills={'navigation','engineering','gunnery','medicine','diplomacy'}
assert data['progression']['levelThresholds']==[0,3,7,12,18]
assert len({c['trait']['id'] for c in crew})==12
for c in crew:
    s=c['initial'];assert [s[k] for k in ('hp','maxHp','morale','fatigue','level','xp')]==[8,8,3,0,1,0]
    assert set(s['skills'])==skills and all(0<=v<=5 for v in s['skills'].values())
    if c['startingCrew']: assert sum(s['skills'].values())==6 and s['skills'][c['primarySkill']]==2
    assert set(c['recommendedPerks'])<=perks
    assert len(c['dialogue'])==len({d['trigger'] for d in c['dialogue']})==8
    assert all(d['text'].strip() for d in c['dialogue'])
    assert len(c['debrief'])==3 and c['biography'] and c['motivation'] and c['flaw']
    if args.public:assert (args.public/c['portraitPath']).is_file(),c['portraitPath']
assert {c['id']:c['trait']['name'] for c in crew if c['startingCrew']}=={'mara':'Cautious','ivo':'Improviser','nia':'Resolute'}
resources={'fuel','supplies','parts','scrap','hull','oxygen'};factions={'relay_authority','free_haulers','choir_of_silence'};systems={'bridge','reactor','weapons','shields','engines','life_support','medbay','cargo'}
counts=Counter()
def check_choices(choices,kind):
    assert 2<=len(choices)<=3 and len({c['id'] for c in choices})==len(choices)
    assert any(not c['requirements'] for c in choices), 'no free choice'
    for c in choices:
        counts[kind]+=1
        assert c['label'] and c['preview'] and set(c['outcomes'])=={'fixed'}
        reqs={r['id']:r['value'] for r in c['requirements'] if r['type']=='minResource'}
        assert all(r['type'] in {'minResource','canRecruit'} for r in c['requirements'])
        o=c['outcomes']['fixed']; assert o['text']
        for e in o['effects']:
            k=e['type']; d=e.get('delta',0)
            if k=='resourceDelta':
                assert e['id'] in resources
                if d<0: assert reqs[e['id']]>=-d and c['confirm']
            elif k=='standingDelta': assert e['id'] in factions and -3<=d<=3
            elif k=='integrityDelta':assert e['id'] in systems and -3<=d<=3
            elif k=='crewDelta':assert e['id'] in {'morale','fatigue','crew_hp'} and e['target']=='crewId' and e['crewId'] in ids
            elif k=='trustDelta':assert len(e['crewIds'])==2 and set(e['crewIds'])<=ids and e['crewIds']==sorted(e['crewIds']) and d in (-1,1)
            elif k=='recruit':assert e['id'] in ids and any(r['type']=='canRecruit' and r['id']==e['id'] for r in c['requirements'])
            else:raise AssertionError(k)
        if kind=='quest_choices':assert o['next']['type'] in {'scene','resolve'}
        else:assert o['next']['type']=='resolve'
quests=data['personalQuests'];assert len(quests)==12 and {q['crewId'] for q in quests}==ids and {q['id'] for q in quests}=={c['questId'] for c in crew}
for q in quests:
    assert q['oncePerRun'] and q['completion']['additionalXp']==0
    assert [s['id'] for s in q['scenes']]==['stage1','stage2']
    for s in q['scenes']:
        check_choices(s['choices'],'quest_choices')
        for c in s['choices']:
            nxt=c['outcomes']['fixed']['next'];assert nxt==({'type':'scene','sceneId':'stage2'} if s['id']=='stage1' else {'type':'resolve','questStatus':'completed'})
            assert all(e.get('crewId',q['crewId'])==q['crewId'] for e in c['outcomes']['fixed']['effects'])
pairs=data['relationshipEvents']; byid={e['id']:e for e in pairs};assert len(byid)==len(pairs)==24
assert len({tuple(e['crewIds']) for e in pairs})==12
for e in pairs:
    assert e['oncePerRun'] and e['eligibility']['bothConscious'] and e['eligibility']['safeNodeOnly']
    check_choices(e['choices'],'relationship_choices')
    if e['id'].endswith('_followup'):
        first=byid[e['eligibility']['requiresCompletedEvent']];assert first['crewIds']==e['crewIds']
        assert e['eligibility']['minCompletedNodesSincePrerequisite']>=2
        def maxdelta(x):return max(sum(y.get('delta',0) for y in c['outcomes']['fixed']['effects'] if y['type']=='trustDelta') for c in x['choices'])
        assert maxdelta(first)+maxdelta(e)==2
    for c in e['choices']:
        assert all(f['crewIds']==e['crewIds'] for f in c['outcomes']['fixed']['effects'])
assert data['relationshipRules']['initialTrust']==0 and len(list(itertools.combinations(ids,2)))==66
recruit=data['recruitEncounters'];assert len(recruit)==1 and recruit[0]['id']=='c02_recruit_rafi'
for s in recruit[0]['scenes']:
    check_choices(s['choices'],'recruit_choices')
    if args.public:assert (args.public/s['art']['path']).is_file()
assert next(c for c in crew if c['id']=='rafi')['recruitEncounterId']==recruit[0]['id']
if args.content01:
    c01=json.loads(args.content01.read_text())
    links={}
    for e in c01['encounters']:
        for s in e['scenes']:
            for c in s['choices']:
                for o in c['outcomes'].values():
                    for f in o['effects']:
                        if f['type']=='recruit':links[f['id']]=e['id']
    assert links=={c['id']:c['recruitEncounterId'] for c in crew if not c['startingCrew'] and c['id']!='rafi'}
report=dict(status='passed',crew=len(crew),startingCrew=3,recruits=9,traits=12,perks=len(perks),dialogueLines=sum(len(c['dialogue']) for c in crew),debriefLines=36,quests=len(quests),questStages=sum(len(q['scenes']) for q in quests),pairArcs=12,pairEvents=len(pairs),possiblePairs=66,**counts,content01RecruitLinksChecked=bool(args.content01),portraitAndRecruitArtPathsChecked=bool(args.public),engineIntegrationTested=False,physicalSwitchTested=False,balancePlaytested=False)
print(json.dumps(report,indent=2))

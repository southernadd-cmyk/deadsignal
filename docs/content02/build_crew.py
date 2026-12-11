import json
from pathlib import Path
from crew_source import CREW, LINES, QUESTS, PAIRS, HOOKS, DEBRIEF, PAIR_FOLLOWUPS
ROOT = Path(__file__).resolve().parents[2]
SKILLS = ['navigation','engineering','gunnery','medicine','diplomacy']
NAMES = dict(zip([x[0] for x in CREW], ['Mara Venn','Ivo Chen','Nia Okafor','Elias Rook','Sana Mori','Tomas Vale','Vesper Sato','Rafi Dalen','Amara Sol','Dax Mercer','Lyra Keene','Kit Arden']))
ROLES = dict(zip(NAMES,['Pilot','Engineer','Gunner','Medic','Navigator','Salvage engineer','Diplomat','Systems operator','Former captain','Security officer','Scientist','Communications specialist']))
RECRUIT = dict(zip(['sana','tomas','elias','vesper','amara','kit','dax','lyra','rafi'],['c01_014','c01_017','c01_019','c01_027','c01_043','c01_064','c01_067','c01_069','c02_recruit_rafi']))
TRIGGERS = ['joined','lowHull','lowOxygen','combatVictory','allyIncapacitated','highFatigue','levelUp','clueDiscovered']
PERKS = {
'efficient_repairs':('Efficient Repairs','engineering','repair_discount','First eligible positive-cost part repair each encounter costs zero.'),
'shield_specialist':('Shield Specialist','engineering','shield_capacity','+1 maximum shield while assigned to operational shields; no automatic refill.'),
'field_medic':('Field Medic','medicine','healing_bonus','+1 HP to successful Treat Crew performed by this crew member.'),
'negotiator':('Negotiator','diplomacy','purchase_discount','First eligible purchase at each dock costs one less scrap.'),
'navigator':('Navigator','navigation','fuel_discount','First eligible positive-cost jump per sector costs one less fuel when assigned to navigation.'),
'steady_aim':('Steady Aim','gunnery','laser_bonus','Selectable +1 pulse laser damage once per combat when assigned to weapons.')}
roster=[]
for cid,pri,sec,station,bio,goal,flaw,voice,trait,hook,preferred in CREW:
    skills={s:1 for s in SKILLS};skills[pri]=2
    if sec: skills[sec]=2
    event,rule,scope,group=HOOKS[hook]
    roster.append(dict(id=cid,name=NAMES[cid],role=ROLES[cid],startingCrew=cid in ['mara','ivo','nia'],portraitPath=f'assets/portraits/{cid}.png',recruitEncounterId=RECRUIT.get(cid),initial=dict(hp=8,maxHp=8,morale=3,fatigue=0,level=1,xp=0,skills=skills,perks=[]),preferredStation=station,primarySkill=pri,biography=bio,motivation=goal,flaw=flaw,voiceDirection=voice,trait=dict(id=hook,name=trait,event=event,rule=rule,limitScope=scope,stackGroup=group,requiresConscious=True,minMorale=2,maxFatigue=3),recommendedPerks=preferred,dialogue=[dict(trigger=t,text=l) for t,l in zip(TRIGGERS,LINES[cid])],questId='quest_'+cid,debrief=dict(zip(['survivedQuestCompleted','survivedQuestIncomplete','died'],DEBRIEF[cid]))))

def effect(s,cid):
    if not s:return []
    p=s.split(':');d=int(p[-1]);k=p[0]
    if k in ('morale','fatigue','crew_hp'):return [dict(type='crewDelta',id=k,target='crewId',crewId=cid,delta=d)]
    if k in ('standing','integrity'):return [dict(type={'standing':'standingDelta','integrity':'integrityDelta'}[k],id=p[1],delta=d)]
    return [dict(type='resourceDelta',id=k,delta=d)]
def preview(e):
    out=[]
    for x in e:
        name=x['id'].replace('_',' ')
        if x['type']=='standingDelta':name+=' standing'
        if x['type']=='integrityDelta':name+=' integrity'
        if x['type']=='crewDelta':name=NAMES[x['crewId']]+' '+name
        out.append(f"{x['delta']:+d} {name}")
    return '; '.join(out) or 'No immediate stat or resource change'
def choice(t,cid,i,next_):
    label,result,cost,reward=t; effects=effect(cost,cid)+effect(reward,cid)
    req=[dict(type='minResource',id=e['id'],value=-e['delta']) for e in effects if e['type']=='resourceDelta' and e['delta']<0]
    return dict(id=i,label=label,requirements=req,preview=preview(effects)+('; advances personal quest' if next_=='stage2' else '; completes personal quest'),confirm=bool(cost),outcomes={'fixed':dict(text=result,effects=effects,next={'type':'scene','sceneId':'stage2'} if next_=='stage2' else {'type':'resolve','questStatus':'completed'})})
quests=[]
for cid,title,first,a,b,second,c,d in QUESTS:
    quests.append(dict(id='quest_'+cid,title=title,crewId=cid,eligibility=dict(minLevel=2,minMorale=1,requiresConscious=True,earliestSector='the_shattered_relay',minCompletedNodesSinceRecruit=2,safeNodeOnly=True),oncePerRun=True,startSceneId='stage1',scenes=[dict(id='stage1',text=first,choices=[choice(a,cid,'a','stage2'),choice(b,cid,'b','stage2')]),dict(id='stage2',text=second,choices=[choice(c,cid,'a','complete'),choice(d,cid,'b','complete')])],completion=dict(journal=True,additionalXp=0)))
relationships=[]
for a,b,title,scene,c,d in PAIRS:
    pair=sorted([a,b]); pid='__'.join(pair)
    choices=[]
    for i,(label,result,delta) in enumerate([c,d],1):
        choices.append(dict(id=f'c{i}',label=label,preview=(f'{delta:+d} mutual trust' if delta else 'No trust change'),requirements=[],outcomes={'fixed':dict(text=result,effects=[dict(type='trustDelta',crewIds=pair,delta=delta)] if delta else [],next={'type':'resolve'})}))
    relationships.append(dict(id='pair_'+pid,crewIds=pair,title=title,text=scene,oncePerRun=True,eligibility=dict(bothConscious=True,minCompletedNodesTogether=2,safeNodeOnly=True),choices=choices))
for a,b,title,scene,c,d in PAIR_FOLLOWUPS:
    pair=sorted([a,b]); pid='__'.join(pair)
    choices=[]
    for i,(label,result,delta) in enumerate([c,d],1):
        choices.append(dict(id=f'c{i}',label=label,preview=(f'{delta:+d} mutual trust' if delta else 'No trust change'),requirements=[],outcomes={'fixed':dict(text=result,effects=[dict(type='trustDelta',crewIds=pair,delta=delta)] if delta else [],next={'type':'resolve'})}))
    relationships.append(dict(id='pair_'+pid+'_followup',crewIds=pair,title=title,text=scene,oncePerRun=True,eligibility=dict(bothConscious=True,minCompletedNodesTogether=4,safeNodeOnly=True,requiresCompletedEvent='pair_'+pid,minCompletedNodesSincePrerequisite=2),choices=choices))
# New recruit, C01 deliberately left Rafi unassigned. No forced recruitment.
recruit=dict(id='c02_recruit_rafi',title='The Auxiliary Bus',category='crew',sectorIds=['the_drift','the_shattered_relay','the_quiet_beyond'],oncePerRun=True,weight=1,startSceneId='start',scenes=[dict(id='start',title='The Auxiliary Bus',text='A maintenance tender is accepting passengers at a supply dock. Rafi Dalen has kept its emergency bus running with improvised equipment. He asks whether the Wayfarer needs a systems operator.',art=dict(path='assets/events/dock.png',requiredLivingCrewIds=[],fallbackPath='assets/events/dock.png'),choices=[dict(id='c1',label='Hire Rafi',requirements=[dict(type='canRecruit',id='rafi'),dict(type='minResource',id='scrap',value=8)],preview='-8 scrap; recruit Rafi if a berth is available',confirm=True,outcomes={'fixed':dict(text='Rafi brings his maintenance notes aboard and asks for a second review of his first assignment.',effects=[dict(type='resourceDelta',id='scrap',delta=-8),dict(type='recruit',id='rafi')],next=dict(type='resolve'))}),dict(id='c2',label='Offer a spare component',requirements=[dict(type='minResource',id='parts',value=1)],preview='-1 spare part; +1 Free Haulers standing; Rafi remains aboard the tender',confirm=True,outcomes={'fixed':dict(text='The tender crew uses the component to stabilise the bus. Rafi thanks you for the help.',effects=[dict(type='resourceDelta',id='parts',delta=-1),dict(type='standingDelta',id='free_haulers',delta=1)],next=dict(type='resolve'))}),dict(id='leave',label='Wish him well and depart',requirements=[],preview='No resource change; finish encounter',confirm=False,outcomes={'fixed':dict(text='Rafi returns to his work. The Wayfarer prepares to depart.',effects=[],next=dict(type='resolve'))})])])
pack=dict(schemaVersion='1.0.0-proposed',packId='CONTENT02',crew=roster,progression=dict(maxCrew=6,skillMin=0,skillMax=5,levelThresholds=[0,3,7,12,18],xpPerSurvivedEncounter=1,xpPerRoleContribution=1,choicesPerLevel=1,perks=[dict(id=k,name=v[0],requiredSkill=v[1],minimumSkill=2,stackGroup=v[2],rule=v[3]) for k,v in PERKS.items()]),relationshipRules=dict(minTrust=-2,maxTrust=2,initialTrust=0,sharedSuccessThreshold=2,sharedSuccessMoraleBonus=1,sharedSuccessLimit='once per crew member per sector'),personalQuests=quests,relationshipEvents=relationships,recruitEncounters=[recruit])
path=ROOT/'content/dead-signal/crew.content02.json';path.write_text(json.dumps(pack,ensure_ascii=False,indent=2)+'\n')
print(path)

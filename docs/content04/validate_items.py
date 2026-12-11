import collections,json,pathlib,re,sys,zipfile
here=pathlib.Path(__file__).resolve().parent; root=here.parents[1]
p=json.loads((root/'content/dead-signal/equipment.content04.json').read_text()); items=p['items']; by={i['id']:i for i in items}
assert len(items)==len(by)==60
assert collections.Counter(i['category'] for i in items)==dict.fromkeys(['weapon','module','upgrade','consumable','gear'],12)
sectors=['the_drift','the_shattered_relay','the_quiet_beyond']; systems={'bridge','reactor','weapons','shields','engines','life_support','medbay','cargo'}; powered={'weapons':2,'shields':2,'engines':2,'life_support':1,'medbay':1}
icons=set(); paths=set(); effects=set(); attack_checks=0

def attack(d,shield,pierce,drain):
    drained=min(shield,drain); shield-=drained
    bypass=min(d,pierce); absorbed=min(shield,d-bypass)
    return (d-absorbed,shield-absorbed,drained,absorbed)
for i in items:
    assert re.fullmatch('[a-z][a-z0-9_]+',i['id']) and i['name'] and i['description']
    assert 0<i['sellScrap']<i['priceScrap'] and i['sellScrap']==max(1,i['priceScrap']//2)
    assert i['sectorIds'] in [sectors[n:] for n in range(3)]
    assert i['rarity'] in ('common','uncommon','rare') and i['stockPerVisit'] in (1,2)
    assert i['iconPath'].startswith('assets/icons/'); paths.add(i['iconPath']); icons.add(i['iconPath'])
    e=i['effect']; a=e['params']; effects.add(e['kind']); c=i['category']
    if c=='weapon':
        assert i['slot']=='weapon' and e['kind']=='attack' and set(a)=={'cp','power','damage','pierce','systemDamage','cooldown','parts','shieldDrain','ion'}
        assert a['cp'] in (1,2) and a['power'] in (1,2) and len(a['damage'])==2 and all(type(d)==int and 0<=d<=9 for d in a['damage'])
        assert all(a['damage'][power-1]>0 if power>=a['power'] else a['damage'][power-1]==0 for power in (1,2))
        assert a['cooldown'] in (0,1) and a['parts'] in (0,1) and a['systemDamage'] in (0,1,2)
        assert 0<=a['pierce']<=4 and 0<=a['shieldDrain']<=4 and type(a['ion'])==bool
        if a['ion']: assert a['systemDamage']==0 and a['cooldown']>=1
        paths.update(i['presentation'].values())
        for power in range(a['power'],3):
            for sh in range(11):
                for bonus in range(5):
                    d=a['damage'][power-1]+bonus; h,s,dr,ab=attack(d,sh,a['pierce'],a['shieldDrain'])
                    assert 0<=h<=d and 0<=s<=sh and h+ab==d and s+dr+ab==sh
                    attack_checks+=1
    elif c=='module':
        assert i['slot']=='utility' and a['system'] in systems and a['cp'] in (1,2) and a['amount']>0 and a['usesPerCombat'] in (1,2) and a['cooldown'] in (0,1)
        assert a['power']==0 if a['powerSystem'] is None else 0<a['power']<=powered[a['powerSystem']]
        assert e['kind'] in {'repair_integrity','shield_restore','incoming_reduce','scan_extended','oxygen_restore','heal','mark','clear_fire','clear_breach','divert_extended'}
    elif c=='upgrade':
        assert i['slot'] in {'hull',*systems} and a['amount']>0
        assert e['kind'] in {'hull_cap','first_hull_reduce','shield_cap','shield_regen','first_shield_restore','travel_discount','evade_bonus','oxygen_cap','oxygen_regen','reactor_cap','treat_bonus'}
        if 'power' in a: assert a['power']<=powered[i['slot']]
        if e['kind'].endswith('_cap') and e['kind']!='reactor_cap': assert a['initialFill']==0
    elif c=='consumable':
        assert i['slot']=='cargo' and a['phase'] in ('bridge','combat','either') and a['cp']==(0 if a['phase']=='bridge' else 1) and a['amount']>0
        assert e['kind'] in {'hull_restore','oxygen_restore','heal','morale_restore','fatigue_reduce','repair_integrity','clear_fire','clear_breach','shield_restore'}
        if e['kind']=='hull_restore': assert a['phase']=='bridge' and i['priceScrap']>=a['amount']
    elif c=='gear':
        assert i['slot']=='crew' and a['amount']>0 and e['kind'] in {'evade_bonus','first_attack_bonus','first_repair_bonus','treat_bonus','hazard_detail','skill_check_bonus','first_crew_damage_reduce','first_fatigue_reduce','first_morale_reduce'}
        if e['kind']=='skill_check_bonus': assert a['skill'] in {'navigation','engineering','medicine','diplomacy','gunnery'} and a['amount']==10
assert p['startingLoadout']['weapon']=='pulse_laser'
assert by['pulse_laser']['effect']['params']==dict(cp=1,power=1,damage=[3,5],pierce=0,systemDamage=1,cooldown=0,parts=0,shieldDrain=0,ion=False)
assert attack(6,2,0,0)==(4,0,0,2) # existing training fixture
for s in sectors:
    assert set(i['category'] for i in items if s in i['sectorIds'])==set(p['shop']['guaranteedCategories'])
# Check assets against supplied art ZIPs, or repository public folder if passed.
if len(sys.argv)>1:
    public=pathlib.Path(sys.argv[1]); missing=[x for x in paths if not (public/x).is_file()]; source=str(public)
else:
    zips=[root.parent/f'DEAD_SIGNAL_ART_PACK_{n:02d}.zip' for n in (1,6,8)]
    assert all(z.is_file() for z in zips), 'Supply public folder or prior art ZIPs beside this pack'
    available=set()
    for z in zips:
        with zipfile.ZipFile(z) as f:
            for n in f.namelist():
                if 'assets/' in n: available.add(n[n.index('assets/'):])
    missing=sorted(paths-available); source='ART01/06/08 ZIPs'
assert not missing, missing
report={'status':'passed','items':len(items),'categories':dict(collections.Counter(i['category'] for i in items)),'uniqueEffectKinds':len(effects),'uniqueAssetPaths':len(paths),'assetSource':source,'weaponArithmeticCases':attack_checks,'baselineFixture':'6 damage against 2 shields => 4 hull','runtimeTests':False,'balanceTests':False,'physicalSwitchTests':False}
(here/'validation-report.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))

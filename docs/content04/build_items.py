import json, pathlib
here=pathlib.Path(__file__).resolve().parent
root=here.parents[1]
items=[]
sectors=['the_drift','the_shattered_relay','the_quiet_beyond']
for line in (here/'items_source.txt').read_text().splitlines():
    if not line or line.startswith('#'): continue
    cat,id,name,price,sector,rarity,slot,effect,params,desc=line.split('|')
    params=json.loads(params); price=int(price); sector=int(sector)
    icon={'weapon':'weapons','module':params.get('system','cargo'),'upgrade':slot if slot!='hull' else 'repair','consumable':{'hull_restore':'repair','oxygen_restore':'life_support','heal':'medbay','morale_restore':'supplies','fatigue_reduce':'supplies','repair_integrity':'repair','clear_fire':'alert','clear_breach':'repair','shield_restore':'shields'}[effect] if cat=='consumable' else 'cargo','gear':'cargo'}[cat]
    if cat=='gear': icon={'bridge':'bridge','weapons':'weapons'}.get(params.get('station'),'medbay' if effect=='treat_bonus' else 'repair' if effect=='first_repair_bonus' else 'signal' if effect=='skill_check_bonus' else 'cargo')
    entry=dict(id=id,name=name,category=cat,slot=slot,description=desc,rarity=rarity,priceScrap=price,sellScrap=max(1,price//2),sectorIds=sectors[sector-1:],stockPerVisit=2 if cat=='consumable' else 1,iconPath=f'assets/icons/{icon}.png',effect={'kind':effect,'params':params})
    if cat=='weapon':
        fx='missile' if id=='heavy_torpedo' else 'pulse_laser'
        entry['presentation']={'fxPath':f'assets/fx/{fx}.png','staticFxPath':f'assets/fx/{fx}_static.png','sfxPath':f'assets/audio/sfx/{"missile_launch" if fx=="missile" else "pulse_laser"}.wav'}
    items.append(entry)
pack={'schemaVersion':'1.0.0-proposed','packId':'CONTENT04','currency':'scrap','startingLoadout':{'weapon':'pulse_laser','utility':None,'upgrades':[],'gearByCrew':{},'cargo':{}},'limits':{'weaponSlots':1,'utilitySlots':1,'upgradeSlots':2,'maxUpgradesPerSystem':1,'gearPerCrew':1,'unequippedItemUnits':8,'maxConsumableStack':3},'shop':{'optionalStockSlots':5,'guaranteedCategories':['weapon','module','upgrade','consumable','gear'],'currency':'scrap','baseSellRule':'floor(price/2), minimum 1','stockSeedScope':'runId/nodeId','essentialStockUnaffected':True},'items':items}
p=root/'content/dead-signal/equipment.content04.json';p.write_text(json.dumps(pack,indent=2)+'\n')
lines=['# Equipment catalogue','All prices in scrap; sector means earliest availability. Values are proposed, not balance-certified.']
for cat in ['weapon','module','upgrade','consumable','gear']:
    lines+=['',f'## {cat.title()}','| Item | Price | Sector | Rarity | Effect |','|---|---:|---|---|---|']
    for it in items:
        if it['category']==cat: lines.append(f"| {it['name']} | {it['priceScrap']} | {sectors.index(it['sectorIds'][0])+1} | {it['rarity']} | {it['description']} |")
(here/'catalog.md').write_text('\n'.join(lines)+'\n')
print(f'Built {len(items)} items')

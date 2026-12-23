import type {Battle, Unit} from './battle'
import {look, roleName} from './duel'
import {portrait, sprite} from './sprites'
import {critChance, effects, growth, keys, labels, progression} from './stats'
import {terrainNames} from './stages'

const sheet=document.querySelector<HTMLDialogElement>('#sheet')!
const get=(id:string)=>sheet.querySelector<HTMLElement>('#'+id)!
const set=(id:string,text:string)=>get(id).textContent=text

export function showSheet(b:Battle,initial:Unit){
 const party=[b.hero,...b.foes]
 const tabs=party.map((unit,i)=>{
  const tab=document.createElement('button')
  const name=unit===b.hero?'Gemini':i+' · '+roleName(unit)
  tab.append(portrait(look(b,unit)),name)
  tab.classList.toggle('fallen',!unit.hp)
  tab.onclick=()=>select(unit)
  return tab
 })
 get('roster').replaceChildren(...tabs)
 function select(u:Unit){
  const hero=u===b.hero
  const archer=u.role==='archer'
  const next=progression(u.role,u.level*100)
  const tile=b.tile(u)!
  tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(party[i]===u)))
  get('fullFigure').replaceChildren(sprite(look(b,u),b.sword))
  set('profileName',roleName(u)+'　Lv.'+u.level)
  const title=hero?(b.knight?'星辉骑士':'星术师')+' · '+(b.sword?'霜月剑':'星辰杖'):
   (u.hp?'守军 '+party.indexOf(u):'已战败')+' · '+terrainNames[tile.kind]+' 高'+tile.h
  set('profileRole',title)
  get('profileExp').style.width=u.xp%100+'%'
  set('progressLabel','经验 '+u.xp%100+' / 100')
  const values=['HP '+u.hp+'/'+u.max,hero?'MP '+b.mp+'/'+b.maxMp:'射程 '+(archer?3:1),
   '普攻 '+b.attackPower(u),'减伤 '+b.defense(u),'暴击 '+critChance(u.stats)+'%']
  get('derived').replaceChildren(...values.map(value=>{
   const entry=document.createElement('span')
   entry.textContent=value
   return entry
  }))
  const body=get('attributes') as HTMLTableSectionElement
  body.replaceChildren()
  for(const key of keys){
   const row=body.insertRow()
   const desc=key==='mag'&&!hero?'未习得魔法':key==='skill'&&!hero&&!archer?'近战必中，不受技巧影响':effects[key]
   const line=[labels[key],u.stats[key],growth[u.role][key]+'%',next.stats[key],desc]
   for(const value of line)row.insertCell().textContent=String(value)
   if(next.stats[key]>u.stats[key])row.cells[3].className='improved'
  }
  const attack=hero?(b.sword?'剑攻 = 力量 + 8':'杖攻 = 魔力 + 2')+'，'+b.spell+' = 魔力 + '+(b.damage-u.stats.mag)
   :(archer?'弓攻':'剑攻')+' = 力量 + 2'
  set('ability',attack+'。暴击造成 1.5 倍伤害，贴身必中。'+(hero?'骑士减伤 +3，防守再减 4。':''))
 }
 select(initial)
 sheet.showModal()
 sheet.scrollTop=0
 tabs[party.indexOf(initial)].scrollIntoView({block:'nearest',inline:'nearest'})
}

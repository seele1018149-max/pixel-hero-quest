import {createIcons,Map as MapIcon,Mountain,Feather,Crosshair,Rotate3d,ScanSearch,Volume2,VolumeX,Menu,Shirt,X,Sparkles,Shield,WandSparkles,Sword,ScrollText,RotateCcw,Crown,BookOpen,SkipForward} from 'lucide'
import {Battle,dist,type Cell} from './battle'
import {duel,prepareDuel,gains,look,roleName} from './duel'
import {showSheet} from './sheet'
import {progression} from './stats'
import {stages,terrainNames,lessons,objectives} from './stages'
import {prepare,sprite,portrait} from './sprites'
import {view,type Mode} from './view'

const el=(id:string)=>document.getElementById(id)!
const button=(id:string)=>el(id) as HTMLButtonElement
const dialog=(id:string)=>el(id) as HTMLDialogElement
const txt=(id:string,v:string)=>el(id).textContent=v
const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))
const icons=()=>createIcons({icons:{Map:MapIcon,Mountain,Feather,Crosshair,Rotate3d,ScanSearch,Volume2,VolumeX,Menu,Shirt,X,Sparkles,Shield,WandSparkles,Sword,ScrollText,RotateCcw,Crown,BookOpen,SkipForward}})
const chapter=(id:number)=>id<lessons?'教学 '+(id+1):'战役 '+(id-lessons+1)
const signed=(n:number)=>n>0?'+'+n:String(n)
function modifiers(a:ReturnType<Battle['preview']>){
 if(a.base===100)return '贴身必中'
 return ['基础 '+a.base+'%',a.elevation?'高差 '+signed(a.elevation):'',a.cover?'林地 '+a.cover:'',
  a.skill?'技巧与敏捷 '+signed(a.skill):''].filter(Boolean).join(' · ')
}
let sound=true,audio:AudioContext|undefined
function ring(...notes:number[]){
 if(!sound||!window.AudioContext)return
 audio??=new AudioContext()
 const a=audio
 if(a.state==='suspended')void a.resume()
 notes.forEach((freq,i)=>{
  const o=a.createOscillator(),gain=a.createGain(),start=a.currentTime+.09*i
  o.connect(gain).connect(a.destination)
  o.type='triangle';o.frequency.value=freq
  gain.gain.setValueAtTime(.0001,start)
  gain.gain.exponentialRampToValueAtTime(.088,start+.012)
  gain.gain.exponentialRampToValueAtTime(.0001,start+.34)
  o.start(start);o.stop(start+.37)
 })
}
let toastId=0
function toast(line:string){
 clearTimeout(toastId);txt('toast',line);el('toast').style.opacity='1'
 toastId=window.setTimeout(()=>el('toast').style.opacity='0',1400)
}
function log(line:string){
 const entry=document.createElement('div')
 entry.textContent=line
 el('log').prepend(entry)
 if(el('log').childElementCount>22)el('log').lastElementChild?.remove()
}
async function boot(){
 await Promise.all([prepare(),prepareDuel()])
 icons()
 let b=new Battle()
 let campaignXp=0
 const board=el('board') as HTMLCanvasElement
 const v=view(board,el('world') as HTMLCanvasElement,()=>b)
 const state=v.state
 const victories=new Set<number>()
 function tutorial(){
  const {id,flags}=b.stage
  let line=''
  state.suggest=undefined
  if(id===0){
   if(b.turn===1&&!b.moved){
    line='登上金框石阶。高一层，远攻命中提高 12 个百分点。'
    state.suggest={x:2,z:0}
   }else if(b.height(b.hero)>b.height(b.foes[0])){
    line='已占高地！以「'+b.spell+'」击破铁卫。'
   }else line='贴身必中。防守可抵挡 4 点伤害，等铁卫靠近。'
  }else if(id===1){
   if(b.turn===1&&!b.moved){
    line='前方有弓手。金框林地能让来箭命中降低 25 个百分点。'
    state.suggest={x:2,z:0}
   }else if(b.foes[0].hp>0){
    line=b.tile(b.hero)?.kind==='wood'?'林地掩护中。高处的弓手多 1 格射程。':'弓手在高处时射程多 1 格。试试从侧坡接近。'
   }else line='弓手已倒下。魔力不足时，用普攻或防守等候回魔。'
  }else if(id===2){
   state.suggest=flags.find((_,i)=>!b.captured.has(i))
   line=b.captured.size===2?'两印已亮。抵达金色城门格即可夺门。':
    b.moved?'一回合可移动一次。防守或出手后继续推进。':'停在紫色符文台上点亮它。浅滩耗 2 点，上坡多耗 1 点。'
  }
  txt('lesson',line)
  el('advice').hidden=!line||state.lock
 }
 function threat(c:Cell){
  const attacks=b.enemies.map(f=>b.preview(f,c)).filter(a=>!a.reason)
  if(!attacks.length)return '敌方射程外'
  return attacks.length+' 人可攻击 · 最高命中 '+Math.max(...attacks.map(a=>a.chance))+'%'
 }
 function trace(line:string){log('第 '+b.turn+' 回合　'+line)}
 function updateHint(c?:Cell){
  const mode=state.mode
  const f=c&&b.enemies.find(e=>!dist(e,c))
  const moving=mode==='move'
  const loc=c??b.hero,terrain=b.tile(loc)!
  const under=terrainNames[terrain.kind]+' · 高度 '+terrain.h
  let line=moving?'移动力 '+b.move+'　'+under:mode==='attack'?'普攻 '+b.power+' · 射程 '+b.range:
   b.spell+' '+b.damage+' · 射程 '+b.reach+' · MP '+b.cost
  let detail=moving?threat(loc):under
  if(f){
   const shot=b.preview(b.hero,f,mode==='magic')
   line=roleName(f)+' Lv.'+f.level+'　'+f.hp+'/'+f.max+'　'+under
   const atk=b.preview(f,b.hero)
   detail=moving?'攻 '+b.attackPower(f)+' · 对你射程 '+atk.range+(atk.reason?'':' · 命中 '+atk.chance+'%'):
    shot.reason||('命中 '+shot.chance+'% · 伤害 '+shot.damage+' · 射程 '+shot.range)
  }else if(c&&moving&&state.paths.has(c)){
   line=under+' · 花费 '+b.moveCost(state.paths.get(c)!)+'/'+b.move
  }else if(moving&&c&&dist(c,b.hero)){
   detail=terrain.kind==='rock'?'岩壁不可通行':Math.abs(terrain.h-b.height(b.hero))>1?'陡坡需绕行':'本回合无法抵达'
  }
  if(state.lock){line=state.guard?'防守中  ·  额外减伤 4':'敌军行动中';detail=''}
  txt('primary',line);txt('detail',detail)
 }
 function sync(){
  state.hover=undefined;state.paths=b.paths
  const blocked=state.lock||!b.playing
  for(const key of ['move','attack','magic','wait','gear','face','menu','campaign']){
   button(key).disabled=blocked||(key==='magic'&&b.mp<b.cost)||(key==='gear'&&b.moved)
   button(key).classList.toggle('active',key===state.mode&&!blocked)
  }
  const {name,id,objective}=b.stage
  txt('stage',name);txt('episode',chapter(id))
  txt('quest',objective==='flags'?'符文 '+b.captured.size+'/2 · '+(b.captured.size===2?'前往城门':'占领两台后夺门'):
   objectives[objective]+(objective==='clear'?' · 剩 '+b.enemies.length+' 人':''))
  board.setAttribute('aria-label',name+'战场')
  tutorial()
  txt('phase',b.playing||b.over?'我方回合':'敌方回合')
  txt('turn',String(b.turn).padStart(2,'0'))
  el('phase').style.color=b.playing?'#a8e5ff':'#ff8e76'
  el('move').querySelector('span')!.textContent=b.canUndo?'撤销':'移动'
  el('magic').querySelector('span')!.textContent=b.spell
  button('wait').title='结束回合，本回合每次受击额外减伤 4'
  button('gear').title=b.moved?'撤销移动后可换装':'转职与换装'
  button('attack').title=(b.sword?'霜月剑':'星辰杖')+' · '+b.power+' 伤害 · 射程 '+b.range
  button('magic').title=b.spell+' · '+b.damage+' 伤害 · 射程 '+b.reach+' · 消耗 '+b.cost+' MP'
  txt('job',b.knight?'星辉骑士':'星术师')
  txt('level','Lv.'+b.hero.level)
  txt('xp',b.hero.xp%100+'/100')
  el('expbar').style.width=b.hero.xp%100+'%'
  el('face').replaceChildren(portrait(b.knight?'knight':'mage'))
  txt('hp',b.hero.hp+'/'+b.hero.max);txt('mp',b.mp+'/'+b.maxMp)
  el('life').style.width=b.hero.hp/b.hero.max*100+'%'
  el('mana').style.width=b.mp/b.maxMp*100+'%'
  updateHint()
 }
 function done(){
  if(!b.over)return false
  state.lock=true;sync()
  const result=dialog('result')
  const {id,name,objective}=b.stage,next=stages[id+1]
  const start=progression('hero',campaignXp)
  if(b.won){
   victories.add(id)
   campaignXp=b.hero.xp
   txt('growthSummary','经验 +'+(campaignXp-start.xp)+'　'+(gains(start,b.hero)||'Lv.'+b.hero.level))
  }else txt('growthSummary','重新挑战将从本关开始时的 Lv.'+start.level+' 继续')
  result.querySelector('h2')!.textContent=b.won?(next?'战斗胜利':'王庭光复'):'战斗失利'
  const outcome=b.won?(objective==='boss'?'守卫长已败':objective==='flags'?'双印解封':b.enemies.length?'已夺取城门':'守军已全灭'):'Gemini 战败'
  result.querySelector('p')!.textContent=name+' · '+outcome+' · '+b.turn+' 回合'
  button('next').hidden=!b.won||!next
  if(next)txt('next',chapter(next.id)+'　'+next.name+'　›')
  ring(...(b.won?[440,554,659,880]:[330,277,165]))
  result.showModal()
  return true
 }
 function choose(mode:Mode){
  state.mode=mode;sync()
 }
 async function enemy(guard:boolean){
  state.lock=true;state.guard=guard
  b.finishTurn(guard);sync()
  if(guard){trace('Gemini 架起防御');ring(220,330)}
  await wait(270)
  for(const f of b.enemies){
   const before={...f},plan=b.preview(f,b.hero),d=b.enemyAct(f)
   if(d!==null){
    trace(roleName(f)+' · 命中率 '+plan.chance+'% · '+(d?(b.lastCrit?'暴击 ':'伤害 ')+d+' · 经验 +'+(f.xp-before.xp)+' '+gains(before,f):'被闪避'))
    await duel(b,before,b.hero,d,false,plan,ring)
    sync()
    if(done())return
   }else if(dist(before,f))await v.walk(f,before,[f])
  }
  b.newTurn();state.lock=false;state.guard=false
  choose('move');ring(523,659)
 }
 async function select(c:Cell){
  if(state.lock||!b.playing)return
  const f=b.enemies.find(u=>!dist(c,u))
  if(state.mode==='move'){
   if(f){choose('attack');updateHint(c);return}
   const start={...b.hero},before=b.captured.size
   const path=b.moveTo(c)
   if(!path.length){toast('无法抵达');return}
   state.lock=true;sync();ring(392,523)
   await v.walk(b.hero,start,path)
   if(done())return
   state.lock=false
   if(before<b.captured.size)toast('符文已点亮　'+b.captured.size+'/2')
   const cast=b.mp>=b.cost&&b.enemies.some(u=>!b.preview(b.hero,u,true).reason)
   choose(cast&&(b.stage.id===0||b.enemies.every(u=>b.preview(b.hero,u).reason))?'magic':'attack')
   return
  }
  if(!f){toast('请选择守军');return}
  const magic=state.mode==='magic'
  const plan=b.preview(b.hero,f,magic)
  if(plan.reason){toast(plan.reason);return}
  const caption=magic?b.spell:'普通攻击'
  txt('target',caption+' · '+roleName(f))
  el('mask').replaceChildren(portrait(look(b,f)))
  button('inspect').onclick=()=>showSheet(b,f)
  txt('accuracy',plan.chance+'% 命中')
  txt('amount','伤害 '+plan.damage+'　敌方生命 '+f.hp+' / '+f.max)
  txt('calc',modifiers(plan))
  txt('critical','暴击率 '+plan.crit+'%　暴击伤害 '+plan.critDamage)
  txt('risk','我方高度 '+b.height(b.hero)+' · 目标高度 '+b.height(f)+' · '+terrainNames[b.tile(f)!.kind])
  txt('strike',magic?'施放 · '+b.cost+' MP':'发动攻击')
  const forecast=dialog('forecast')
  forecast.returnValue=''
  forecast.showModal()
  await new Promise<void>(resolve=>forecast.addEventListener('close',()=>resolve(),{once:true}))
  if(forecast.returnValue!=='strike')return
  const before={...b.hero}
  const damage=b.hit(f,magic)
  if(damage===null)return
  state.lock=true;sync()
  trace(caption+' · '+plan.chance+'% · '+(damage?'对'+roleName(f)+(b.lastCrit?'暴击 ':'造成伤害 ')+damage+' · 经验 +'+(b.hero.xp-before.xp)+' '+gains(before,b.hero):'未命中'))
  ring(...(magic?[587,784,1175]:[294,147]))
  await duel(b,before,f,damage,magic,plan,ring)
  if(!done())await enemy(false)
 }
 board.onpointermove=e=>{
  if(state.lock||e.pointerType==='touch')return
  const cell=v.pick(e.clientX,e.clientY)
  if(state.hover!==cell){state.hover=cell;updateHint(cell)}
 }
 board.onpointerleave=()=>{state.hover=undefined;updateHint()}
 board.onclick=e=>{
  const c=v.pick(e.clientX,e.clientY)
  if(c)void select(c)
 }
 button('move').onclick=()=>{
  if(b.canUndo)b.undo()
  ring(440);choose('move')
 }
 button('attack').onclick=()=>{ring(330);choose('attack')}
 button('magic').onclick=()=>{ring(554);choose('magic')}
 button('wait').onclick=()=>void enemy(true)
 button('rotate').onclick=v.rotate
 button('zoom').onclick=v.zoom
 button('strike').onclick=()=>dialog('forecast').close('strike')
 for(const mode of ['danger','levels'] as const)button(mode).onclick=()=>{
  state[mode]=!state[mode]
  button(mode).setAttribute('aria-pressed',String(state[mode]))
  toast((mode==='danger'?'敌方射程':'地形高度')+(state[mode]?' · 显示':' · 隐藏'))
 }
 button('sound').onclick=()=>{
  sound=!sound
  const icon=document.createElement('i')
  icon.dataset.lucide=sound?'volume-2':'volume-x'
  el('sound').replaceChildren(icon);icons();ring(659)
  el('sound').title=sound?'关闭音效':'打开音效'
 }
 document.querySelectorAll<HTMLButtonElement>('.close').forEach(item=>item.onclick=()=>item.closest('dialog')!.close())
 button('menu').onclick=()=>dialog('pause').showModal()
 button('face').onclick=button('rosterOpen').onclick=()=>showSheet(b,b.hero)
 dialog('result').oncancel=e=>e.preventDefault()
 function restart(stage=b.stage){
  document.querySelectorAll('dialog').forEach(d=>d.close())
  const old=b
  b=new Battle(stage,Math.random,campaignXp);b.equip(old.knight,old.sword)
  state.lock=false;state.guard=false
  clearTimeout(toastId);el('toast').style.opacity='0'
  el('log').replaceChildren();v.unzoom()
  trace('Gemini 进入'+stage.name);choose('move')
 }
 button('reset').onclick=button('retry').onclick=()=>restart()
 button('next').onclick=()=>restart(stages[b.stage.id+1])
 button('campaign').onclick=button('selectStage').onclick=button('chapters').onclick=()=>{
  const list=el('list')
  list.replaceChildren()
  for(const stage of stages){
   const item=document.createElement('button')
   const label=document.createElement('span'),name=document.createElement('strong'),goal=document.createElement('small')
   label.textContent=chapter(stage.id)
   name.textContent=stage.name
   goal.textContent=['高地射击','林地掩护','渡河占点'][stage.id]??objectives[stage.objective]
   item.append(label,name,goal,victories.has(stage.id)?'✓':'›')
   item.classList.toggle('current',b.stage===stage)
   item.onclick=()=>restart(stage)
   list.append(item)
  }
  dialog('atlas').showModal()
 }
 const outfit=dialog('outfit')
 let sample:Battle
 function preview(){
  for(const key of ['mage','knight','staff','sword']){
   const on=key==='mage'?!sample.knight:key==='knight'?sample.knight:key==='staff'?!sample.sword:sample.sword
   button(key).classList.toggle('active',on)
   button(key).setAttribute('aria-pressed',String(on))
  }
  el('preview').replaceChildren(sprite(sample.knight?'knight':'mage',sample.sword))
  txt('numbers','移动 '+sample.move+'　减伤 '+sample.armor+'　普攻 '+sample.power+'　射程 '+sample.range)
  txt('talent',sample.spell+'　伤害 '+sample.damage+'　射程 '+sample.reach+'　MP '+sample.cost)
 }
 for(const key of ['mage','knight','staff','sword'])button(key).onclick=()=>{
  if(key==='knight'||key==='mage')sample.knight=key==='knight'
  else sample.sword=key==='sword'
  ring(587);preview()
 }
 button('gear').onclick=()=>{
  sample=new Battle(b.stage,Math.random,b.hero.xp)
  sample.equip(b.knight,b.sword);preview();outfit.showModal()
 }
 button('apply').onclick=()=>{
  if(b.equip(sample.knight,sample.sword)){
   trace((b.knight?'星辉骑士':'星术师')+' · '+(b.sword?'霜月剑':'星辰杖'))
   ring(523,659,784);choose('move')
  }
  outfit.close()
 }
 restart()
 el('splash').remove()
}
boot().catch(error=>{
 console.error(error)
 txt('splash','战场加载失败，请使用支持 WebGL 2 的新版浏览器。')
})

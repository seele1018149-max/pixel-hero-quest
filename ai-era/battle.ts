import {stages,type Cell,type Stage,type Tile} from './stages.ts'
import {progression,hpGrowth,toughness,critChance,type CombatRole,type Stats} from './stats.ts'
export type {Cell} from './stages.ts'
export type Unit=Cell & {hp:number,max:number,role:CombatRole,xp:number,level:number,stats:Stats}
export const dist=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.z-b.z)
export function unit(x:number,z:number,hp:number,role:CombatRole='hero',xp=0):Unit{
 const growth=progression(role,xp)
 const max=hp+hpGrowth(role,growth.stats)
 return {x,z,hp:max,max,role,...growth}
}
const key=(c:Cell)=>c.x+','+c.z
function cost(a?:Tile,b?:Tile){
 if(!a||!b||a.kind==='rock'||b.kind==='rock'||dist(a,b)!==1||Math.abs(a.h-b.h)>1)return Infinity
 return (b.kind==='ford'?2:1)+Math.max(0,b.h-a.h)
}
// 从花费最少的地块开始扩展，绕行平地有时比直穿浅滩更省步数。
export function routes(start:Cell,blocked:Cell[],steps:number,stage=stages[0]){
 const paths=new Map<Cell,Cell[]>()
 const first=stage.cells.find(c=>!dist(start,c))
 if(!first||steps<=0)return paths
 const costs=new Map([[first,0]])
 const open=new Set([first])
 const taken=new Set(blocked.map(key))
 while(open.size){
  let from=first,min=Infinity
  for(const point of open){
   const spent=costs.get(point)!
   if(spent<min){from=point;min=spent}
  }
  open.delete(from)
  for(const to of stage.cells){
   const spent=min+cost(from,to)
   if(spent>steps||spent>=(costs.get(to)??Infinity)||taken.has(key(to)))continue
   costs.set(to,spent)
   paths.set(to,[...(paths.get(from)??[]),to])
   open.add(to)
  }
 }
 return paths
}
export class Battle{
 readonly stage:Stage
 private tiles:Map<string,Tile>
 private random:()=>number
 hero:Unit
 foes:Unit[]
 captured=new Set<number>()
 private captureThisMove?:number
 lastCrit=false
 private victoryPaid=false
 constructor(stage=stages[0],random=Math.random,heroXp=0){
  this.stage=stage
  this.tiles=new Map(stage.cells.map(c=>[key(c),c]))
  this.random=random
  this.hero=unit(stage.start.x,stage.start.z,42,'hero',heroXp)
  this.mp=this.maxMp
  this.foes=stage.foes.map(f=>unit(f.x,f.z,f.hp,f.role,(stage.id??0)*100))
 }
 tile(c:Cell){return this.tiles.get(key(c))}
 height(c:Cell){return this.tile(c)?.h??0}
 stepCost(from:Cell,to:Cell){return cost(this.tile(from),this.tile(to))}
 moveCost(path:Cell[],start:Cell=this.hero){
  return path.reduce((sum,c,i)=>sum+this.stepCost(i?path[i-1]:start,c),0)
 }
 turn=1
 get maxMp(){return this.hero.stats.mag+4}
 mp:number
 knight=false
 sword=false
 private phase:'player'|'acted'|'enemies'='player'
 private origin?:Cell
 private defended=false
 private acted=new Set<Unit>()
 get moved(){return !!this.origin}
 get playing(){return !this.over&&this.phase==='player'}
 get canUndo(){return this.playing&&this.moved}
 get move(){return this.knight?4:3}
 get armor(){return toughness(this.hero.stats)+(this.knight?3:0)}
 defense(u:Unit){
  return u.role==='hero'?this.armor+(this.defended?4:0):toughness(u.stats)
 }
 attackPower(u:Unit){
  if(u.role!=='hero')return u.stats.str+2
  return this.sword?u.stats.str+8:u.stats.mag+2
 }
 get power(){return this.attackPower(this.hero)}
 get range(){return this.sword?1:3}
 get spell(){return this.knight?'月轮斩':'双星落'}
 get reach(){return this.knight?2:4}
 get cost(){return this.knight?3:5}
 get damage(){return this.hero.stats.mag+(this.knight?11:13)+(this.sword?0:2)}
 get enemies(){return this.foes.filter(f=>f.hp>0)}
 get won(){
  const atGate=!dist(this.hero,this.stage.goal)
  switch(this.stage.objective){
   case 'gate':return atGate||!this.enemies.length
   case 'clear':return !this.enemies.length
   case 'boss':return !this.enemies.some(f=>f.role==='captain')
   case 'flags':return atGate&&this.captured.size===this.stage.flags.length
  }
 }
 get over(){return this.won||this.hero.hp<=0}
 get paths(){return routes(this.hero,this.enemies,this.playing&&!this.moved?this.move:0,this.stage)}
 moveTo(c:Cell):Cell[]{
  const cell=this.tile(c)
  const path=cell&&this.paths.get(cell)
  if(!path)return []
  this.origin={x:this.hero.x,z:this.hero.z}
  this.hero.x=cell.x
  this.hero.z=cell.z
  const flag=this.stage.flags.findIndex(f=>!dist(f,cell))
  if(flag>=0&&!this.captured.has(flag)){
   this.captured.add(flag)
   this.captureThisMove=flag
  }
  this.rewardVictory()
  return path
 }
 undo(){
  if(!this.canUndo)return false
  Object.assign(this.hero,this.origin)
  if(this.captureThisMove!==undefined)this.captured.delete(this.captureThisMove)
  this.captureThisMove=undefined
  this.origin=undefined
  return true
 }
 equip(knight:boolean,sword:boolean){
  if(!this.playing||this.moved)return false
  this.knight=knight
  this.sword=sword
  return true
 }
 // 移动前也能从候选落点预览。这里不检查回合和魔力，也不消耗随机数。
 preview(attacker:Unit,target:Cell,magic=false,source:Cell=attacker){
  const player=attacker.role==='hero'
  const reach=player?(magic?this.reach:this.range):attacker.role==='archer'?3:1
  const diff=this.height(source)-this.height(target)
  const distance=dist(source,target)
  const melee=distance===1&&Math.abs(diff)<=1
  const range=reach+(reach>1&&diff>0?1:0)
  const base=melee?100:90
  const elevation=melee?0:diff*12
  const cover=!melee&&this.tile(target)?.kind==='wood'?-25:0
  const victim=player?this.enemies.find(f=>!dist(f,target)):this.hero
  const skill=!melee&&victim?2*(attacker.stats.skill-victim.stats.agi):0
  const chance=Math.min(100,Math.max(35,base+skill+elevation+cover))
  const power=player&&magic?this.damage:this.attackPower(attacker)
  const normal=Math.max(1,power-(victim?this.defense(victim):0))
  const damage=Math.min(normal,victim?.hp??Infinity)
  const crit=critChance(attacker.stats)
  const critDamage=Math.min(Math.floor(normal*1.5),victim?.hp??Infinity)
  let reason=''
  if(!this.tile(source)||!this.tile(target)||this.tile(target)?.kind==='rock'||!distance)reason='目标无效'
  else if(distance>range)reason='超出射程'
  else if(reach===1&&!melee)reason='高差过大'
  return {chance,damage,range,reason,base,elevation,cover,skill,crit,critDamage}
 }
 private gain(u:Unit,amount:number){
  u.xp+=amount
  if(u.xp<u.level*100)return
  const next=progression(u.role,u.xp)
  const extraHp=hpGrowth(u.role,next.stats)-hpGrowth(u.role,u.stats)
  u.max+=extraHp
  if(u.hp>0)u.hp+=extraHp
  if(u===this.hero)this.mp+=next.stats.mag-u.stats.mag
  Object.assign(u,next)
 }
 // 击杀与抵达城门都能获胜，查询胜负和重绘界面不发放经验。
 private rewardVictory(){
  if(this.victoryPaid||!this.won)return
  this.victoryPaid=true
  this.gain(this.hero,50)
 }
 private strike(attacker:Unit,target:Unit,attack:ReturnType<Battle['preview']>){
  if(attack.chance<100&&this.random()*100>=attack.chance)return 0
  this.lastCrit=this.random()*100<attack.crit
  const damage=this.lastCrit?attack.critDamage:attack.damage
  target.hp-=damage
  if(damage>0)this.gain(attacker,target.hp===0?50:20)
  this.rewardVictory()
  return damage
 }
 hit(f:Unit,magic:boolean):number|null{
  this.lastCrit=false
  if(!this.playing||!this.enemies.includes(f)||(magic&&this.mp<this.cost))return null
  const attack=this.preview(this.hero,f,magic)
  if(attack.reason)return null
  if(magic)this.mp-=this.cost
  this.phase='acted'
  return this.strike(this.hero,f,attack)
 }
 finishTurn(guard:boolean){
  if(this.over||this.phase==='enemies')return
  this.defended=this.playing&&guard
  this.phase='enemies'
 }
 nextStep(f:Unit){
  if(!this.preview(f,this.hero).reason)return
  const blocked=[this.hero,...this.enemies.filter(enemy=>enemy!==f)]
  const choices=routes(f,blocked,Infinity,this.stage)
  // 找到能出手的最近位置。相同花费时优先选择命中率更高的位置。
  let next:Cell|undefined
  let best=Infinity,accuracy=0
  for(const [tile,path] of choices){
   const attack=this.preview(f,this.hero,false,tile)
   if(attack.reason)continue
   const score=this.moveCost(path,f)
   if(score<best||(score===best&&attack.chance>accuracy)){
    best=score
    accuracy=attack.chance
    next=path[0]
   }
  }
  if(next)return next
  // 前排友军暂时占住狭道时跟进到队尾，不穿过任何单位。
  const heroTile=this.tile(this.hero)
  const follow=heroTile&&routes(f,[],Infinity,this.stage).get(heroTile)?.[0]
  if(follow&&!blocked.some(u=>!dist(u,follow)))return follow
 }
 enemyAct(f:Unit):number|null{
  this.lastCrit=false
  if(this.phase!=='enemies'||this.over||!this.enemies.includes(f)||this.acted.has(f))return null
  this.acted.add(f)
  const attack=this.preview(f,this.hero)
  if(!attack.reason)return this.strike(f,this.hero,attack)
  const step=this.nextStep(f)
  if(step){
   f.x=step.x
   f.z=step.z
  }
  return null
 }
 newTurn(){
  if(this.phase!=='enemies'||this.over||this.acted.size<this.enemies.length)return
  this.phase='player'
  this.acted.clear()
  this.origin=undefined
  this.captureThisMove=undefined
  this.defended=false
  this.mp=Math.min(this.maxMp,this.mp+2)
  this.turn++
 }
}

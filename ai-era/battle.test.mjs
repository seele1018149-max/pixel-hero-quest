import assert from 'node:assert/strict'
import test from 'node:test'
import {Battle,dist,routes} from './battle.ts'
import {stages} from './stages.ts'
import {solutions} from './routes.fixture.mjs'
import {keys,growth,labels,effects,progression} from './stats.ts'

const point=(x,z=0)=>({x,z})
const tile=(x,z=0,h=0,kind='path')=>({x,z,h,kind})
const foe=(x,z=0,role='guard',hp=19)=>({x,z,role,hp})
// 小型固定测试地图独立于生产关卡，调整关卡布局时仍能验证相同的行动规则。
function fixture(changes={},random=()=>.5,xp=0){
 const cells=[]
 for(let x=0;x<9;x++)for(let z=-2;z<=2;z++){
  if(x<3||x>5||Math.abs(z)<2)cells.push(tile(x,z))
 }
 return new Battle({
  id:0,cells,start:point(1),goal:point(8),objective:'gate',flags:[],
  foes:[foe(4),foe(6,-1),foe(7,1,'captain',26)],...changes
 },random,xp)
}

function advance(game,guard=false){
 game.finishTurn(guard)
 for(const enemy of game.enemies)game.enemyAct(enemy)
 game.newTurn()
}

test('不能走到河里、穿过守卫或连续走两次，可以撤销后换装',()=>{
 const g=fixture()
 assert.equal(g.equip(true,true),true)
 for(const pos of [{x:3,z:2},{x:-1,z:0},{x:4,z:0},{x:5,z:0}]){
  assert.deepEqual(g.moveTo(pos),[])
 }
 assert.equal(g.moveTo({x:4,z:-1}).length,4)
 assert.equal(g.canUndo,true)
 assert.equal(g.equip(false,false),false)
 assert.deepEqual(g.moveTo({x:3,z:-1}),[])
 assert.equal(g.undo(),true)
 assert.equal(g.undo(),false)
 assert.equal(dist(g.hero,{x:1,z:0}),0)
 assert.equal(g.equip(false,false),true)
 assert.equal(g.move,3)
 assert.equal(g.range,3)
})

test('目标必须是场上活着的敌人，射程与魔力不足时不消耗行动',()=>{
 const g=fixture()
 const [a,b]=g.foes
 assert.equal(g.hit(b,true),null)
 assert.equal(g.hit({...a},true),null)
 assert.equal(g.mp,12)
 g.mp=4
 assert.equal(g.hit(a,true),null)
 assert.equal(g.hit(a,false),10)
 assert.equal(g.playing,false)
 assert.equal(g.hit(a,false),null)
 assert.equal(g.equip(true,false),false)
 assert.deepEqual(g.moveTo({x:2,z:0}),[])
 advance(g)
 assert.equal(g.mp,6)
 assert.equal(g.hit(a,true),9)
 advance(g)
 assert.equal(g.hit(a,false),null)
 assert.equal(g.playing,true)
})

test('守卫按轮次独立行动，靠近当次不攻击，防御和护甲叠加',()=>{
 const g=fixture()
 const [a,b,c]=g.foes
 g.equip(true,true)
 g.moveTo({x:2,z:0})
 assert.equal(g.enemyAct(a),null)
 assert.equal(a.x,4)
 g.finishTurn(true)
 assert.equal(g.enemyAct(a),null)
 assert.equal(a.x,3)
 assert.equal(g.enemyAct(a),null)
 g.newTurn()
 assert.equal(g.turn,1)
 g.enemyAct(b)
 g.enemyAct(c)
 g.newTurn()
 assert.equal(g.turn,2)
 assert.equal(g.mp,12)
 g.finishTurn(true)
 assert.equal(g.enemyAct(a),2)
 assert.equal(g.hero.hp,40)
 g.enemyAct(b)
 g.enemyAct(c)
 g.newTurn()
 assert.equal(g.hit(a,false),15)
 g.finishTurn(true)
 assert.equal(g.enemyAct(a),6)
})

test('骑士沿桥侧翼三回合抵达城门，剩余守军不再行动',()=>{
 const g=fixture()
 g.equip(true,true)
 assert.equal(g.moveTo({x:4,z:-1}).length,4)
 assert.equal(g.hit(g.foes[0],true),19)
 assert.equal(g.canUndo,false)
 advance(g)
 assert.equal(g.moveTo({x:7,z:0}).length,4)
 advance(g,true)
 assert.equal(g.moveTo(g.stage.goal).length,1)
 assert.equal(g.enemies.length,2)
 assert.equal(g.won,true)
 assert.equal(g.undo(),false)
 advance(g)
 assert.equal(g.turn,3)
})

test('法师在桥头四回合击退全部守军',()=>{
 const g=fixture()
 g.moveTo({x:2,z:0})
 for(const [i,damage] of [19,19,24].entries()){
  assert.equal(g.hit(g.foes[i],true),damage)
  advance(g)
 }
 assert.equal(g.turn,4)
 assert.equal(g.mp,4)
 assert.equal(g.hit(g.foes[2],false),2)
 assert.equal(g.enemies.length,0)
 assert.equal(g.won,true)
 assert.equal(g.playing,false)
})

test('长期停留原地会战败，血量不为负且无法继续行动',()=>{
 const g=fixture()
 for(let i=0;i<20&&!g.over;i++)advance(g,true)
 assert.equal(g.hero.hp,0)
 assert.equal(g.won,false)
 assert.equal(g.playing,false)
 assert.equal(g.hit(g.enemies[0],true),null)
 assert.equal(g.paths.size,0)
})

test('浅滩和上坡花费相加，林地不减速，岩石和两层陡坡不可直接跨过',()=>{
 const a=point(1),b=point(2),c=point(3)
 const game=fixture({cells:[
  tile(1),tile(2,0,1,'ford'),tile(3,0,0,'wood'),tile(3,1,0,'rock'),tile(4,0,2)
 ]})
 assert.equal(game.stepCost(a,b),3)
 assert.equal(game.moveCost([b,c],a),4)
 assert.equal(game.stepCost(c,point(3,1)),Infinity)
 assert.equal(game.stepCost(c,point(4)),Infinity)
 assert.equal(game.stepCost(a,c),Infinity)
 assert.equal(game.stepCost(a,point(0)),Infinity)
 assert.equal(game.paths.has(game.tile(c)),false)
 game.equip(true,false)
 assert.equal(game.moveTo(c).length,2)
})

test('平地绕行比连续浅滩更省步数，仍会在受限时保留更长路线',()=>{
 const cells=[0,1,2,3,4].flatMap(x=>[tile(x,0,0,x>0&&x<4?'ford':'path'),tile(x,1)])
 const g=fixture({cells,start:point(0)})
 const end=g.tile(point(4))
 const path=routes(g.hero,[],6,g.stage).get(end)
 assert.equal(g.moveCost(path),6)
 assert.equal(path.length,6)
 assert.equal(g.moveCost(routes(g.hero,[point(2,1)],7,g.stage).get(end)),7)
})

test('预览高低差、远程林地、魔力与命中临界点，落空也消耗行动',()=>{
 const g=fixture({cells:[tile(1,0,1),tile(2),tile(4,0,0,'wood'),tile(6,0,0)]},()=>.77)
 const target=g.foes[0]
 assert.deepEqual(g.preview(g.hero,target,true),{
  base:90,elevation:12,cover:-25,chance:77,range:5,damage:19,reason:'',
  skill:0,crit:10,critDamage:19
 })
 assert.equal(g.preview(g.hero,target,false,point(2)).chance,65)
 assert.equal(g.hit(target,true),0)
 assert.equal(g.mp,7)
 assert.equal(target.hp,19)
 assert.equal(g.playing,false)
 assert.equal(g.hit(target,true),null)
 const g2=fixture({cells:g.stage.cells},()=>.7699)
 assert.equal(g2.hit(g2.foes[0],true),19)
})

test('贴身攻击不受低地和林地影响，隔两层近战无效，远程仍可出手',()=>{
 const g=fixture({cells:[tile(1),tile(2,0,1,'wood'),tile(3,0,2),tile(4,0,4,'wood')],foes:[foe(2),foe(4)]},()=>.999)
 const [a,b]=g.foes
 assert.equal(g.preview(g.hero,a).chance,100)
 assert.equal(g.preview(g.hero,b).chance,35)
 assert.equal(g.preview(g.hero,b,false,point(3)).chance,41)
 g.equip(false,true)
 assert.equal(g.preview(g.hero,b,false,point(3)).reason,'高差过大')
 assert.equal(g.hit(a,false),15)
})

test('高地弓手射程提升，平地下限缩短，预览自动反映防御是否生效',()=>{
 const g=fixture({cells:[tile(1,0,0,'wood'),tile(2),tile(3),tile(4),tile(5,0,1)],foes:[foe(5,0,'archer')]},()=>.76)
 const f=g.foes[0]
 assert.equal(g.preview(f,g.hero).range,4)
 assert.equal(g.preview(f,g.hero).chance,77)
 assert.equal(g.preview(f,g.hero).damage,9)
 g.finishTurn(true)
 assert.equal(g.preview(f,g.hero).damage,5)
 assert.equal(g.enemyAct(f),5)
 g.newTurn()
 assert.equal(g.preview(f,g.hero).damage,9)
 const flat=fixture({foes:[foe(5,0,'archer')]},()=>.95)
 const archer=flat.foes[0]
 assert.equal(flat.preview(archer,flat.hero).range,3)
 assert.equal(flat.preview(archer,flat.hero).reason,'超出射程')
 advance(flat)
 assert.equal(archer.x,4)
 flat.finishTurn(false)
 assert.equal(flat.enemyAct(archer),0)
 assert.equal(flat.hero.hp,42)
})

test('铁卫隔断崖会绕行，在可近战的位置停下',()=>{
 const g=fixture({cells:[tile(1),tile(2,0,2),tile(2,1,1),tile(1,1)],foes:[foe(2)]})
 const f=g.foes[0]
 assert.equal(g.preview(f,g.hero).reason,'高差过大')
 advance(g)
 assert.equal(dist(f,point(2,1)),0)
 advance(g)
 assert.equal(dist(f,point(1,1)),0)
 advance(g)
 assert.equal(g.hero.hp,33)
})

test('符文台须停在上面，撤销只归还本次占领的，清场后仍需抵达终点',()=>{
 const g=fixture({objective:'flags',flags:[point(2),point(4)],goal:point(3),foes:[foe(1,1)]})
 assert.equal(g.hit(g.foes[0],true),19)
 assert.equal(g.won,false)
 advance(g)
 g.moveTo(g.stage.goal)
 assert.equal(g.captured.size,0)
 assert.equal(g.won,false)
 g.undo()
 g.moveTo(point(2))
 assert.deepEqual([...g.captured],[0])
 g.undo()
 assert.equal(g.captured.size,0)
 g.moveTo(point(2))
 advance(g)
 g.moveTo(point(4))
 g.undo()
 assert.deepEqual([...g.captured],[0])
 g.moveTo(point(4))
 advance(g)
 g.moveTo(point(2))
 g.undo()
 assert.deepEqual([...g.captured],[0,1])
 g.moveTo(g.stage.goal)
 assert.equal(g.won,true)
})

test('讨伐队长和清场要求不同，抵达城门不会跳过战斗',()=>{
 for(const objective of ['boss','clear']){
  const g=fixture({objective,goal:point(2),foes:[foe(1,1),foe(3,0,'captain')]})
  g.moveTo(g.stage.goal)
  assert.equal(g.won,false)
  g.hit(g.foes[1],true)
  assert.equal(g.won,objective==='boss')
  if(objective==='clear'){
   advance(g)
   g.hit(g.foes[0],true)
   assert.equal(g.won,true)
  }
 }
})

test('狭道后排会跟进，不能穿过前排',()=>{
 const g=fixture({cells:[1,2,3,4].map(x=>tile(x)),foes:[foe(2),foe(4)]})
 advance(g)
 assert.equal(g.foes[1].x,3)
 advance(g)
 assert.equal(g.foes[1].x,3)
})

test('教学关能从高台必中，林地低处与高台对射双方分别计算',()=>{
 const first=new Battle()
 first.moveTo(point(2))
 assert.equal(first.preview(first.hero,first.foes[0],true).chance,100)
 const second=new Battle(stages[1],()=>.5,100)
 second.moveTo(point(2))
 assert.equal(second.preview(second.hero,second.foes[0],true).chance,78)
 assert.equal(second.preview(second.foes[0],second.hero).chance,77)
})

test('首关击杀及胜利升至二级，读取结果或重复操作不能再次领取奖励',()=>{
 const g=new Battle(stages[0],()=>.5)
 const [guard]=g.foes
 assert.equal(g.preview(g.hero,guard).chance,90)
 g.moveTo(point(2))
 assert.equal(g.hit(guard,true),19)
 assert.equal(g.hero.xp,100)
 assert.equal(g.hero.level,2)
 assert.equal(g.hero.hp,44)
 assert.equal(g.mp,8)
 assert.equal(g.maxMp,13)
 assert.equal(g.won,true)
 assert.equal(g.hit(guard,false),null)
 advance(g)
 assert.equal(g.hero.xp,100)
 assert.equal(guard.hp,0)
 assert.equal(guard.xp,0)
})

test('仅夺门加五十经验，跨过升级线后剩余经验保留',()=>{
 const g=fixture({goal:point(2)},()=>.5,85)
 g.moveTo(g.stage.goal)
 assert.equal(g.hero.xp,135)
 assert.equal(g.hero.level,2)
 assert.equal(g.canUndo,false)
 assert.equal(g.enemies.length,3)
 assert.deepEqual(g.moveTo(g.stage.goal),[])
 assert.equal(g.hero.xp,135)
})

test('升级保留已损失的生命和魔力，转职和换装不重算基础六维',()=>{
 const g=fixture({},()=>.5,90)
 g.hero.hp-=7
 g.mp-=3
 assert.equal(g.hit(g.foes[0],false),10)
 assert.equal(g.hero.xp,110)
 assert.equal(g.hero.hp,g.hero.max-7)
 assert.equal(g.mp,g.maxMp-3)
 advance(g)
 const before={...g.hero.stats}
 g.equip(true,true)
 assert.equal(g.power,before.str+8)
 assert.equal(g.damage,before.mag+11)
 g.equip(false,false)
 assert.equal(g.power,before.mag+2)
 assert.equal(g.damage,before.mag+15)
 assert.deepEqual(g.hero.stats,before)
 const next=fixture({},()=>.5,g.hero.xp)
 assert.deepEqual(next.hero.stats,before)
 assert.equal(next.hero.hp,next.hero.max)
 assert.equal(next.mp,next.maxMp)
})

test('各角色按累计比例成长，每项说明对应有效数值',()=>{
 assert.deepEqual(keys,['str','mag','end','agi','luck','skill'])
 for(const role of ['hero','guard','archer','captain']){
  const base=progression(role,0)
  const first=progression(role,100)
  assert.notDeepEqual(first.stats,base.stats)
  for(const key of keys){
   assert.ok(labels[key]&&effects[key]&&effects[key].length<=18)
   assert.ok(growth[role][key]>0&&growth[role][key]<=100)
   assert.equal(progression(role,799).stats[key],base.stats[key]+Math.floor(7*growth[role][key]/100+.5))
  }
 }
})

test('技巧和敏捷按差值修正远程命中，贴身必中',()=>{
 const g=fixture({},()=>.5,400)
 const f=g.foes[0]
 const preview=g.preview(g.hero,f)
 assert.equal(preview.skill,6)
 assert.equal(preview.chance,96)
 f.stats.agi+=4
 assert.equal(g.preview(g.hero,f).chance,88)
 assert.equal(g.preview(g.hero,f,false,point(3)).chance,100)
})

test('暴击独立判定且扣防后计算，实际伤害不超出剩余生命',()=>{
 const g=fixture({foes:[foe(2,0,'guard',40)]},()=>.099)
 g.equip(true,true)
 const f=g.foes[0]
 f.stats.end=8
 assert.equal(g.defense(f),1)
 const p=g.preview(g.hero,f)
 assert.equal(p.damage,14)
 assert.equal(p.crit,10)
 assert.equal(p.critDamage,21)
 assert.equal(g.hit(f,false),21)
 assert.equal(g.lastCrit,true)
 advance(g)
 assert.equal(g.preview(g.hero,f).critDamage,19)
 assert.equal(g.hit(f,false),19)
 assert.equal(f.hp,0)
 const normal=fixture({},()=>.1)
 assert.equal(normal.hit(normal.foes[0],false),10)
 assert.equal(normal.lastCrit,false)
 const miss=fixture({},()=>.99)
 assert.equal(miss.hit(miss.foes[0],false),0)
 assert.equal(miss.lastCrit,false)
 assert.equal(miss.hero.xp,0)
})

test('铁卫连续命中升级，击败英雄再获三十经验，战败不复活',()=>{
 const g=fixture({foes:[foe(2)]})
 const [f]=g.foes
 for(let i=0;i<5;i++)advance(g,true)
 assert.equal(f.level,2)
 assert.equal(f.xp,100)
 assert.equal(g.attackPower(f),10)
 assert.equal(f.max,21)
 assert.equal(g.hero.hp,17)
 advance(g)
 advance(g)
 assert.equal(f.xp,170)
 assert.equal(g.hero.hp,0)
 assert.equal(g.hero.xp,0)
 assert.equal(g.won,false)
})

for(const stage of stages)test(stage.name+'所有可走格相连',()=>{
 const g=new Battle(stage,()=>.5)
 const reachable=routes(g.hero,[],Infinity,stage)
 for(const c of stage.cells){
  if(c.kind!=='rock'&&dist(c,g.hero))assert.ok(reachable.has(c),'孤立地形 '+JSON.stringify(c))
 }
})

test('七关连续继承经验，完成所有关卡且每次出手的伤害符合预览',()=>{
 let xp=0
 for(const stage of stages){
  const g=new Battle(stage,()=>.5,xp)
  assert.equal(g.hero.hp,g.hero.max)
  assert.equal(g.mp,g.maxMp)
  assert.equal(g.hero.xp,xp)
  assert.ok(g.foes.every(f=>f.level===stage.id+1))
  for(const action of solutions[stage.id]){
   const label=stage.name+' 第'+g.turn+'回合'
   const {x,z,enemy,magic=false}=action
   assert.ok(g.equip(!!action.knight,!!action.sword),label)
   if(x!==undefined)assert.ok(g.moveTo(point(x,z)).length,label+' 无法移动')
   if(enemy!==undefined){
    const target=g.foes[enemy]
    const expected=g.preview(g.hero,target,magic)
    assert.equal(expected.reason,'',label+' 无法攻击')
    assert.equal(g.hit(target,magic),expected.damage,label)
    xp+=target.hp===0?50:20
   }
   if(!g.over)advance(g,enemy===undefined)
  }
  assert.ok(g.won,stage.name)
  xp+=50
  assert.equal(g.hero.xp,xp,stage.name)
 }
})

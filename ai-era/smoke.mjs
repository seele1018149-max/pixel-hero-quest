import {chromium} from '../../tools/pixel-browser-check/node_modules/playwright-core/index.mjs'
import {PNG} from 'pngjs'
import assert from 'node:assert/strict'
import {stages,RISE} from './stages.ts'
import {Battle} from './battle.ts'
import {solutions} from './routes.fixture.mjs'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true})
p.setDefaultTimeout(8000)
const errors=[]
p.on('pageerror',e=>{console.log('ERROR',e);errors.push(e)})
const open=async ()=>{
 await p.goto(new URL('dist/index.html',import.meta.url).href)
 await p.waitForSelector('#splash',{state:'detached'})
}
const shot=name=>p.screenshot({path:'dist/'+name+'.png'})
const click=id=>p.click('#'+id)
const text=id=>p.textContent('#'+id)
const autoSkip=()=>p.evaluate(()=>{
 const duel=document.querySelector('#duel')
 new MutationObserver(()=>{
  if(duel.open)document.querySelector('#skip').click()
 }).observe(duel,{attributes:true,attributeFilter:['open']})
})
async function checkDuel(name){
 await p.waitForSelector('#duel[open]')
 await p.waitForTimeout(710)
 const arena=PNG.sync.read(await shot(name))
 assert(new Set(arena.data.filter((_,i)=>i%16===0)).size>110)
 assert(await p.isVisible('#duel'))
}
function screen(id,x,z){
 const {width:w,height:h}=p.viewportSize()
 const stacked=w<576||(w<=650&&h>500)
 const top=stacked?124:h<=500?48:w<=1100||h<=640?68:82
 const bottom=stacked?248:h<=500?85:w<=1100||h<=640?124:140
 const cos=Math.cos(.51),sin=Math.sin(.51),norm=Math.hypot(14.5,14)
 const points=stages[id].cells.map(c=>({
  ...c,u:cos*(c.x-4)+sin*c.z,
  v:((c.h*RISE-.5)*14+14.5*(sin*(c.x-4)-cos*c.z))/norm
 }))
 const high=Math.max(...points.map(c=>c.v))+1.26
 const low=Math.min(...points.map(c=>c.v))-.55
 const scale=Math.min(w/(2*Math.max(...points.map(c=>Math.abs(c.u)))+2),Math.max(h*.46,h-top-bottom)/(high-low))
 const target=points.find(c=>c.x===x&&c.z===z)
 return [w/2+scale*target.u,(h+top-bottom)/2+scale*((high+low)/2-target.v)]
}
const gotoStage=async id=>{
 await click('campaign')
 await p.locator('#list button').nth(id).click()
 await p.waitForTimeout(380)
 assert.equal(await text('stage'),stages[id].name)
}
try{
 await p.context().setOffline(true)
 await open()
 if(process.argv.includes('--campaign')){
  // Limit test-only random samples to the same one-percent bucket as the unit tests.
  await p.evaluate(()=>{const original=Math.random; Math.random=()=>.5+.009*original()})
  await autoSkip()
  let job=false,blade=false,xp=0
  for(const stage of stages){
   assert.equal(await text('stage'),stage.name)
   const b=new Battle(stage,()=>.5,xp)
   for(const action of solutions[stage.id]){
    const {x,z,enemy,magic=false,knight=false,sword=false}=action
    await p.waitForSelector('#move:enabled')
    assert.equal(Number(await text('turn')),b.turn)
    assert.equal(await text('hp'),b.hero.hp+'/'+b.hero.max)
    assert.equal(await text('mp'),b.mp+'/'+b.maxMp)
    assert.equal(await text('xp'),b.hero.xp%100+'/100')
    assert.equal(await text('level'),'Lv.'+b.hero.level)
    if(knight!==job||sword!==blade){
     await click('gear')
     await click(knight?'knight':'mage')
     await click(sword?'sword':'staff')
     await click('apply')
     job=knight;blade=sword
    }
    b.equip(knight,sword)
    if(x!==undefined){
     assert(b.moveTo({x,z}).length)
     await p.mouse.click(...screen(stage.id,x,z))
     if(!b.won){
      await p.waitForSelector('#move:enabled')
      assert.match(await text('move'),/撤销/)
     }
    }
    if(enemy!==undefined){
     const f=b.foes[enemy],plan=b.preview(b.hero,f,magic)
     await click(magic?'magic':'attack')
     await p.mouse.click(...screen(stage.id,f.x,f.z))
     await p.waitForSelector('#forecast[open]')
     assert.equal(await text('accuracy'),plan.chance+'% 命中')
     assert.equal(await text('critical'),'暴击率 '+plan.crit+'%　暴击伤害 '+plan.critDamage)
     assert.equal(await text('amount'),'伤害 '+plan.damage+'　敌方生命 '+f.hp+' / '+f.max)
     await click('strike')
     b.hit(f,magic)
    }else if(!b.won)await click('wait')
    if(!b.over){
     b.finishTurn(enemy===undefined)
     for(const f of b.enemies)b.enemyAct(f)
     b.newTurn()
     await p.waitForFunction(n=>Number(document.querySelector('#turn').textContent)===n,b.turn)
    }
   }
   await p.waitForSelector('#result[open]')
   assert.match(await text('result'),/战斗胜利|王庭光复/)
   assert((await text('growthSummary')).startsWith('经验 +'+(b.hero.xp-xp)+'　Lv.'+b.hero.level))
   xp=b.hero.xp
   console.log(stage.name,b.turn,'turns passed, XP',xp)
   if(stage.id+1<stages.length)await click('next')
  }
  assert(await p.isHidden('#next'))
  assert.equal(errors.length,0)
 }else{
 const initial=PNG.sync.read(await shot('Tutorial'))
 await p.waitForTimeout(450)
 const next=PNG.sync.read(await p.screenshot())
 let count=0
 for(let i=0;i<initial.data.length;i+=4)if(initial.data[i]!==next.data[i])count++
 assert(count>100)
 console.log('Animated pixels:',count)
 await click('face')
 assert.equal(await p.locator('#attributes tr').count(),6)
 assert.match(await text('attributes'),/魔力875%9/)
 await shot('Sheet')
 await p.locator('#roster button').nth(1).click()
 assert.match(await text('profileName'),/铁卫/)
 await p.click('#sheet .close')
 await click('gear')
 await click('knight');await click('sword')
 await shot('Gear')
 await click('apply')
 assert.equal(await text('job'),'星辉骑士')
 await click('rotate');await click('zoom')
 await shot('Alt')
 await open()
 const cell=(x,z,id=0)=>p.mouse.click(...screen(id,x,z))
 const ready=async()=>p.waitForSelector('#move:enabled')
 const turn=n=>p.waitForFunction(n=>Number(document.querySelector('#turn').textContent)===n&&!document.querySelector('#move').disabled,n)
 const move=async(x,z)=>{await cell(x,z);await ready();assert.match(await text('move'),/撤销/)}
 await click('gear');await click('knight');await click('sword');await click('apply')
 await move(3,0)
 await click('magic')
 await cell(4,0)
 assert.match(await text('amount'),/伤害 19/)
 await click('strike')
 await checkDuel('Sword')
 assert.match(await text('duelMove'),/月轮斩/)
 await p.keyboard.press('Escape')
 await p.waitForSelector('#result[open]')
 assert.match(await text('growthSummary'),/经验 \+100/)
 await open()
 await click('magic')
 await cell(4,0)
 assert.match(await text('accuracy'),/90%/)
 await click('inspect')
 assert.match(await text('profileName'),/铁卫/)
 await p.click('#sheet .close')
 await p.click('#forecast .close')
 await click('move')
 await move(2,0)
 assert(await p.isDisabled('#gear'))
 await click('move')
 assert(await p.isEnabled('#gear'))
 await move(2,0)
 await cell(4,0)
 assert.match(await text('accuracy'),/100%/)
 await shot('Forecast')
 await click('strike')
 await checkDuel('Duel')
 await p.waitForSelector('#result[open]')
 assert.match(await text('result'),/守军已全灭/)
 assert.match(await text('growthSummary'),/经验 \+100.*Lv.2.*魔力 \+1/)
 await shot('Victory')
 await click('next')
 assert.equal(await text('stage'),stages[1].name)
 assert.equal(await text('hp'),'44/44')
 assert.equal(await text('mp'),'13/13')
 await cell(2,0,1)
 await ready()
 await click('magic')
 await cell(5,0,1)
 assert.match(await text('accuracy'),/78%/)
 await p.click('#forecast .close')
 await click('move')
 await click('levels');await click('danger')
 await shot('Elevation')
 await click('danger');await click('levels')
 console.log('Terrain preview, movement and campaign progression OK')
 for(let id=2;id<7;id++){
  await gotoStage(id)
  await shot('Mission'+id)
  if(id===2){
   await click('gear');await click('knight');await click('apply')
   await cell(2,-1,id);await ready()
   assert.match(await text('quest'),/1\/2/)
   await click('move')
   assert.match(await text('quest'),/0\/2/)
  }
 }
 await click('campaign');await shot('Atlas');await p.click('#atlas .close')
 await gotoStage(3)
 await click('menu');await click('reset')
 await click('gear');await click('mage');await click('apply')
 await autoSkip()
 for(let i=0;i<35;i++){
  await click('wait')
  await p.waitForSelector('#wait:enabled,#result[open]')
  if(await p.isVisible('#result'))break
 }
 assert.match(await text('result'),/战斗失利/)
 await click('retry')
 assert.equal(await text('level'),'Lv.2')
 assert.equal(await text('xp'),'0/100')
 console.log('Defeat')
 await open()
 for(const [width,height] of [[844,390],[640,360],[390,844],[320,680]]){
  await p.setViewportSize({width,height})
  await p.waitForTimeout(400)
  await shot('Mobile'+width)
  const pixels=PNG.sync.read(await p.screenshot()).data
  assert(new Set(pixels.filter((_,i)=>i%16===0)).size>100)
  await p.tap('#face')
  assert(await p.locator('#sheet').evaluate(e=>e.scrollWidth<=e.clientWidth))
  await shot('Sheet'+width)
  await p.tap('#sheet .close')
  await p.tap('#gear')
  await shot('Gear'+width)
  await p.tap('#apply')
  if(width===844||width===320){
   await p.touchscreen.tap(...screen(0,2,0))
   await ready()
   assert.match(await text('move'),/撤销/)
   await p.tap('#magic')
   await p.touchscreen.tap(...screen(0,4,0))
   await p.tap('#strike')
   await checkDuel('Duel'+width)
   await p.tap('#skip')
   await p.waitForSelector('#result[open]')
   await click('next')
   await click('wait')
   await turn(2)
   await click('wait')
   await turn(3)
   await click('wait')
   await checkDuel('Archer'+width)
   await turn(4)
   console.log('Touch movement, spell and turn OK')
   await open()
  }
  await gotoStage(6);await shot('Night'+width)
  await open()
 }
 assert.equal(errors.length,0)
 }
}catch(error){
 console.log('Stage',await text('stage'),'turn',await text('turn'))
 await shot('TestFailure')
 throw error
}finally{await browser.close()}

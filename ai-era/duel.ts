import backgrounds from './arenas.png'
import {fighter} from './fighters'
import type {Battle,Unit} from './battle'
import {keys,labels} from './stats'
import {terrainNames} from './stages'
import {sprite} from './sprites'

const arena=new Image()
export async function prepareDuel(){
 arena.src=backgrounds
 await arena.decode()
}
export const roleName=(u:Unit)=>({hero:'Gemini',guard:'铁卫',archer:'弓手',captain:'守卫长'})[u.role]
export function look(b:Battle,u:Unit):Parameters<typeof sprite>[0]{
 if(u.role==='hero')return b.knight?'knight':'mage'
 return u.role==='guard'?'enemy':u.role
}
export function gains(before:Pick<Unit,'stats'|'level'>,after:Unit){
 if(after.level===before.level)return ''
 return 'Lv.'+after.level+'　'+keys.filter(k=>after.stats[k]>before.stats[k])
  .map(k=>labels[k]+' +'+(after.stats[k]-before.stats[k])).join('　')
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
function ease(t:number){
 const s=clamp(t)
 return s*s*(3-2*s)
}
type Pen=CanvasRenderingContext2D

function star(pen:Pen,x:number,y:number,r:number,angle:number,col:string){
 pen.save()
 pen.translate(x,y);pen.rotate(angle)
 pen.fillStyle=col
 pen.beginPath()
 for(let j=0;j<8;j++){
  pen.lineTo(j%2?r*.19:r,0)
  pen.rotate(Math.PI/4)
 }
 pen.closePath();pen.fill();pen.restore()
}
function shadow(ctx:Pen,x:number,y:number,s:number){
 ctx.fillStyle='#170d2985'
 ctx.beginPath();ctx.ellipse(x,y,56*s,10*s,0,0,Math.PI*2);ctx.fill()
}
function project(ctx:Pen,action:'shoot'|'cast'|'slash',p:number,start:number,end:number,foot:number,k:number,magic:boolean){
 const sign=Math.sign(end-start)
 ctx.save()
 const ratio=clamp((p-.32)/.23)
 const dx=start+sign*k*(action==='shoot'?43:72)
 const px=dx+(end-dx)*ratio
 const y=foot-(action==='cast'?120-38*ratio:94)*k
 if(action==='cast'){
  const radius=k*(magic?36:23)*(ease((p-.08)/.22)-ease((p-.49)/.07))
  ctx.shadowBlur=18;ctx.shadowColor=magic?'#752aff':'#258def'
  for(let j=0;j<=Number(magic);j++){
   const v=(j?1:-1)*Math.sin(Math.PI*ratio)
   const sy=y+v*82*k
   ctx.strokeStyle='#e3b3ff';ctx.lineWidth=k*4
   ctx.beginPath()
   ctx.moveTo(px,sy);ctx.lineTo(px-(end-dx)*.17*ratio,sy+v*6*k);ctx.stroke()
   star(ctx,px,sy,radius*1.48,p*4,'#936bff')
   star(ctx,px,sy,radius,p*4,'#fff7d0')
   for(let a=0;a<9;a++)star(ctx,px+Math.cos(a*2+p*4)*radius*1.4,sy+Math.sin(a*2+p*4)*radius*1.4,k*3,p,'#fff5b8')
  }
 }else if(action==='shoot'){
  if(p>.19){
   ctx.translate(px,y);ctx.scale(sign*k,k)
   ctx.fillStyle='#532529';ctx.fillRect(-46,-2,76,5)
   ctx.fillStyle='#fce29b';ctx.fillRect(-46,-1,75,2)
   ctx.fillStyle='#dfe6fb'
   ctx.beginPath();ctx.moveTo(22,-6);ctx.lineTo(36,0);ctx.lineTo(22,6);ctx.fill()
   ctx.fillRect(-49,-4,12,8)
  }
 }else if(p>.37){
  ctx.translate(end,foot-85*k)
  ctx.scale(sign*k,k)
  ctx.rotate(-.65)
  ctx.shadowBlur=14;ctx.shadowColor=magic?'#27e7ea':'#fec977'
  ctx.strokeStyle=magic?'#84ffff':'#ffad59';ctx.lineWidth=11
  ctx.beginPath()
  ctx.arc(-50,-10,73,-1.4,-1.4+clamp((p-.37)/.18)*2.73)
  ctx.stroke();ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke()
 }
 ctx.restore()
}

function impact(ctx:Pen,x:number,y:number,k:number,t:number,damage:number,crit:boolean){
 ctx.save()
 ctx.translate(x,y)
 if(damage){
  for(let i=0;i<22;i++){
   const angle=i*2.4,distance=k*(i%3+1)*51*ease(t*2.7)
   const dx=Math.cos(angle)*distance,dy=Math.sin(angle)*distance+k*t*t*110
   const radius=k*(5+8*(i%2))*(1-clamp(t*1.8))
   star(ctx,dx,dy,radius,t*3.2,i%2?'#ffffe9':'#ffbd45')
  }
  star(ctx,0,0,k*100*(1-clamp(t*5)),.2,'#fff7e2')
 }
 ctx.globalAlpha=clamp((1-t)*4)
 const cy=-k*(90+42*ease(t*2)+17*Math.sin(Math.PI*t))
 ctx.fillStyle=crit?'#ffe58b':damage?'#ffffff':'#95eeff'
 ctx.strokeStyle='#291025'
 ctx.lineWidth=5;ctx.lineJoin='round';ctx.textAlign='center'
 ctx.font='bold '+Math.max(24,Math.round(k*(crit?38:32)))+'px Georgia, Microsoft YaHei, sans-serif'
 const label=crit?'暴击 −'+damage:damage?'−'+damage:'闪避'
 ctx.strokeText(label,0,cy);ctx.fillText(label,0,cy)
 ctx.restore()
}

function bar(el:HTMLElement,b:Battle,u:Unit){
 el.querySelector('b')!.textContent=roleName(u)
 const terrain=b.tile(u)!
 el.querySelector('small')!.textContent='Lv.'+u.level+' · '+terrainNames[terrain.kind]+' '+terrain.h
 el.querySelector('i')!.style.width=u.hp/u.max*100+'%'
 el.querySelector('span')!.textContent='HP  '+u.hp+' / '+u.max
}

// 只播放已结算的攻击，跳过演出也不会再次判定命中或发放经验。
export async function duel(b:Battle,before:Unit,target:Unit,damage:number,magic:boolean,
 plan:ReturnType<Battle['preview']>,ring:(...notes:number[])=>void){
 const root=document.querySelector<HTMLDialogElement>('#duel')!
 const canvas=root.querySelector('canvas')!
 const ctx=canvas.getContext('2d')!
 const hero=before.role==='hero'
 const actor=hero?b.hero:b.foes.find(f=>f.x===before.x&&f.z===before.z)!
 const defender={...target,hp:target.hp+damage}
 const enemy=hero?target:actor
 const action=actor.role==='archer'?'shoot':hero&&(magic?!b.knight:!b.sword)?'cast':'slash'
 const active=fighter(look(b,actor),b.sword)
 const passive=fighter(look(b,target),b.sword)
 const crit=b.lastCrit
 const sourceBar=root.querySelector<HTMLElement>(hero?'.ally':'.rival')!
 const targetBar=root.querySelector<HTMLElement>(hero?'.rival':'.ally')!
 const gainsPanel=root.querySelector<HTMLElement>('#duelGain')!
 const xp=actor.xp-before.xp
 bar(sourceBar,b,before);bar(targetBar,b,defender)
 gainsPanel.hidden=true
 const name=magic?b.spell:action==='shoot'?'穿云箭':action==='cast'?'星光弹':'剑击'
 root.querySelector('#duelMove strong')!.textContent=name
 root.querySelector('#duelMove small')!.textContent='命中 '+plan.chance+'%　暴击 '+plan.crit+'%'
 const index={meadow:0,autumn:1,snow:2,dusk:3}[b.stage.theme]
 const x0=index%2*836+3,y0=index>=2?473:3
 const duration=magic?2210:hero?1850:1570
 let resolved=false,frame=0
 root.showModal()
 return new Promise<void>(resolve=>{
  function finish(){
   cancelAnimationFrame(frame)
   root.close()
   resolve()
  }
  root.oncancel=e=>{e.preventDefault();finish()}
  root.querySelector('button')!.onclick=finish
  const startTime=performance.now()
  const paint=(now:number)=>{
   const t=clamp((now-startTime)/duration)
   const width=root.clientWidth,height=root.clientHeight
   const density=Math.min(1.5,devicePixelRatio)
   if(canvas.width!==Math.round(width*density)||canvas.height!==Math.round(height*density)){
    canvas.width=Math.round(width*density);canvas.height=Math.round(height*density)
   }
   ctx.setTransform(density,0,0,density,0,0)
   ctx.imageSmoothingEnabled=false
   const paneW=Math.max(width,height*1.79),paneH=Math.max(height,width/1.79)
   const k=Math.min(height/440,width/565),foot=height*.805
   const left=width*.255,right=width*.745
   const sign=hero?1:-1
   const defenderX=hero?right:left
   const origin=hero?left:right
   const charge=ease((t-.12)/.24)-ease((t-.64)/.25)
   const distance=action==='slash'?Math.max(0,(right-left)-116*k):k*9
   const attackerX=origin+distance*sign*charge
   const hitTime=action==='slash'?.475:.55
   const hitT=clamp((t-hitTime)/(1-hitTime))
   const shake=damage?Math.sin(hitT*85)*Math.max(0,1-7*hitT)*k*(crit?10:6):0
   const victimX=defenderX+sign*k*(damage?16:42)*Math.sin(Math.PI*clamp(hitT*1.45))
   if(t>=hitTime&&!resolved){
    resolved=true
    if(damage)ring(...(crit?[220,440,880]:[196,103]))
    else ring(494,740)
   }
   ctx.save()
   ctx.translate(shake,0)
   ctx.drawImage(arena,x0,y0,830,463,(width-paneW)/2-15,foot-.815*paneH,paneW+30,paneH*1.03)
   for(let i=0;i<31;i++){
    const x=(i*.163+now*.000018)%1*width
    const y=(i*.231+now*.00017)%1*height
    ctx.fillStyle=['#ffc2c8','#ffd052','#fff','#ffc878'][index]
    ctx.fillRect(x,y,3*k,1.5*k)
   }
   shadow(ctx,attackerX,foot,k)
   shadow(ctx,victimX,foot,k*(target.hp?1:1-ease((hitT-.33)/.48)))
   ctx.save()
   ctx.translate(attackerX,foot-k*14*Math.sin(Math.PI*charge))
   ctx.scale(k,k)
   active(ctx,action,clamp((t-.09)/.7))
   ctx.restore()
   ctx.save()
   ctx.translate(victimX,foot-(damage?0:22*k*Math.sin(Math.PI*clamp(hitT*1.6))))
   if(!target.hp)ctx.globalAlpha=1-ease((hitT-.28)/.5)
   const guardScale=k*(enemy.role==='captain'&&hero?1.06:1)
   ctx.scale(guardScale,guardScale)
   passive(ctx,resolved?(damage?'hurt':'dodge'):'idle',resolved?clamp(hitT*1.58):t)
   ctx.restore()
   const airborne=action==='slash'?t: t*.55/hitTime
   if(!resolved)project(ctx,action,airborne,attackerX,defenderX,foot,k,magic)
   else{
    impact(ctx,victimX,foot-86*k,k,hitT,damage,crit)
    bar(targetBar,b,{...target,hp:defender.hp-Math.round(damage*ease(hitT*3.6))})
   }
   if(hitT>.35&&xp&&gainsPanel.hidden){
    bar(sourceBar,b,actor)
    gainsPanel.hidden=false
    gainsPanel.textContent=roleName(actor)+'　经验 +'+xp+'　'+gains(before,actor)
   }
   ctx.restore()
   if(t<1)frame=requestAnimationFrame(paint)
   else finish()
  }
  paint(startTime)
 })
}

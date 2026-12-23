import * as T from 'three'
import {landscape} from './terrain'
import {Battle,dist,type Cell,type Unit} from './battle'
import {RISE,type Tile,type Stage} from './stages'
import {sprite} from './sprites'

export type Mode='move'|'magic'|'attack'
type Point={x:number,y:number}
export function view(canvas:HTMLCanvasElement,world:HTMLCanvasElement,game:()=>Battle){
 const pen=canvas.getContext('2d')!
 const camera=new T.OrthographicCamera()
 const scene=new T.Scene()
 const origin=new T.Vector3(4,.5,0)
 const renderer=new T.WebGLRenderer({canvas:world,antialias:true,alpha:false})
 renderer.shadowMap.enabled=true
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.needsUpdate=true
 renderer.shadowMap.type=T.PCFShadowMap
 scene.background=new T.Color(0x87c4c0)
 const sun=new T.DirectionalLight(0xffe1b6,2.35)
 sun.position.set(-4,8,4);sun.target.position.copy(origin)
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(1024)
 Object.assign(sun.shadow.camera,{left:-9,right:9,top:8,bottom:-8,near:.1,far:30})
 sun.shadow.normalBias=.02;sun.shadow.bias=-.0004
 const sky=new T.HemisphereLight(0xfff8ef,0xc3beff,1.82)
 const terrain=new T.Group()
 const gateLight=new T.PointLight(0xff9732,0,7)
 scene.add(sun,sun.target,sky,terrain,gateLight)
 let loaded:Stage|undefined,tick:(t:number)=>void
 function loadField(){
  const b=game(),stage=b.stage
  if(stage===loaded)return
  // Every map owns its terrain, material batches and canvas textures.
  const resources=new Set<{dispose():void}>()
  terrain.traverse(mesh=>{
   if(!(mesh instanceof T.Mesh))return
   resources.add(mesh.geometry)
   resources.add(mesh.material)
   if(mesh.material.map)resources.add(mesh.material.map)
   if(mesh instanceof T.InstancedMesh)resources.add(mesh)
  })
  terrain.clear()
  resources.forEach(res=>res.dispose())
  loaded=stage
  const night=stage.theme==='dusk',snow=stage.theme==='snow'
  sun.color.setHex(night?0xff935f:snow?0xfff6f0:0xffe1b6)
  sky.color.setHex(night?0x9bb9ff:snow?0xc0eaff:0xfff8ef)
  sky.intensity=night?1.64:1.82
  sun.intensity=night?1.55:snow?1.95:2.35
  gateLight.position.set(7.75,b.height(stage.goal)*RISE+1.65,0)
  gateLight.intensity=night?12:0
  tick=landscape(terrain,stage)
  renderer.shadowMap.needsUpdate=true
  dirty=true
 }
 const duel=document.querySelector<HTMLDialogElement>('#duel')!
 let w=0,h=0,scale=1,rotation=0,zoom=false,dirty=true
 const angles=[-0.51,-.22,-.82]
 const loc=new T.Vector3()
 function point(p:Cell,y=game().height(p)*RISE):Point{
  loc.set(p.x,y,p.z).project(camera)
  return {x:(loc.x+1)*w/2,y:(1-loc.y)*h/2}
 }
 function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight
  const dpr=Math.min(window.devicePixelRatio||1,2)
  canvas.width=w*dpr;canvas.height=h*dpr
  pen.setTransform(dpr,0,0,dpr,0,0)
  const stacked=w<576||(w<=650&&h>500)
  const top=stacked?124:h<=500?48:w<=1100||h<=640?68:82
  const bottom=stacked?248:h<=500?85:w<=1100||h<=640?124:140
  const stage=Math.max(h*.46,h-top-bottom)
  const angle=angles[rotation]
  camera.position.set(4+Math.sin(angle)*14,15,Math.cos(angle)*14)
  camera.lookAt(origin)
  camera.updateMatrixWorld()
  const points=game().stage.cells.map(c=>new T.Vector3(c.x,c.h*RISE,c.z).applyMatrix4(camera.matrixWorldInverse))
  const high=Math.max(...points.map(p=>p.y))+1.26
  const low=Math.min(...points.map(p=>p.y))-.55
  const half=Math.max(...points.map(p=>Math.abs(p.x)))+.8
  scale=Math.min(w/(2*half+.4),stage/(high-low))*(zoom?1.18:1)
  const center=(h+top-bottom)/2+scale*(low+high)/2
  Object.assign(camera,{left:-w/(2*scale),right:w/(2*scale),top:center/scale,bottom:(center-h)/scale,near:.1,far:80})
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  renderer.setPixelRatio(Math.min(.85,1100/w))
  renderer.setSize(w,h,false)
  dirty=true
 }
 window.addEventListener('resize',resize);loadField();resize()
 const cast=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0)
 const V=new T.Vector3()
 function pick(x:number,y:number){
  const b=game()
  cast.setFromCamera(new T.Vector2(x*2/w-1,1-y*2/h),camera)
  const cells=b.stage.cells
  // Intersect the actual tops, highest first. A fixed ground plane selects the row behind a slope.
  let floor:Tile|undefined
  for(let i=3;i>=0&&!floor;i--){
   ground.constant=-i*RISE
   cast.ray.intersectPlane(ground,V)
   floor=cells.find(c=>c.h===i&&c.x===Math.round(V.x)&&c.z===Math.round(V.z))
  }
  // Allow movement behind an enemy by selecting the illuminated tile.
  if(state.mode==='move'&&floor&&state.paths.has(floor))return floor
  if(!floor||!b.enemies.some(e=>dist(e,floor)===0)){
   const target=byDepth(b.enemies).reverse().find(f=>{
    const foot=point(f)
    const size=scale*(f.role==='captain'?1.26:1.02)
    return Math.abs(foot.x-x)<.29*size&&y>foot.y-size&&y<foot.y
   })
   if(target)return cells.find(c=>!dist(c,target))
  }
  return floor
 }
 const byDepth=(u:Unit[])=>u.sort((a,b)=>point(a).y-point(b).y)
 const units={mage:[sprite('mage'),sprite('mage',true)],knight:[sprite('knight'),sprite('knight',true)],
  guard:sprite('enemy'),archer:sprite('archer'),captain:sprite('captain')}
 function tile(c:Cell,fill:string,stroke:string,line=1,inset=.485){
  pen.beginPath()
  for(const [i,j] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   const p=point({x:c.x+i*inset,z:c.z+j*inset},game().height(c)*RISE)
   pen.lineTo(p.x,p.y)
  }
  pen.closePath()
  pen.fillStyle=fill;pen.fill()
  pen.lineWidth=line;pen.strokeStyle=stroke;pen.stroke()
 }
 function pathLine(start:Cell,path:Cell[]){
  const p=point(start)
  pen.beginPath();pen.moveTo(p.x,p.y)
  for(const c of path){const q=point(c);pen.lineTo(q.x,q.y)}
  pen.lineWidth=scale*.054;pen.strokeStyle='#fffbda';pen.stroke()
 }
 const state={mode:'move' as Mode,lock:false,hover:undefined as Cell|undefined,
  paths:new Map<Cell,Cell[]>(),actor:null as Unit|null,position:null as Cell|null,
  hop:0,altitude:0,guard:false,danger:false,levels:false,suggest:undefined as Cell|undefined}
 function badge(p:Point,text:string,color:string,bg='#10223ae8'){
  const size=Math.round(Math.max(11,Math.min(16,scale*.196)))
  pen.font='bold '+size+'px "Microsoft YaHei",sans-serif'
  const half=pen.measureText(text).width/2+4
  pen.fillStyle=bg
  pen.fillRect(p.x-half,p.y-size*.7,2*half,size*1.4)
  pen.fillStyle=color
  pen.textAlign='center';pen.textBaseline='middle'
  pen.fillText(text,p.x,p.y+1)
  pen.textBaseline='alphabetic'
 }
 function grid(b:Battle,t:number){
  const moving=state.mode==='move'
  const {cells,flags,goal,objective}=b.stage
  const foes=b.enemies
  for(const c of cells){
   if(state.lock||c.kind==='rock')continue
   const inReach=!moving&&!b.preview(b.hero,c,state.mode==='magic').reason
   const enemy=foes.find(f=>dist(f,c)===0)
   const hot=c===state.hover
   if(state.paths.has(c)&&moving)tile(c,'#168ac76e','#bfefffc7',1.3)
   else if(enemy&&inReach)tile(c,'#d82238a3','#fff3a5',2)
   else if(inReach)tile(c,state.mode==='magic'?'#7648ee62':'#ef833865','#ffedc485')
   else if(enemy)tile(c,'#ee293461','#ff896e',1.2)
   if(state.danger&&!enemy&&foes.some(f=>!b.preview(f,c).reason)){
    tile(c,'#bc14234d','#f96157',1.7,.43)
    const m=point(c)
    pen.save();pen.clip()
    pen.lineWidth=2;pen.strokeStyle='#ff8e75a1'
    pen.beginPath()
    for(let x=-scale;x<=scale;x+=scale*.15){
     pen.moveTo(m.x+x,m.y+scale*.55)
     pen.lineTo(m.x+x+scale*.53,m.y-scale*.55)
    }
    pen.stroke();pen.restore()
   }
   if(state.suggest&&!dist(c,state.suggest)){
    tile(c,'#fbe06845','#ffee8a',3,.43)
    tile(c,'transparent','#fff9de',1.6,.32+.065*Math.sin(t*5))
   }
   if(hot)tile(c,'#fff1a564','#fffee8',2.6)
   if(state.levels){
    const pos=point(c)
    badge(pos,String(c.h),c.h?'#ffdf94':'#e3edf5')
   }
  }
  if(!state.lock&&state.hover&&moving&&state.paths.has(state.hover))pathLine(b.hero,state.paths.get(state.hover)!)
  for(const [i,c] of flags.entries()){
   const active=b.captured.has(i)
   tile(c,active?'#009f92aa':'#7027c1aa',active?'#82fff3':'#ead0ff',2)
   const p=point(c)
   pen.save();pen.translate(p.x,p.y)
   pen.scale(1,.72);pen.rotate(t*.6)
   pen.lineWidth=1.5;pen.strokeStyle=active?'#c1fff6':'#ffdaf9'
   pen.strokeRect(-scale*.255,-scale*.255,scale*.51,scale*.51)
   pen.rotate(Math.PI/4);pen.strokeRect(-scale*.255,-scale*.255,scale*.51,scale*.51)
   pen.restore()
   badge(p,active?'✓':i?'Ⅱ':'Ⅰ',active?'#76ffe4':'#fff3c6',active?'#116c5c':'#48237e')
  }
  if(objective==='boss'||objective==='clear')return
  if(objective==='flags'&&b.captured.size!==flags.length){
   tile(goal,'#383445aa','#f9de9f',2)
   badge(point(goal),b.captured.size+'/2','#ffdb88')
   return
  }
  tile(goal,'#ffd54578','#ffffbb',1.8)
  const p=point(goal)
  pen.save()
  pen.translate(p.x+scale*.19,p.y-scale*(.025+.035*Math.sin(t*3)))
  pen.rotate(Math.PI/4);pen.fillStyle='#faba37';pen.strokeStyle='#633014';pen.lineWidth=2
  const s=scale*.23
  pen.fillRect(-s/2,-s/2,s,s);pen.strokeRect(-s/2,-s/2,s,s)
  pen.strokeStyle='#fff8b4';pen.lineWidth=1.5;pen.strokeRect(-s/3,-s/3,s*.666,s*.666)
  pen.restore()
 }
 function unit(b:Battle,u:Unit,t:number){
  const hero=u===b.hero,lead=u.role==='captain'
  const img=u.role==='hero'?units[b.knight?'knight':'mage'][Number(b.sword)]:units[u.role]
  const anim=state.actor===u
  const s=scale*(lead?1.26:hero?1.22:1.02)
  const foot=anim&&state.position?point(state.position,state.altitude):point(u)
  const color=hero?'#5af3ff':lead?'#ffba50':'#ff624d'
  pen.save();pen.translate(foot.x,foot.y)
  pen.fillStyle='#160e2587'
  pen.strokeStyle=state.guard&&hero?'#ffe284':color
  pen.lineWidth=2;pen.beginPath();pen.ellipse(0,0,.4*scale,.195*scale,0,0,Math.PI*2);pen.fill();pen.stroke()
  const width=Math.max(26,scale*.7)
  const y=-s-9
  pen.fillStyle='#101630'
  pen.fillRect(-width/2-2,y-2,width+4,8)
  pen.fillStyle=color;pen.fillRect(-width/2,y,width*(u.hp/u.max),4)
  if(hero&&!state.lock){
   const cy=y-7+Math.sin(t*4)*3
   pen.beginPath();pen.moveTo(-8,cy-9);pen.lineTo(8,cy-9);pen.lineTo(0,cy);pen.closePath()
   pen.strokeStyle='#4d3224';pen.stroke();pen.fillStyle='#ffdf76';pen.fill()
  }
  if(lead){
   pen.fillStyle='#ffdc72';pen.strokeStyle='#401515';pen.font='bold 19px serif'
   pen.textAlign='center';pen.strokeText('♛',0,y-5);pen.fillText('♛',0,y-5)
  }
  if(!hero&&!state.lock&&state.mode!=='move'){
   const plan=b.preview(b.hero,u,state.mode==='magic')
   if(!plan.reason)badge({x:0,y:y-13},plan.chance+'%',plan.chance===100?'#c3ffe4':'#ffebaa','#462239')
  }
  if(anim)pen.translate(0,-state.hop*scale)
  if(hero?b.enemies.length&&b.enemies.every(f=>f.x<u.x):u.x<b.hero.x)pen.scale(-1,1)
  pen.imageSmoothingEnabled=false
  pen.shadowColor='#1b1126a0';pen.shadowBlur=3;pen.shadowOffsetY=2
  const height=s*(1+.013*Math.sin(t*3.5+u.x))
  pen.drawImage(img,-s/2,-height,s,height)
  pen.restore()
 }
 let prev=-1
 function draw(ms:number){
  if(duel.open){requestAnimationFrame(draw);return}
  const t=ms/1000,b=game()
  if(dirty||t-prev>=1/24){
   tick(t);renderer.render(scene,camera);prev=t;dirty=false
  }
  pen.clearRect(0,0,w,h)
  grid(b,t)
  const all=[b.hero,...b.enemies]
  for(const u of byDepth(all))unit(b,u,t)
  requestAnimationFrame(draw)
 }
 requestAnimationFrame(draw)
 function tween(ms:number,fn:(p:number)=>void){
  return new Promise<void>(resolve=>{
   const start=performance.now()
   const step=(t:number)=>{
    const p=Math.max(0,Math.min(1,(t-start)/ms))
    fn(p)
    if(p<1)requestAnimationFrame(step)
    else resolve()
   }
   requestAnimationFrame(step)
  })
 }
 async function walk(actor:Unit,start:Cell,path:Cell[]){
  state.actor=actor
  for(const c of path){
   await tween(160,p=>{
    state.position={x:start.x+(c.x-start.x)*p,z:start.z+(c.z-start.z)*p}
    state.altitude=(game().height(start)*(1-p)+game().height(c)*p)*RISE
    state.hop=.13*Math.sin(Math.PI*p)
   })
   start=c
  }
  state.actor=null;state.position=null
 }
 return {state,pick,walk,point,
  rotate(){rotation=(rotation+1)%angles.length;resize()},
  zoom(){zoom=!zoom;resize()},
  unzoom(){zoom=false;loadField();resize()}}
}

import * as T from 'three'
import {RISE,type Stage} from './stages'

const seasons={
 meadow:{grass:0x9db44d,turf:0xb2c768,roof:0x305782,flag:0xb51e35,river:'#246c91',cliff:0x6a6164},
 autumn:{grass:0xd59149,turf:0xddad51,roof:0x345a67,flag:0x165567,river:'#106b76',cliff:0x704d50},
 snow:{grass:0xcce5ff,turf:0xc1ebdd,roof:0x516a94,flag:0xb61e3f,river:'#0b5d9c',cliff:0x554f72},
 dusk:{grass:0x456377,turf:0x659a86,roof:0x442454,flag:0xb31452,river:'#261254',cliff:0x403457}
}

export function landscape(group:T.Group,stage:Stage){
 const {cells,radius,theme}=stage
 const snow=theme==='snow',autumn=theme==='autumn',dusk=theme==='dusk'
 const palette=seasons[theme]
 const cellAt=(x:number,z:number)=>cells.find(c=>c.x===x&&c.z===z)
 const gate=(cellAt(8,0)?.h??0)*RISE
 let seed=241+773*stage.id
 const r=()=> (seed=seed*16807%2147483647)/2147483647
 const pick=(list:number[])=>list[Math.floor(r()*list.length)]
 const cube=new T.BoxGeometry(),rock=new T.DodecahedronGeometry()
 const stone=dusk?[0x787088,0x766695,0x9087af,0x695b79]:snow?[0x8098c0,0x8fa2cd,0xb6b3cf,0x8e9fb5]:[0xb2aca2,0xc0b5a0,0xafa699,0x938e8f,0xcac1ae]
 const grass=snow?[0xdaf4ff,0xffffff,0xb6d6fa]:autumn?[0xb95819,0xe2ae35,0x956329]:dusk?[0x304364,0x63807b,0x3d5c63]:[0x617732,0x8fa640,0x64833b,0xbed55d]
 // 相同材质共用网格，砖块和草丛只存放各自的位置与颜色。
 const batches:(()=>void)[]=[]
 const transform=new T.Matrix4(),tint=new T.Color()
 function pieces(geometry:T.BufferGeometry,material:T.Material,cast=true){
  const matrices:number[]=[],colors:number[]=[]
  batches.push(()=>{
   const mesh=new T.InstancedMesh(geometry,material,colors.length/3)
   mesh.instanceMatrix.array.set(matrices)
   mesh.instanceColor=new T.InstancedBufferAttribute(Float32Array.from(colors),3)
   mesh.castShadow=cast
   mesh.receiveShadow=true
   group.add(mesh)
  })
  return (x:number,y:number,z:number,w:number,h:number,d:number,color:number,angle=0)=>{
   const c=Math.cos(angle),s=Math.sin(angle)
   transform.set(c*w,0,s*d,x,0,h,0,y,-s*w,0,c*d,z,0,0,0,1)
   matrices.push(...transform.elements)
   tint.setHex(color).toArray(colors,colors.length)
  }
 }
 const solid=new T.MeshLambertMaterial()
 const box=pieces(cube,solid),boulder=pieces(rock,solid)
 const detail=pieces(cube,solid,false)
 // 小纹理采用近邻采样，与像素角色的边缘保持一致。
 function texture(size:number,paint:(ctx:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  paint(canvas.getContext('2d')!)
  const map=new T.CanvasTexture(canvas)
  map.magFilter=T.NearestFilter
  map.minFilter=T.NearestMipmapLinearFilter
  map.colorSpace=T.SRGBColorSpace
  return map
 }
 const paving=texture(40,ctx=>{
  ctx.fillStyle='#fffffa'
  ctx.fillRect(0,0,40,40)
  ctx.fillStyle='#59385d54'
  ctx.fillRect(0,39,40,1)
  ctx.fillRect(39,0,1,40)
  for(let i=0;i<140;i++){
   ctx.fillStyle=r()>.5?'#97584416':'#6b5f811b'
   ctx.fillRect(Math.floor(r()*40),Math.floor(r()*40),1+Math.floor(5*r()),1)
  }
  ctx.fillStyle='#6d5a7555'
  for(let i=0;i<7;i++)ctx.fillRect(Math.floor(r()*40),Math.floor(r()*40),1,1)
  for(let i=0;i<4;i++){
   ctx.translate(40,0)
   ctx.rotate(Math.PI/2)
   ctx.fillRect(0,0,2,2)
   ctx.fillRect(2,0,2,1)
   ctx.fillRect(0,2,1,2)
  }
 })
 const lawn=texture(32,ctx=>{
  ctx.fillStyle=snow?'#ffffff':'#eaefcd'
  ctx.fillRect(0,0,32,32)
  for(let i=0;i<195;i++){
   ctx.fillStyle=r()<.53?(snow?'#5d7c9754':'#38774365'):'#fffeb775'
   ctx.fillRect(Math.floor(r()*32),Math.floor(r()*32),1+Math.floor(3*r()),1+Math.floor(2*r()))
  }
 })
 const flagstone=pieces(cube,new T.MeshLambertMaterial({map:paving})),sod=pieces(cube,new T.MeshLambertMaterial({map:lawn}))
 function brick(x:number,y:number,z:number,w:number,d:number){
  box(x,y,z,w,.245,d,pick(stone))
 }
 function garden(x:number,z:number,y:number,edge=false){
  for(let k=0;k<(edge?6:13);k++){
   const a=x+r()*.88-.44,b=z+(edge?(z>0?1:-1)*(.32+r()*.12):r()*.92-.46)
   const h=.05+r()*.085
   detail(a,y+h/2,b,.058,h,.055,pick(grass))
   if(r()<.22&&!snow)detail(a,y+h,b,.049,.042,.047,pick([0xffcf30,0xfffbeb,0xff7d58]))
  }
 }
 function pine(x:number,z:number,y:number,h:number){
  box(x,y+h*.19,z,.1*h,h*.47,.1*h,0x5a3128)
  for(let i=0;i<4;i++){
   const breadth=h*(.58-.107*i)
   box(x,y+h*(.33+.177*i),z,breadth,h*.19,breadth,[0x153f42,0x196350,0x28956b,0x8abd65][i],.18)
   if(snow)detail(x,y+h*(.398+.177*i),z,breadth*1.04,h*.09,breadth*1.04,0xe9fbff,.18)
  }
 }
 function tree(x:number,z:number,y:number,h:number){
  // 近景树顶低于视线，保留临近可走格的完整站位。
  if(z>radius||x<-.5)h=Math.min(h,Math.hypot(Math.max(0,z-radius-.55),Math.min(0,x+.65))*.42)
  if(h<.42)return
  if(snow||dusk){pine(x,z,y,h*1.15);return}
  box(x,y+.31*h,z,.095*h,h*.69,.096*h,0x644138)
  const palette=r()<(autumn?.8:.32)?[0x903627,0xc64419,0xe67318,0xfda72e,0xffdd4c]:[0x124f42,0x267343,0x629434,0x9fbd46,0xd4dc5f]
  for(let i=0;i<11;i++){
   const a=i*2.399,s=.37*(1-i/11),u=x+Math.cos(a)*s*h,v=z+Math.sin(a)*s*h
   const b=y+h*(.94-s+r()*.12)
   boulder(u,b,v,.21*h,.24*h,.235*h,palette[i<4?1:2],a)
   for(let j=0;j<6;j++){
    const bright=r()
    box(u+(r()-.5)*h*.34,b+h*(bright-.3)*.31,v+(r()-.5)*h*.31,.136*h,.13*h,.14*h,palette[Math.floor(bright*4)+(i>=7?1:0)],a)
   }
  }
 }
 const waterY=stage.bridge?-1.07:-.39
 const shore=radius-1
 const waterAtEdge=(x:number,z:number)=>x>=0&&x<=8&&Math.abs(z)>shore&&
  (!cellAt(x,Math.sign(z)*shore)||stage.bridge&&x>=3&&x<=5)
 // 棋盘外沿着两岸补全草坡，河口跟随阵地缺口延展。
 for(let x=-10;x<=18;x++)for(let z=-14;z<=14;z++){
  if(x>=0&&x<=8&&Math.abs(z)<=shore||waterAtEdge(x,z)||cellAt(x,z))continue
  const bank=waterAtEdge(x-1,z)||waterAtEdge(x+1,z)
  const rampart=x>=9&&Math.abs(z)<=3
  const rim=cellAt(Math.max(0,Math.min(8,x)),Math.max(-shore,Math.min(shore,z)))
  let y=-.19+r()*.075
  if(z<-radius||x>8)y+=(rim?.h??0)*RISE*.64
  if(rampart)y=gate-.12
  if(bank)y-=r()*.2
  box(x,y-1.18,z,1,2.14,1,palette.cliff)
  sod(x,y-.13,z,1,.26,1,palette.grass)
  if(Math.abs(z)<radius+4&&x>=-2&&x<=11)garden(x,z,y)
  if(Math.abs(z)<10&&Math.abs(x-4)<11&&(z<-radius-2||z>radius+2||x<-2||x>10)&&r()<.15&&!bank)tree(x,z,y,1.4+r()*1.35)
  if(bank&&Math.abs(z)<10){
   const sign=waterAtEdge(x-1,z)?-1:1
   for(let k=0;k<4;k++)boulder(x+sign*.46,y-.56-r()*.96,z+r()-.5,.24+r()*.37,.63+r()*.34,.48,palette.cliff,r()*3)
   boulder(x+.7*sign,waterY,z,.31,.22,.45,pick(stone),r()*3)
  }
 }
 const lantern=pieces(cube,new T.MeshBasicMaterial(),false)
 function lamp(x:number,z:number,top:number){
   box(x,top-.26,z,.26,.52,.26,0x988682)
   box(x,top,z,.31,.095,.31,0xd4bd9f)
   box(x,top+.105,z,.22,.125,.22,0x523e38)
   lantern(x,top+.25,z,.17,.18,.17,0xffbc49)
   for(const i of [-.086,.086])for(const j of [-.086,.086])box(x+i,top+.25,z+j,.021,.2,.021,0x743c29)
   box(x,top+.36,z,.26,.057,.26,0x5c3b39)
   box(x,top+.412,z,.13,.052,.13,0xaf7446)
 }
 const fordMap=texture(48,ctx=>{
  ctx.fillStyle='#4ac9cc';ctx.fillRect(0,0,48,48)
  for(let i=0;i<96;i++){
   ctx.fillStyle=r()<.45?'#d1fffb99':'#238aa698'
   ctx.fillRect(Math.floor(r()*48),Math.floor(r()*48),2+Math.floor(r()*7),1)
  }
 })
 fordMap.wrapS=fordMap.wrapT=T.RepeatWrapping
 const shallows=pieces(cube,new T.MeshLambertMaterial({map:fordMap}),false)
 function span(x:number,z:number,y:number){
  box(x,y-.3,z,.998,.34,1,pick(stone))
  for(const s of [-1,1]){
   if(cellAt(x,z+s))continue
   const rail=z+s*.535
   for(const dx of [-.25,.25]){
    brick(x+dx,y-.22,rail,.496,.175)
    box(x+dx,y-.03,rail,.496,.21,.166,0xab8c75)
    box(x+dx,y+.092,rail,.48,.06,.197,0xe7cc9b)
    for(let j=0;j<8;j++){
     const dy=.47+j*.25
     if(Math.hypot(x+dx-4,1.74-dy)>1.34)brick(x+dx,y-dy,rail,.492,.23)
    }
   }
   if(s<0&&x!==4)lamp(x,rail,y+.17)
  }
 }
 const floor=[0xb59d8b,0xd0b697,0xe5ce9c,0xffe5b9]
 for(const {x,z,h,kind} of cells){
  const y=h*RISE
  const timber=kind==='path'&&Math.abs(z)===radius&&waterAtEdge(x,z)
  if(timber){
   for(const side of [-1,1]){
    const edge=z+side*.408
    box(x,y-.18,edge,1,.13,.108,0x5e3629)
    if(cellAt(x,z+side))continue
    for(const d of [-.42,.42]){
     box(x+d,y+waterY*.5,edge,.092,.6-waterY,.092,0x70442c)
     box(x+d,y+.24,edge,.112,.048,.112,0xdcb279)
    }
    for(let i=-2;i<=2;i++)box(x+i*.167,y+.14+i*i*.014,edge,.17,.049,.04,0xb58043)
   }
  }
  else if(stage.bridge&&kind==='path'&&x>=3&&x<=5)span(x,z,y)
  else{
   box(x,y*.5-1.13,z,.976,y+2.02,.976,palette.cliff)
   for(const side of [-1,1]){
    if(Math.abs(z+side)<=radius&&!cellAt(x,z+side)){
     for(const dx of [-.26,.26]){
      const edge=z+side*.44
      boulder(x+dx,waterY-.01,edge,.313,.11+r()*.18,.22,palette.cliff)
      detail(x+dx,waterY+.017,edge+side*.219,.15+r()*.19,.028,.029,0x85e8e0)
      if(kind==='ford')boulder(x+dx,waterY*.61,edge,.27,-waterY*.37,.14,pick(stone),.25)
     }
    }
   }
   for(let i=0;i<h;i++){
    const base=i*RISE
    for(const dx of [-.25,.25])for(const dz of [-.25,.25]){
     flagstone(x+dx,base+RISE*.33,z+dz,.488,RISE*.74,.488,pick(stone))
    }
    box(x,base-.054,z,.988,.076,.988,palette.cliff)
   }
  }
  box(x,y-.093,z,1,.144,1,0x5a4e56)
  const rot=Math.floor(r()*4)*Math.PI/2
  if(kind==='ford'){
   shallows(x,y-.045,z,.96,.09,.96,0xffffff)
   for(const [dx,dz] of [[-.27,-.28],[.22,.24],[.3,-.1],[-.16,.21]])detail(x+dx,y+.008,z+dz,.16,.031,.104,0xc6be99,r()*.6)
  }else if(kind==='wood'||kind==='grass'){
   sod(x,y-.043,z,.958,.086,.958,kind==='wood'?0x729453:palette.turf,rot)
   if(kind==='wood'){
    pine(x+.31,z-.29,y,.409)
    pine(x+.03,z-.37,y,.32)
    pine(x+.36,z+.06,y,.29)
   }else garden(x,z,y,true)
  }else if(timber){
   for(let i=-2;i<=2;i++){
    flagstone(x+i*.193,y-.047,z,.183,.094,.956,pick([0xb17b49,0xdc995a,0xc98953]))
    for(const side of [-1,1])detail(x+i*.193,y+.002,z+side*.341,.036,.008,.036,0x644135)
   }
  }else{
   const color=snow?[0x91a5bc,0xb6bbd2,0xcaced9,0xe4e7f0][h]:
    dusk?[0x72647f,0x96809e,0xb79cae,0xdcc1b6][h]:floor[h]
   flagstone(x,y-.046,z,.96,.092,.96,color,rot)
   if(kind==='rock'){
    boulder(x+.08,y+.22,z-.08,.412,.39,.378,palette.cliff,rot)
    boulder(x-.19,y+.084,z+.22,.242,.19,.219,pick(stone),.2)
    boulder(x+.27,y+.097,z+.176,.211,.17,.159,pick(stone),.9)
    if(snow)boulder(x+.077,y+.51,z-.08,.295,.166,.28,0xeaf5ff)
   }
  }
 }
 function tower(x:number,z:number,h:number){
  for(let i=0;i<h*4;i++)for(let j=0;j<4;j++)brick(x+(j%2-.5)*.69,i*.25,z+(Math.floor(j/2)-.5)*.69,.685,.685)
  for(const y of [.18,h-.45,h])box(x,y,z,1.54,.14,1.54,0xd5bda1)
  for(const s of [-1,1]){
   const window=dusk?lantern:box
   window(x-.694,h-.88,z+s*.31,.02,.58,.125,dusk?0xffb730:0x302532)
   window(x+s*.31,h-.88,z+.694,.125,.58,.02,dusk?0xffb730:0x302532)
   box(x-.709,h-.95,z+s*.31,.025,.06,.23,0x382132)
   box(x+s*.31,h-.95,z+.709,.23,.06,.025,0x382132)
  }
  for(let i=0;i<7;i++){
   const w=1.73-i*.22
   box(x,h+.12+i*.165,z,w,.21,w,snow&&i>0?0xdcedff:palette.roof)
   box(x,h+.05+i*.165,z,w+.02,.06,w+.02,0x243e60)
  }
  box(x,h+1.43,z,.045,.66,.045,0x523331)
  box(x-.32,h+1.54,z,.65,.29,.033,palette.flag)
  box(x-.25,h+1.54,z,.09,.29,.05,0xffd06a)
  const front=x-.777
  box(front,h-.46,z,.04,.07,.59,0x735329)
  for(let i=-3;i<=3;i++){
   const length=1.14-.074*Math.abs(i)
   box(front,h-.47-length/2,z+i*.066,.027,length,.066,Math.abs(i)===3?0xf2ba58:palette.flag)
  }
  box(front-.016,h-.99,z,.015,.37,.051,0xffd579)
  box(front-.016,h-.98,z,.015,.067,.24,0xffd579)
  box(front-.016,h-.98,z,.015,.14,.13,0xffd579)
 }
 for(const s of [-1,1])tower(9.45,s*1.97,gate+2.3)
 box(9.35,gate+.9,0,.6,2,2.75,0x443035)
 for(let i=-5;i<=5;i++)box(9.02,gate+.9,i*.23,.15,1.83,.198,dusk?0x683845:0x89513a)
 for(const y of [gate+.36,gate+1.47]){
  box(8.93,y,0,.12,.14,2.65,0x352f38)
  for(let i=-4;i<=4;i++)detail(8.86,y,i*.23,.04,.05,.05,0xe3ab54)
 }
 for(const z of [-.18,.18]){
  box(8.91,gate+.9,z,.12,.19,.135,0x452e24)
  box(8.83,gate+.85,z,.05,.11,.06,0xfbb650)
 }
 for(let j=0;j<6;j++)brick(9.28,gate+1.99,j*.49-1.23,.97,.48)
 for(const z of [-1.18,1.18]){
  for(let i=0;i<8;i++)brick(8.94,gate+.11+i*.25,z,.39,.38)
  lamp(8.71,z,gate+.98)
 }
 const torch=new T.PointLight(0xff973c,0,3.45,1.8)
 torch.position.set(8.08,gate+1.26,0)
 group.add(torch)
 for(let i=-1;i<=1;i++)box(9.26,gate+2.29,i*.91,.87,.4,.56,0xa59487)
 for(let i=0;i<12;i++){
  const z=-radius-1.1-i*.52
  for(let j=0;j<5;j++)brick(.55,j*.25,z,.6,.51)
  if(i%2===0)brick(.55,1.25,z,.62,.53)
 }
 tower(.55,-radius-2.88,1.8)
 for(const x of [8.67,.22])for(let j=0;j<13;j++){
  const near=x===8.67
  const z=(near?2.54:-radius-1.15)-r()*.21
  for(let i=0;i<r()*11;i++)detail(x+r()*.12,(near?gate+1.84:1.3)-i*.088,z,.105,.113,.15,pick(grass))
 }
 const leaves=new T.InstancedMesh(cube,new T.MeshBasicMaterial(),snow?132:38)
 const leafSize=snow||dusk?new T.Vector3(.032,.032,.032):new T.Vector3(.067,.022,.04)
 for(let i=0;i<leaves.count;i++)leaves.setColorAt(i,new T.Color(snow?0xfcfdff:dusk?0xffac67:pick([0xff912e,0xffdc54,0xf26c17])))
 leaves.frustumCulled=false
 group.add(leaves)
 for(const [x,dz] of [[1.74,-1.6],[6.6,-1.6],[7.84,-2.69],[1.1,3.5],[7.5,3.2],[-2.6,1.3]]){
  const z=Math.sign(dz)*radius+dz
  if(!waterAtEdge(Math.round(x),z))tree(x,z,-.12,1.85)
 }
 // 远景复用草地贴图并按地面坐标重复，竖屏也不会出现拉长的边缘。
 lawn.wrapS=lawn.wrapT=T.RepeatWrapping
 function farField(x:number,z:number,w:number,d:number){
  const floor=new T.PlaneGeometry(w,d)
  const uv=floor.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w,uv.getY(i)*d)
  const tile=new T.Mesh(floor,farGrass)
  tile.rotation.x=-Math.PI/2
  tile.position.set(x,-.18,z)
  group.add(tile)
 }
 const farGrass=new T.MeshLambertMaterial({map:lawn,color:palette.grass})
 for(const side of [-1,1]){
  farField(4+32*side,0,35,94)
  let first=-10
  for(let x=first;x<=19;x++)if(x===19||waterAtEdge(x,side*15)){
   if(x>first)farField((first+x-1)/2,side*30.5,x-first,32)
   first=x+1
  }
 }
 batches.forEach(build=>build())
 batches.length=0
 const stream=texture(128,ctx=>{
  const depth=ctx.createLinearGradient(0,0,128,0)
  depth.addColorStop(0,'#58b7aa')
  depth.addColorStop(.25,'#1f958e')
  depth.addColorStop(.55,palette.river)
  depth.addColorStop(1,'#349eaf')
  ctx.fillStyle=depth
  ctx.fillRect(0,0,128,128)
  for(let i=0;i<1100;i++){
   ctx.fillStyle=r()<.6?'#08304b29':r()<.84?'#63cfff39':'#ccfcf191'
   ctx.fillRect(Math.floor(128*r()),Math.floor(128*r()),Math.floor(4*r())+1,Math.floor(11*r())+1)
  }
 })
 stream.wrapS=stream.wrapT=T.RepeatWrapping
 stream.repeat.set(32,18)
 const water=new T.Mesh(new T.PlaneGeometry(96,96),new T.MeshLambertMaterial({map:stream}))
 water.receiveShadow=true
 water.rotation.x=-Math.PI/2;water.position.set(4,waterY,0);group.add(water)
 return (t:number)=>{
  torch.intensity=(dusk?5.4:1.55)*(1+.056*Math.sin(5*t)+.04*Math.sin(13*t))
  stream.offset.y=t*.142%1
  fordMap.offset.x=t*.08%1
  for(let i=0;i<leaves.count;i++){
   const p=(t*(.195+i%4*.022)+i*.615)%1
   const a=i+t*3
   const x=(i*2.15%13)-2+p*1.55+.27*Math.sin(a*.7)
   const z=snow?(i*2.17%13)-6.5:(i%2?-radius-1.29:radius+1.59)+.49*Math.sin(a)+p*.22
   transform.makeRotationY(a).scale(leafSize).setPosition(x,(dusk?p:1-p)*(snow?5:2.7)-.14,z)
   leaves.setMatrixAt(i,transform)
  }
  leaves.instanceMatrix.needsUpdate=true
 }
}

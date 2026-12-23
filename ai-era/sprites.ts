/// <reference types="vite/client" />
import url from './sprites.png'

const image = new Image()
const size = 176
const cells = {mage: 0, knight: 1, enemy: 2, archer: 2, captain: 2}
type Actor = keyof typeof cells

export async function prepare():Promise<void> {
  image.src = url
  await image.decode()
}

function surface(side:number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const context = canvas.getContext('2d')!
  context.imageSmoothingEnabled = false
  return context
}

type Brush = CanvasRenderingContext2D
const outline = '#251933', brass = '#b6642a', gold = '#ffbb48', glint = '#fff0a5'

// Draw in whole pixels to match the fixed-size atlas.
function band(c:Brush, x:number, y:number, colors:string[]) {
  const start = Math.round(x) - Math.floor(colors.length/2)
  colors.forEach((color, i) => {
    c.fillStyle = color
    c.fillRect(start+i, y, 1, 1)
  })
}

function crown(c:Brush) {
  for (let y=0; y<31; y++) for (let x=-21; x<=21; x++) {
    const top = Math.min(Math.abs(x)*1.8, 5+Math.abs(Math.abs(x)-12)*1.7, 10+(21-Math.abs(x))*1.9)
    if (y<top) continue
    const edge = Math.min(y-top, 30-y, 21-Math.abs(x))
    const facet = (x+22)%12
    c.fillStyle = edge<1.5 ? outline : edge<3 ? glint : y>26 ? gold :
      facet<2 ? glint : facet<7 ? gold : brass
    c.fillRect(89+x,7+y+Math.round(x*.11),1,1)
  }
  for (let y=-10; y<=10; y++) {
    const width = Math.floor((10-Math.abs(y))*.7)
    for (let x=-width; x<=width; x++) {
      c.fillStyle = Math.abs(x)===width ? outline : Math.abs(x)>=width-2 ? glint :
        y<0 ? (x<0 ? '#fff0dd' : '#ff726b') : x<0 ? '#da1e3b' : '#830f38'
      c.fillRect(89+x,26+y,1,1)
    }
  }
}

function archer(c:Brush, armed:boolean) {
  // The shield covers the right arm. Mirror the free arm to restore its silhouette.
  c.clearRect(90,0,83,17)
  c.clearRect(110,17,60,33)
  c.clearRect(0,49,58,45)
  c.clearRect(0,94,45,2)
  c.clearRect(98,58,78,102)
  c.save()
  c.translate(176,0)
  c.scale(-1,1)
  c.drawImage(c.canvas,12,58,66,102,12,58,66,102)
  c.restore()
  // Keep the visor visible below the hood.
  for(let i=-22;i<=33;i++){
    const top=Math.round(11+i*i*.032)
    const bottom=Math.round(30+Math.abs(i+6)*.63)
    for(let y=top;y<=bottom;y++){
      const edge=Math.min(y-top,bottom-y,i+22,33-i)
      c.fillStyle=edge<2 ? outline : y>=bottom-3 ? gold : i>18||y>bottom-7 ?
        '#11423a' : i<-12||y-top<4 ? '#63c477' : i<6 ? '#218554' : '#186044'
      c.fillRect(92+i,y,1,1)
    }
  }

  // Leather quiver with staggered feathered arrows behind the shoulder.
  c.globalCompositeOperation='destination-over'
  for (let y=48; y<120; y++) {
    const x=142-(y-48)*.42
    for(let i=-13;i<=13;i++){
      const edge=Math.min(13-Math.abs(i),y-48,119-y)
      const leather=i<-6?'#ac6341':i<4?'#804431':'#512c2c'
      c.fillStyle=edge<2 ? outline : y<54||y===59||y>111 ? gold : leather
      c.fillRect(Math.round(x)+i,y,1,1)
    }
  }
  for (let i=0;i<3;i++) for (let y=0;y<32;y++) {
    const x=143+i*10-y*(.25+.1*i)
    const plume=y<12
    band(c,x,19+i*4+y,plume ? [outline, '#76908d','#ebfff4',glint,'#fff8eb','#bccbd9',outline] :
      [outline,gold,brass,outline])
  }
  c.globalCompositeOperation='source-over'
  if (armed) bow(c,0)
}

export function bow(c:Brush, draw:number) {
  for(let y=32;y<=158;y++){
    const t=Math.abs(y-95)/63
    const x=47-10*Math.sin(t*Math.PI)+(23+draw*8)*t*t
    const trim=t<.14||t>.86
    band(c,x,y,trim ? [outline,brass,glint,gold,brass,outline] :
      [outline,'#67342d',brass,gold,'#754029','#4a262a',outline])
    band(c,70+draw*(8*t+45*(1-t)),y,['#573d32',glint])
  }
}

function regiment(c:Brush, type:'captain'|'archer', armed:boolean) {
  const frame=c.getImageData(0,0,size,size)
  const p=frame.data
  for(let i=0;i<p.length;i+=4) {
    if (!p[i+3])continue
    const r=p[i],g=p[i+1],b=p[i+2]
    const cloth=r>g*1.7 && r>b*1.08
    if(type==='archer'){
      if(cloth){
        p[i]=g*.7; p[i+1]=r*1.17; p[i+2]=r*.74
      }
    }else if(cloth){
      p[i]=r*1.15; p[i+1]=g*.76; p[i+2]=b*.8
    }else if(g>32){
      p[i]=g*1.86; p[i+1]=g*1.25; p[i+2]=g*.48+Math.max(0,g-155)
    }
  }
  c.putImageData(frame,0,0)
  if(type==='archer')archer(c, armed)
  else crown(c)
}

export function weapon(sword:boolean):HTMLCanvasElement {
  const context = surface(size)
  context.drawImage(image, (sword?4:3)*size,0,size,size, 0,0,size,size)
  return context.canvas
}

export function sprite(type:Actor, sword=false, armed=true):HTMLCanvasElement {
  const context = surface(size)
  function paint(cell:number) {
    context.drawImage(image, cell*size,0,size,size, 0,0,size,size)
  }
  paint(cells[type])
  if (armed && (type === 'mage'||type === 'knight')) paint(sword ? 4 : 3)
  if (type === 'archer'||type === 'captain') regiment(context,type,armed)
  return context.canvas
}

export function portrait(type:Actor):HTMLCanvasElement {
  const context = surface(80)
  const x = cells[type]===2 ? 53 : 48
  if (type==='archer'||type==='captain')context.drawImage(sprite(type), x,0,80,80, 0,0,80,80)
  else context.drawImage(image, cells[type]*size+x,0,80,80, 0,0,80,80)
  return context.canvas
}

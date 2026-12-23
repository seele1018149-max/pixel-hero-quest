import {bow, sprite, weapon} from './sprites'

type Brush = CanvasRenderingContext2D
type Role = Parameters<typeof sprite>[0]
type Action = 'idle' | 'cast' | 'slash' | 'shoot' | 'hurt' | 'dodge'
type Point = [number,number]

function path(points:Point[]) {
  const shape = new Path2D()
  for (const [x,y] of points) shape.lineTo(x,y)
  shape.closePath()
  return shape
}

// One-time separation at the edge of each glove, sleeve or pauldron.
function detach(body:Brush, points:Point[]) {
  const layer = document.createElement('canvas')
  layer.width = layer.height = 176
  const part = layer.getContext('2d')!
  const shape = path(points)
  part.save()
  part.clip(shape)
  part.drawImage(body.canvas,0,0)
  part.restore()
  body.save()
  body.globalCompositeOperation = 'destination-out'
  body.fill(shape)
  body.restore()
  return layer
}

function prepareParts(role:Role, sword:boolean) {
  const body = sprite(role,sword,false).getContext('2d')!
  const hero = role==='mage' || role==='knight'
  const sleeve = role==='mage'
  const archer = role==='archer'
  const cuff:Point[] = sleeve ? [[124,101],[119,101],[107,88]] : [[121,88],[112,88]]
  const arm = hero ? detach(body,[
    [103,76],[112,73],[116,76],[122,76],[135,68],[147,74],
    [146,91],[130,88],...cuff,
    [103,82]
  ]) : detach(body,[
    [0,36],[56,36],[57,80],[67,79],[72,84],[72,92],[65,99],
    [61,103],[63,110],[53,113],[44,111],[0,111]
  ])
  const hand = archer ? detach(body,[
    [101,81],[114,80],[121,93],[132,92],[132,103],[121,106],[114,102],[103,100]
  ]) : null
  const blade = hero ? weapon(sword) : null
  const shield = !hero && !archer ? detach(body,[
    [99,73],[114,68],[127,62],[149,72],[142,111],[127,135],[107,115]
  ]) : null
  const fist = shield ? detach(arm.getContext('2d')!,[
    [17,47],[58,47],[58,89],[57,92],[60,102],[65,113],[46,114],[34,100]
  ]) : null
  if (archer) arm.getContext('2d')!.clearRect(0,0,44,176)

  // Restore the small areas of fabric hidden behind the weapons in the atlas.
  body.globalCompositeOperation='destination-over'
  if (hero) {
    body.fillStyle=sleeve?'#30235a':'#4d152d'
    body.fill(path([[101,68],[114,70],[122,78],[119,92],[126,100],[119,104],[104,94]]))
    body.fillStyle='#1e132f'
    body.fill(path([[110,68],[124,75],[120,93],[128,103],[113,94]]))
  } else {
    body.fillStyle=archer?'#104639':'#5e112b'
    body.fill(path([[67,72],[85,90],[62,118],[55,111]]))
    body.fillStyle=archer?'#14413e':'#5e112b'
    body.fill(path(archer ? [[97,74],[130,93],[130,103],[124,113],[101,105]] :
      [[95,72],[120,69],[136,109],[129,138],[100,117]]))
    if (archer) {
      body.fillStyle='#512c2c'
      body.fill(path([[117,88],[134,90],[128,106],[122,110]]))
    }
  }
  body.globalCompositeOperation='source-over'
  return {body:body.canvas, arm, hand, blade, shield, fist}
}

function turn(c:Brush,x:number,y:number,radians:number) {
  c.translate(x,y)
  c.rotate(radians)
  c.translate(-x,-y)
}

function ease(p:number, start:number, end:number) {
  const t=Math.min(1,Math.max(0,(p-start)/(end-start)))
  return t*t*(3-2*t)
}

// Draw the rear arm at the nock. The projectile is handled by the duel scene.
function drawHand(c:Brush, hand:HTMLCanvasElement, x:number, y:number) {
  c.save()
  c.lineCap = 'round'
  const angle = Math.atan2(y-78,x-109)
  const elbowX = x - 18*Math.cos(angle)
  const elbowY = y - 18*Math.sin(angle)
  c.beginPath()
  c.moveTo(110,77)
  c.lineTo(elbowX,elbowY)
  for(const [width,color] of [[15,'#231830'],[12,'#514754'],[6,'#847986']] as const) {
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke()
  }
  c.translate(x,y)
  c.rotate(angle-Math.atan2(20,14))
  c.drawImage(hand,-123,-98)
  c.restore()
}

export function fighter(role:Role, sword:boolean) {
  const {body,arm,blade,hand,shield,fist}=prepareParts(role,sword)
  const direction = blade ? 1 : -1
  return (ctx:Brush,action:Action,progress:number) => {
    const p=Math.min(1,Math.max(0,progress))
    const arc=(a:number,b:number,d:number,e:number) => ease(p,a,b)-ease(p,d,e)
    const charge = action==='cast' || action==='slash' ? arc(0,.32,.34,.54) : 0
    const slash = action==='slash' ? arc(.33,.59,.66,1) : 0
    const cast = action==='cast' ? arc(.35,.55,.71,1) : 0
    const aim = action==='shoot' ? arc(0,.25,.66,1) : 0
    const tension = action==='shoot' ? arc(.22,.48,.5,.55) : 0
    const hurt = action==='hurt' ? arc(0,.17,.25,1) : 0
    const dodge = action==='dodge' ? arc(0,.4,.62,1) : 0
    const idle = action==='idle' && p<1 ? Math.sin(p*Math.PI*2) : 0
    const lean = direction * (.016*idle-.08*charge+.14*slash+.08*cast-.15*hurt-.19*dodge)
    const swing = direction * (-.5*charge+(shield ? -.79 : .34)*slash-.46*cast-.79*aim+.55*hurt+.27*dodge+.07*idle)
    ctx.save()
    ctx.imageSmoothingEnabled=false
    ctx.translate(-88,-176)
    ctx.drawImage(body,0,88,176,88,0,88,176,88)
    turn(ctx,88,92,lean)
    ctx.drawImage(body,0,0,176,92,0,0,176,92)
    if (shield) {
      ctx.save()
      turn(ctx,107,74,.15*charge-.17*slash+.29*hurt)
      ctx.drawImage(shield,0,0)
      ctx.restore()
    }
    ctx.save()
    const jointX = blade ? 105 : 68
    turn(ctx,jointX,78,swing)
    ctx.drawImage(arm,0,0)
    if(blade){
      const wrist=(sword ? 1.37 : 1.67)*slash+(sword ? .48 : .91)*cast-(sword ? .49 : .22)*charge-.08*idle-.08*hurt
      turn(ctx,134,79,wrist-swing)
      ctx.drawImage(blade,0,0)
    }else if(fist) {
      turn(ctx,52,97,.51*charge-1.08*slash-swing)
      ctx.drawImage(fist,0,0)
    }
    ctx.restore()
    if(hand) {
      const ox=68-18*Math.cos(swing)-17*Math.sin(swing)-50
      const oy=78-18*Math.sin(swing)+17*Math.cos(swing)-95
      ctx.save()
      ctx.translate(ox,oy)
      bow(ctx,tension)
      ctx.restore()
      drawHand(ctx,hand,123+(70+45*tension-123+ox)*aim,98+(oy-3)*aim)
    }
    ctx.restore()
  }
}

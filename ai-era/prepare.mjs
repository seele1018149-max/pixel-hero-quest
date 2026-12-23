import {readFileSync, writeFileSync} from 'node:fs'
import {PNG} from 'pngjs'

const source = PNG.sync.read(readFileSync(new URL('../../output/imagegen/hkai-0bb147f1-5747-4251-88a8-1acd89e36626.png', import.meta.url)))
if (source.width !== 2172 || source.height !== 724) throw new Error('Unexpected sprite layout')
const size = 176
const atlas = new PNG({width: size * 5, height: size})

// The two right hands share an anchor. Sample premultiplied color to avoid dark edge halos.
for (const [cell, left] of [0, 734, 1472].entries()) {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const out = (y * atlas.width + cell * size + x) * 4
    let a = 0, r = 0, g = 0, b = 0
    for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) {
      const i = ((8 + 4 * y + dy) * source.width + left + 4 * x + dx) * 4
      const [red, green, blue, alpha] = source.data.subarray(i, i+4)
      r += red * alpha
      g += green * alpha
      b += blue * alpha
      a += alpha
    }
    if (a > 16 * 120) atlas.data.set([Math.round(r/a), Math.round(g/a), Math.round(b/a), 255], out)
  }
}

// Pixel art in the last two cells uses the same axis through Gemini's hand.
const ink = 0x1c1436, shadow = 0x713c36, bronze = 0xbd6a34, gold = 0xffbe48
const pale = 0xffe897, white = 0xfffbea, ice = 0x87f7fe, violet = 0x4c3d95
const rim = [ink,shadow,bronze,gold,pale,white,gold,bronze,shadow,ink]
function put(cell, x, y, color) {
  atlas.data.writeUInt32BE(color * 256 + 255, ((y * atlas.width) + cell * size + x) * 4)
}
function band(cell, x, y, colors) {
  colors.forEach((color, i) => put(cell, x + i - Math.floor(colors.length/2), y, color))
}
function jewel(cell, x, y, w, h) {
  for (let j=-h; j<=h; j++) for (let i=-w; i<=w; i++) {
    const edge = w - Math.abs(i) - w * Math.abs(j)/h
    if (edge < 0) continue
    const crystal = j < 0 ? (i<0 ? white : ice) : (i<0 ? 0x5798ff : violet)
    put(cell, x+i, y+j, edge<1 ? ink : edge<2 ? bronze : edge<3 ? pale : crystal)
  }
}

// Sapphire staff with a gold filigree around the star.
const staff = 3, sword = 4
for (let y=43; y<153; y++) {
  if (y>=73 && y<=84) continue
  const trim = y<56 || (y>65 && y<69) || (y>87 && y<91) || y>142
  band(staff, 134, y, trim ? rim : [ink,0x543888,0x9d7bd3,0x504280,0x32264c,ink])
}
jewel(staff,134,152,6,10)
for (const side of [-1,1]) {
  for (let y=14; y<=48; y++) {
    const x = Math.round(Math.sqrt(17*17-(y-31)**2))
    band(staff, 134+side*x, y, [ink,bronze,pale,gold,shadow,ink])
  }
  jewel(staff, 134+side*17,31,5,8)
}
jewel(staff,134,31,14,9)
jewel(staff,134,31,9,22)
jewel(staff,134,31,7,9)
for (let i=-5;i<=5;i++) {
  put(staff,134+i,30,white)
  put(staff,134,30+i,white)
}

// An angled silver blade, short wrapped grip and winged crossguard.
for (let y=5; y<99; y++) {
  const x = 134 + Math.round((79-y)*0.32)
  if (y<61) {
    const width = Math.min(7, Math.ceil((y-4)*0.53))
    const steel = [ink,white,0xaff4ff,0xaad8ef,0x8ab6ea,0x76a5df,0x6080c6,
      violet,0xd6e4ff,white,white,0xcfd3ed,0xafadd3,0x7868a1,ink]
    band(sword, x,y,[ink,...steel.slice(8-width,7+width),ink])
  } else if (y<73 || y>84) {
    band(sword, x,y,y<69||y>92 ? rim : [ink,bronze,violet,0x7563a7,0x392556,ink])
  }
}
for (let i=-20;i<=20;i++) {
  const y=62+Math.round(i*.32-i*i*.02)
  const width=Math.min(4,21-Math.abs(i))
  for (let j=-width;j<=width;j++) {
    put(sword,139+i,y+j,Math.abs(j)===width ? ink : [bronze,pale,white,gold,bronze,shadow,shadow][j+3])
  }
}
jewel(sword,139,62,8,11)
jewel(sword,128,98,6,7)
writeFileSync(new URL('sprites.png', import.meta.url), PNG.sync.write(atlas))

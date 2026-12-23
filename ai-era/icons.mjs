import {PNG} from 'pngjs'
import {readFileSync,writeFileSync} from 'node:fs'

// Downsample the four equipment glyphs, keeping their common margins.
const sheet=PNG.sync.read(readFileSync(process.argv[2]))
const side=256
const png=new PNG({width:side,height:side})
for(let y=0;y<side;y++)for(let x=0;x<side;x++){
 const pixel=(y*side+x)*4
 for(let c=0;c<3;c++){
  let sum=0
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
   const row=Math.floor((y+(i+.5)/4)*sheet.height/side)
   const column=Math.floor((x+(j+.5)/4)*sheet.width/side)
   sum+=sheet.data[(row*sheet.width+column)*4+c]
  }
  png.data[pixel+c]=Math.round(sum/16)
 }
 png.data[pixel+3]=255
}
writeFileSync('actions.png',PNG.sync.write(png))

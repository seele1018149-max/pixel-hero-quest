export const RISE=.46
export const lessons=3
export type Cell={x:number,z:number}
export type Tile=Cell & {h:number,kind:'path'|'wood'|'grass'|'rock'|'ford'}
export type Role='guard'|'archer'|'captain'
export type Stage={
 id:number,name:string,theme:'meadow'|'autumn'|'snow'|'dusk',bridge:boolean,radius:3|4,
 objective:'gate'|'clear'|'boss'|'flags',goal:Cell,flags:Cell[],
 start:Cell,foes:(Cell & {role:Role,hp:number})[],cells:Tile[]
}
export const terrainNames={wood:'林地',grass:'草坡',rock:'岩壁',ford:'浅滩',path:'石道'}
export const objectives={gate:'夺取城门或全歼守军',clear:'击败全部守军',flags:'占领两座符文台后夺门',boss:'击败守卫长'}
const at=(x:number,z:number)=>({x,z})
const guard=(x:number,z:number,hp=19)=>({x,z,role:'guard' as const,hp})
const archer=(x:number,z:number,hp=18)=>({x,z,role:'archer' as const,hp})
const captain=(x:number,z:number,hp=32)=>({x,z,role:'captain' as const,hp})

// 每行右端对齐城门列。数字是石路标高，a 至 d 是草坡标高，大写为林地。
// 点代表深水，~ 是浅滩，# 是岩壁。外围空白保留为场外草坡。
function map(name:string,theme:Stage['theme'],objective:Stage['objective'],rows:string[],
 start:Cell,foes:Stage['foes'],flags:Cell[]=[],bridge=false){
 const cells:Tile[]=[]
 const radius=rows.length===7?3:4
 rows.forEach((row,j)=>[...row].forEach((ch,i)=>{
  if(ch==='.'||ch===' ')return
  const x=i+9-row.length
  const h='0123'.indexOf(ch),level='abcd'.indexOf(ch.toLowerCase())
  cells.push({x,z:j-radius,h:Math.max(0,h,level),kind:ch==='#'?'rock':ch==='~'?'ford':
   h>=0?'path':ch===ch.toUpperCase()?'wood':'grass'})
 }))
 return {name,theme,objective,cells,radius,start,goal:at(8,0),foes,flags,bridge} as const
}
export const stages:Stage[]=[
 map('晨光山径','meadow','clear',[
  '   c21~B ',
  'bBbc#..Bb',
  'a011a..10',
  '001000010',
  'a00Aa~a00',
  'Aa...a0aa',
  ' a0~0A   '
 ],at(1,0),[guard(4,0)]),
 map('林间伏箭','autumn','clear',[
  '  c2B12  ',
  'bbC1..22C',
  'a1B1.#1Bb',
  '00A0~1000',
  'aA00.a0a1',
  'aaA0~0Bbb',
  '  b00A   '
 ],at(0,0),[archer(5,0,24),guard(7,1)]),
 map('双印渡口','meadow','flags',[
  '  B1~0A  ',
  'bB1a..A1b',
  'a010..a10',
  '00A0~00B0',
  'aa.0..000',
  'A0~00~0Aa',
  '   a0bB  '
 ],at(0,0),[guard(5,0),guard(7,1)], [at(2,-1),at(6,2)]),
 map('风誓桥','autumn','gate',[
  '   b111b  ',
  'ccCb...bcC',
  'Bb11...1B2',
  '1a10...011',
  '0000000001',
  'AaA1...0A1',
  ' aa0~~~0#b',
  ' #A0...abB',
  '      A0a '
 ],at(0,0),[archer(6,-2),guard(4,0,24),guard(6,2),captain(7,0)],[],true),
 map('霜脊隘口','snow','clear',[
  '   2B223  ',
  ' cC2..3dDC',
  'bb12#22332',
  'BaB1#B1#21',
  '1000000#10',
  'AaA.0..A10',
  ' a0~0~a0B1',
  ' bB1..A1bc',
  '   b~0A   '
 ],at(0,0),[archer(4,-2),guard(4,0),archer(7,2),guard(7,-2,24),captain(8,0,30)]),
 map('星河岔道','meadow','flags',[
  '   b112   ',
  ' cB1..c2Cc',
  'bb1111121b',
  'Ba0B..#100',
  '000#..0A01',
  'Aa00~a0#b1',
  ' aB1..01B1',
  ' #ab..b1cc',
  '   b012c  '
 ],at(0,0),[guard(3,-2),archer(6,-3),archer(5,2),guard(5,0),captain(7,1)], [at(2,-3),at(6,3)]),
 map('暮火王庭','dusk','boss',[
  '  b2C21   ',
  ' bB2#1C23d',
  ' a11B11223',
  'aaA.#0#1C3',
  '000~000123',
  'Aaa.#A#1B2',
  'Ba10~0B1#2',
  ' B1b.0a122',
  '   b1~0A  '
 ],at(0,0),[guard(3,0,22),archer(5,-3),archer(6,3),guard(6,-1),guard(6,1),captain(8,0,46)])
].map((s,id)=>({...s,id}))

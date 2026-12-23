import type {Role} from './stages.ts'

export const keys=['str','mag','end','agi','luck','skill'] as const
type Stat=typeof keys[number]
export type Stats=Record<Stat,number>
export type CombatRole=Role|'hero'
export const labels:Record<Stat,string>={
 str:'力量',mag:'魔力',end:'耐力',agi:'敏捷',luck:'幸运',skill:'技巧'
}
export const effects:Record<Stat,string>={
 str:'剑攻、弓攻各 +1',
 mag:'杖攻、法伤、MP 上限各 +1',
 end:'生命+2，8点起每3点减伤+1',
 agi:'敌方远程命中 −2 个百分点',
 luck:'暴击率 +2 个百分点',
 skill:'远程命中 +2 个百分点'
}
const initial:Record<CombatRole,Stats>={
 hero:   {str:7,mag:8,end:6,agi:7,luck:5,skill:7},
 guard:  {str:7,mag:2,end:6,agi:7,luck:3,skill:7},
 archer: {str:7,mag:3,end:5,agi:7,luck:4,skill:7},
 captain:{str:10,mag:4,end:7,agi:7,luck:5,skill:7}
}
export const growth:Record<CombatRole,Stats>={
 hero:   {str:45,mag:75,end:50,agi:55,luck:45,skill:65},
 guard:  {str:65,mag:15,end:60,agi:35,luck:25,skill:40},
 archer: {str:50,mag:25,end:50,agi:65,luck:35,skill:70},
 captain:{str:70,mag:30,end:65,agi:45,luck:40,skill:55}
}

// 每次用累计升级数计算，避免逐级四舍五入丢失小数部分。
export function progression(role:CombatRole,xp:number){
 const level=1+Math.floor(xp/100)
 const stats={...initial[role]}
 for(const key of keys)stats[key]+=Math.round((level-1)*growth[role][key]/100)
 return {xp,level,stats}
}
export const hpGrowth=(role:CombatRole,stats:Stats)=>(stats.end-initial[role].end)*2
export const toughness=(stats:Stats)=>Math.max(0,Math.floor((stats.end-5)/3))
export const critChance=(stats:Stats)=>Math.min(100,stats.luck*2)

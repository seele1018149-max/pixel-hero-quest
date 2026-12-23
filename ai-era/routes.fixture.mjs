// 每行是一关的打法。每步指定职业、武器、目标编号与可选落点，省略目标时防御。
const cast=(enemy,x,z)=>({enemy,x,z,magic:true})
const staff=(enemy,x,z)=>({enemy,x,z})
const knight=(enemy,x,z)=>({enemy,x,z,knight:true,magic:true})
const slash=(enemy)=>({enemy,knight:true,sword:true})
const march=(x,z)=>({knight:true,x,z})
export const solutions=[
 [cast(0,2,0)],
 [cast(0,2,0),staff(0),cast(1)],
 [march(2,-1),cast(0),cast(1,3,1),march(4,2),march(6,2),march(8,0)],
 [cast(1,2,0),staff(1),cast(2),cast(0),cast(3,4,0),staff(3)],
 [cast(1,1,0),cast(0,1,-1),cast(3,1,-2),{},cast(2,1,0),march(2,-1),march(2,-2),cast(4),staff(4)],
 [cast(0,1,-1),march(2,-3),cast(1,3,-2),cast(3,4,-2),cast(2),slash(4),knight(4),
  march(6,-1),march(5,1),march(6,3),march(8,1),march(8,0)],
 [cast(0,1,-1),cast(1,2,-2),cast(3,3,-2),{...staff(5,4,-2),knight:true},knight(5),knight(5)]
]

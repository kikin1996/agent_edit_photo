const fs=require('fs');const d=process.argv[2],W=+process.argv[3],H=+process.argv[4];
const o=fs.readFileSync(d+'/o.raw'),a=fs.readFileSync(d+'/a.raw'),m=fs.readFileSync(d+'/m.raw');
const avg=(b,x,y,c)=>{let s=0;for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++)s+=b[((y+j)*W+x+i)*3+c];return s/81;};
const S=[];for(let y=10;y<H-10;y+=6)for(let x=10;x<W-10;x+=6){const v=m[y*W+x];if(v>3&&v<40)S.push({x,y,v:[0,1,2].map(c=>avg(o,x,y,c)-avg(a,x,y,c))});}
console.log('samples',S.length);
const out=Buffer.from(a);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){if(m[y*W+x]<2)continue;let ws=0,v=[0,0,0];
 for(const s of S){const d2=(s.x-x)**2+(s.y-y)**2+1,w=1/(d2*d2);ws+=w;v[0]+=w*s.v[0];v[1]+=w*s.v[1];v[2]+=w*s.v[2];}
 for(let c=0;c<3;c++){const i=(y*W+x)*3+c;out[i]=Math.max(0,Math.min(255,Math.round(a[i]+v[c]/ws)));}}
fs.writeFileSync(d+'/a2.raw',out);

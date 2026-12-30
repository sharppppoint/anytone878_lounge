// Convert ARM LCD bus captures to PNG (3x nearest-neighbour, no simulated UI elements).
const fs=require('fs'),z=require('zlib'),path=require('path');
process.chdir(path.join(__dirname, '..', 'out', 'modern'));
const word=x=>{let b=Buffer.alloc(4);b.writeUInt32BE(x>>>0);return b}
function chunk(key,b){
 let v=Buffer.concat([Buffer.from(key),b]), c=0xffffffff;
 for(let a of v){c^=a;for(let i=0;i<8;i++) c=(c>>>1)^((c&1)?0xedb88320:0)}
 return Buffer.concat([word(b.length),v,word(~c)])
}
const scale=3;
for(let k of process.argv.slice(2)){
 const a=fs.readFileSync('logs/'+k+'.rgb565'),h=a.length/320,w=160,sw=w*scale,sh=h*scale;
 if(![97,128].includes(h))throw new Error(k);
 const rows=Buffer.alloc((sw*3+1)*sh);
 for(let j=0;j<sh;j++)for(let i=0;i<sw;i++){
  const v=a.readUInt16LE(((j/scale|0)*160+(i/scale|0))*2),o=j*(sw*3+1)+1+i*3;
  rows[o]=Math.round((v>>11)*255/31);rows[o+1]=Math.round((v>>5&63)*255/63);rows[o+2]=Math.round((v&31)*255/31);
 }
 fs.writeFileSync(k+'.png',Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([word(sw),word(sh),Buffer.from([8,2,0,0,0])])),chunk('IDAT',z.deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]));
}

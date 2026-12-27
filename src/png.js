const zlib=require('zlib');
function checkPng(b,min=512){
  const bad=m=>{throw Error('logo.png is not a valid PNG: '+m)};
  if(b.length<45||b.toString('hex',0,8)!=='89504e470d0a1a0a')bad('signature');
  let p=8,head,end=false,plte=false;const idat=[];
  while(p+12<=b.length&&!end){
    const n=b.readUInt32BE(p),type=b.toString('latin1',p+4,p+8);
    if(p+12+n>b.length)bad('truncated '+type);
    if(zlib.crc32(b.subarray(p+4,p+8+n))!==b.readUInt32BE(p+8+n))bad('corrupt '+type);
    const d=b.subarray(p+8,p+8+n);
    if(p===8&&(type!=='IHDR'||n!==13))bad('header');
    if(type==='IHDR')head=d;if(type==='PLTE')plte=true;if(type==='IDAT')idat.push(d);if(type==='IEND')end=true;
    p+=12+n;
  }
  if(!end||!idat.length)bad('missing data');
  const w=head.readUInt32BE(0),h=head.readUInt32BE(4),depth=head[8],color=head[9];
  if(w!==h||w<min||w>4096)throw Error(`logo.png must be square, ${min} to 4096 px (got ${w}x${h})`);
  const ch={0:1,2:3,3:1,4:2,6:4}[color];
  if(!ch||![1,2,4,8,16].includes(depth)||(color===3&&!plte))bad('colour format');
  if(head[12])throw Error('Interlaced logo.png is not supported; re-export without interlacing');
  const row=1+Math.ceil(w*ch*depth/8);let raw;
  try{raw=zlib.inflateSync(Buffer.concat(idat),{maxOutputLength:row*h})}catch{bad('image data')}
  if(raw.length!==row*h)bad('image size');
  for(let y=0;y<h;y++)if(raw[y*row]>4)bad('row filter');
}
module.exports={checkPng};

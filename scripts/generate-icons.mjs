import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// Fold2's welcome SVG, directly from android/studio/assets/studio.html.
// Rasterize its two straight-sided shapes with 4x supersampling.
const mark = 'M4 4h40L30 19H4zm0 19h25L4 45z';
function render(size, scale, shape='square') {
  const rgba=Buffer.alloc(size*size*4);
  for (let y=0;y<size;y++) for(let x=0;x<size;x++) {
    let fg=0, coverage=0;
    for(let i=0;i<4;i++) for(let j=0;j<4;j++) {
      const u=(x+(i+.5)/4)/size-.5, v=(y+(j+.5)/4)/size-.5;
      if(shape==='circle' && u*u+v*v>.25)continue;
      if(shape==='rounded' && Math.hypot(Math.max(Math.abs(u)-.28,0),Math.max(Math.abs(v)-.28,0))>.22)continue;
      coverage++;
      const a=24+u*48/scale, b=24+v*48/scale;
      if (a>=4 && ((b>=4 && b<=19 && a<=44-(b-4)*14/15) ||
           (b>=23 && b<=45 && a<=29-(b-23)*25/22))) fg++;
    }
    const k=(y*size+x)*4;
    const t=fg/(coverage||1);
    [250,249,246].forEach((c,i)=>{rgba[k+i]=Math.round(c+([188,85,55][i]-c)*t);});
    rgba[k+3]=Math.round(coverage/16*255);
  }
  return encodePng(size,size,rgba);
}
for(const [file,size,scale] of [['pwa-192x192',192,.73],['pwa-512x512',512,.73],['pwa-maskable-512x512',512,.62],['apple-touch-icon',180,.72]]) {
  fs.writeFileSync(path.join('public',file+'.png'),render(size,scale));
}
fs.writeFileSync('public/icon.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 64 64"><rect x="-8" y="-8" width="64" height="64" rx="14" fill="#faf9f6"/><path fill="#bc5537" d="'+mark+'"/></svg>\n');
const dir='android/app/src/main/res/mipmap-xxxhdpi/';
fs.writeFileSync(dir+'ic_launcher.png',render(192,.72,'rounded'));
fs.writeFileSync(dir+'ic_launcher_round.png',render(192,.66,'circle'));

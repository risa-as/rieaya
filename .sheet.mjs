import sharp from "sharp"; import { readdirSync } from "node:fs";
const dir = process.argv[2]; const files = readdirSync(dir).filter(f=>f.endsWith(".jpg")).sort();
const W=240,H=200,cols=6; const rows=Math.ceil(files.length/cols);
const comps = await Promise.all(files.map(async (f,i)=>({ input: await sharp(`${dir}/${f}`).resize(W,H-24,{fit:"contain",background:"#fff"}).extend({bottom:24,background:"#fff"}).composite([{input:Buffer.from(`<svg width="${W}" height="${H}"><text x="6" y="${H-6}" font-size="16" font-family="Arial">${i+1}. ${f.replace(".jpg","")}</text></svg>`),top:0,left:0}]).jpeg().toBuffer(), left:(i%cols)*W, top:Math.floor(i/cols)*H })));
await sharp({create:{width:cols*W,height:rows*H,channels:3,background:"#ddd"}}).composite(comps).jpeg().toFile(process.argv[3]);

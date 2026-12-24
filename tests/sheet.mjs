import sharp from 'sharp'
const [,,out,cols,w,...f]=process.argv;const ims=await Promise.all(f.map(x=>sharp(x).resize({width:+w}).toBuffer({resolveWithObject:true})));const h=Math.max(...ims.map(i=>i.info.height));const r=Math.ceil(f.length/cols)
await sharp({create:{width:cols*w,height:r*h,channels:3,background:'#222'}}).composite(ims.map((m,i)=>({input:m.data,left:(i%cols)*w,top:(i/cols|0)*h}))).jpeg({quality:82}).toFile(out)

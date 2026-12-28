import {inks,rgb,buildLut,separate,thresholds,expose,pull,defaults,work,sheet,firstAngle,recipe} from './press.mjs'
import {zip} from './archive.mjs'

const $=q=>document.querySelector(q)
const each=(selector,fn)=>document.querySelectorAll(selector).forEach(fn)
const canvas=$('#print'),viewport=$('#viewport'),save=$('#save')
const {w,h,mx,my}=work
const opts={...defaults}
let layer='both',zoom=1,pixels,plates,tonal,cacheA,cacheB,last={},raf=0,version=0,timeout,loading=false,saving=false
function notice(text){
  clearTimeout(timeout);$('#toast').textContent=text
  timeout=setTimeout(()=>$('#toast').textContent='',3500)
}
function size(){
  const k=Math.min((viewport.clientWidth-44)/sheet.w,(viewport.clientHeight-28)/sheet.h)*zoom
  canvas.style.width=Math.floor(k*sheet.w)+'px'
  canvas.style.height=Math.floor(k*sheet.h)+'px'
  viewport.scrollTop=(viewport.scrollHeight-viewport.clientHeight)/2
  viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2
  $('#fit').textContent=zoom===1?'Fit':Math.round(zoom*100)+'%'
  $('#out').disabled=zoom<=.5
  $('#in').disabled=zoom>=3
}
function cross(ctx,x,y,color){
  ctx.fillStyle=color
  ctx.fillRect(x-16,y-1,33,3);ctx.fillRect(x-1,y-16,3,33)
}
function proof(target,source,settings,mode,stencil=false){
  const ctx=target.getContext('2d')
  ctx.fillStyle=stencil?'#fff':'#fff9ed'
  ctx.fillRect(0,0,sheet.w,sheet.h)
  const colors=pull(source,w,h,settings,mode,stencil)
  ctx.putImageData(new ImageData(colors,w,h),mx,my)
  const a=inks[settings.a],b=inks[settings.b]
  for(const x of [mx,sheet.w-mx])for(const y of [26,sheet.h-26]){
    cross(ctx,x,y,stencil?'#000':mode==='a'?a:mode==='b'?b:(x<sheet.w/2)===(y<sheet.h/2)?a:b)
  }
  if(!stencil){
    if(mode!=='b'){ctx.fillStyle=a;ctx.fillRect(sheet.w-206,sheet.h-32,60,12)}
    if(mode!=='a'){ctx.fillStyle=b;ctx.fillRect(sheet.w-137,sheet.h-32,60,12)}
  }
}
function render(){
  raf=0
  if(!pixels)return
  const toneChanged=!tonal||last.a!==opts.a||last.b!==opts.b
  const spacingChanged=last.spacing!==opts.spacing
  const angleChanged=last.angle!==opts.angle
  if(toneChanged)tonal=separate(pixels,buildLut(rgb(inks[opts.a]),rgb(inks[opts.b])))
  if(!cacheA||spacingChanged)cacheA=thresholds(w,h,opts.spacing,firstAngle)
  if(!cacheB||spacingChanged||angleChanged)cacheB=thresholds(w,h,opts.spacing,opts.angle)
  if(toneChanged||spacingChanged||angleChanged){
    plates={a:expose(tonal.a,cacheA),b:expose(tonal.b,cacheB)}
  }
  last={...opts}
  proof(canvas,plates,opts,layer)
  canvas.dataset.layer=layer
  canvas.dataset.settings=JSON.stringify(opts)
  canvas.setAttribute('aria-label',layer==='both'?opts.a+' and '+opts.b+' proof':opts[layer]+' ink preview')
  save.disabled=loading||saving
}
function schedule(){
  save.disabled=true
  if(!raf)raf=requestAnimationFrame(render)
}
function sync(){
  each('[data-layer]',button=>button.setAttribute('aria-pressed',String(button.dataset.layer===layer)))
  $('#which').textContent={both:'01 / Print preview',a:'02 / Plate A',b:'03 / Plate B'}[layer]
  for(const key of ['a','b']){
    const name=opts[key],color=inks[name]
    $('#'+key).value=name
    $('#name-'+key).textContent=name
    $('#code-'+key).textContent=color
    $('main').style.setProperty(key==='a'?'--cobalt':'--warm',color)
  }
  each('input[type=range]',input=>{
    const value=opts[input.id]
    input.value=value
    const p=(value-Number(input.min))/(Number(input.max)-Number(input.min))
    input.style.setProperty('--p',p*100+'%')
    const sign=['x','y'].includes(input.id)&&value>0?'+':''
    const label=sign+value+(input.id==='angle'?'°':' px')
    input.nextElementSibling.textContent=label
    input.setAttribute('aria-valuetext',label)
  })
  $('.cross').style.setProperty('--dx',opts.x*.42+'px')
  $('.cross').style.setProperty('--dy',opts.y*.42+'px')
  schedule()
}
async function load(file){
  const ticket=++version
  let bitmap
  loading=true;save.disabled=true
  try{
    if(file){
      if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>12*1024*1024)throw Error('format')
      bitmap=await createImageBitmap(file)
    }else{
      bitmap=new Image();bitmap.src='assets/coast.png';await bitmap.decode()
    }
    if(ticket!==version)return
    const width=bitmap.width,height=bitmap.height
    if(!width||!height||width*height>32000000)throw Error('size')
    const source=document.createElement('canvas')
    source.width=w;source.height=h
    const g=source.getContext('2d'),k=Math.min(w/width,h/height)
    g.fillStyle='#fff';g.fillRect(0,0,w,h)
    g.imageSmoothingQuality='high'
    g.drawImage(bitmap,(w-k*width)/2,(h-k*height)/2,k*width,k*height)
    pixels=g.getImageData(0,0,w,h).data
    tonal=null;zoom=1;layer='both';size();sync()
    $('#demo').hidden=!file
    if(file)notice('Image opened on this device')
  }catch{
    if(ticket===version)notice('Use a PNG, JPEG or WebP up to 12 MiB and 32 megapixels.')
  }finally{
    bitmap?.close?.()
    if(ticket===version){loading=false;save.disabled=!plates||saving||!!raf}
  }
}
async function png(target){
  const blob=await new Promise(resolve=>target.toBlob(resolve,'image/png'))
  if(!blob)throw Error('No PNG')
  return new Uint8Array(await blob.arrayBuffer())
}
async function download(){
  if(save.disabled||!plates)return
  saving=true;save.disabled=true
  const snapshot={...opts},source=plates
  try{
    const out=document.createElement('canvas')
    out.width=sheet.w;out.height=sheet.h
    const files=[]
    for(const [name,key] of [['proof','both'],['plate-a','a'],['plate-b','b']]){
      proof(out,source,snapshot,key,key!=='both')
      files.push([name+'.png',await png(out)])
    }
    files.push(['settings.json',new TextEncoder().encode(JSON.stringify(recipe(snapshot),null,2)+'\n')])
    const a=document.createElement('a')
    a.download='paper-orchestra.zip'
    a.href=URL.createObjectURL(zip(files));a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    notice('Proof, two stencils and settings ready to download')
  }catch{notice('Export failed. Try again with a smaller image.')}
  finally{saving=false;save.disabled=loading||!!raf}
}
for(const [i,key] of ['a','b'].entries()){
  const select=$('#'+key)
  for(const name of Object.keys(inks).slice(i*4,i*4+4))select.add(new Option(name,name))
  select.onchange=()=>{opts[key]=select.value;sync()}
}
each('input[type=range]',input=>{
  input.oninput=()=>{
    opts[input.id]=Number(input.value)
    if(input.id==='x'||input.id==='y')layer='both'
    sync()
  }
})
each('[data-layer]',b=>b.onclick=()=>{layer=b.dataset.layer;sync()})
$('#reset').onclick=()=>{Object.assign(opts,defaults);layer='both';zoom=1;size();sync()}
$('#open').onclick=()=>$('#file').click()
$('#file').onchange=e=>{
  if(e.target.files[0])load(e.target.files[0])
  e.target.value=''
}
$('#demo').onclick=()=>load()
$('#in').onclick=()=>{zoom=Math.min(3,zoom+.25);size()}
$('#out').onclick=()=>{zoom=Math.max(.5,zoom-.25);size()}
$('#fit').onclick=()=>{zoom=1;size()}
save.onclick=download
new ResizeObserver(size).observe(viewport)
size();sync();load()

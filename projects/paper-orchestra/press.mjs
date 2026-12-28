export const inks={
  Cobalt:'#0047C7',Pine:'#00634F',Aubergine:'#592274',Carbon:'#202630',
  Vermilion:'#EB401D',Fuchsia:'#F01E77',Marigold:'#F79C0E',Mint:'#00AC85'
}
export const defaults={a:'Cobalt',b:'Vermilion',spacing:5,angle:45,x:0,y:0}
export const firstAngle=15
export const work={w:960,h:1200,mx:40,my:50}
export const sheet={w:work.w+2*work.mx,h:work.h+2*work.my}
export const paper=[255,249,237]
export const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))

// Approximate translucent ink on white with an area-weighted RGB overprint.
export function blend(a,b,p,q,base=[255,255,255]){
  return base.map((v,c)=>Math.round(v*(1-p*(1-a[c]/255))*(1-q*(1-b[c]/255))))
}
const levels=16
const dimension=levels+1
const bin=v=>Math.round(v*levels/255)
const index=(r,g,b)=>(r*dimension+g)*dimension+b

// Find the closest pair of ink coverages once per color bin, then use the
// resulting lookup table throughout the image. Distinct plates stay distinct.
export function buildLut(a,b){
  const options=[]
  for(let i=0;i<=levels;i++){
    for(let j=0;j<=levels;j++){
      const x=i/levels,y=j/levels
      options.push([...blend(a,b,x,y),Math.round(255*x),Math.round(255*y)])
    }
  }
  const table=new Uint16Array(dimension**3)
  for(let i=0;i<dimension;i++)for(let j=0;j<dimension;j++)for(let k=0;k<dimension;k++){
    const r=i*255/levels,g=j*255/levels,blue=k*255/levels
    let least=Infinity,pair=0
    for(let n=0;n<options.length;n++){
      const v=options[n]
      const cost=(v[0]-r)**2+1.25*(v[1]-g)**2+(v[2]-blue)**2
      if(cost<least){least=cost;pair=v[3]*256+v[4]}
    }
    table[index(i,j,k)]=pair
  }
  return table
}

export function separate(rgba,lut){
  if(rgba.length%4)throw new RangeError('Expected whole RGBA pixels.')
  const n=rgba.length/4
  const a=new Uint8Array(n),b=new Uint8Array(n)
  for(let i=0,j=0;i<n;i++,j+=4){
    const opacity=rgba[j+3]/255,white=255*(1-opacity)
    const r=bin(rgba[j]*opacity+white),g=bin(rgba[j+1]*opacity+white),blue=bin(rgba[j+2]*opacity+white)
    const mix=lut[index(r,g,blue)]
    a[i]=mix>>>8;b[i]=mix&255
  }
  return {a,b}
}

// Fraction of a unit square inside a circle centered in it. A circle wider
// than the square loses four circular segments at the edges.
export function rank(radius2){
  if(radius2<=0)return 0
  if(radius2>=.5)return 1
  if(radius2<=.25)return Math.PI*radius2
  const segment=radius2*Math.acos(.5/Math.sqrt(radius2))-.5*Math.sqrt(radius2-.25)
  return Math.PI*radius2-4*segment
}
const area=Uint8Array.from({length:4097},(_,i)=>Math.min(254,Math.floor(255*rank(i/8192))))
export function thresholds(w,h,spacing,angle){
  if(!(spacing>0)||!Number.isFinite(angle))throw new RangeError('Invalid halftone geometry.')
  const c=Math.cos(angle*Math.PI/180)/spacing,s=Math.sin(angle*Math.PI/180)/spacing
  const screen=new Uint8Array(w*h)
  for(let y=0,i=0;y<h;y++){
    for(let x=0;x<w;x++,i++){
      const px=(x+.5)*c+(y+.5)*s,py=(y+.5)*c-(x+.5)*s
      const u=px-Math.floor(px)-.5,v=py-Math.floor(py)-.5
      screen[i]=area[Math.round((u*u+v*v)*8192)]
    }
  }
  return screen
}
export function expose(amount,screen){
  if(amount.length!==screen.length)throw new RangeError('Plate dimensions differ.')
  const binary=new Uint8Array(amount.length)
  for(let i=0;i<amount.length;i++)binary[i]=Number(amount[i]>screen[i])
  return binary
}

export function pull({a,b},w,h,{x,y,a:one,b:two},view='both',black=false){
  if(a.length!==w*h||b.length!==w*h)throw new RangeError('Plate dimensions differ.')
  const shift=view==='both'&&!black,dx=shift?x:0,dy=shift?y:0
  const c1=rgb(inks[one]),c2=rgb(inks[two])
  const palette=black?[[255,255,255],[0,0,0],[0,0,0],[0,0,0]]:
    [[0,0],[1,0],[0,1],[1,1]].map(([p,q])=>blend(c1,c2,p,q,paper))
  const pixels=new Uint8ClampedArray(w*h*4)
  for(let v=0,i=0;v<h;v++){
    const dest=v-dy
    for(let u=0;u<w;u++,i++){
      const k=u-dx,base=i*4
      const bitA=view!=='b'&&a[i]?1:0
      const bitB=view!=='a'&&k>=0&&k<w&&dest>=0&&dest<h&&b[dest*w+k]?2:0
      const color=palette[bitA+bitB]
      pixels[base]=color[0];pixels[base+1]=color[1];pixels[base+2]=color[2];pixels[base+3]=255
    }
  }
  return pixels
}

export function recipe(options){
  return {
    project:'Paper Orchestra',version:1,units:'pixels',sheet,image:work,
    plates:[
      {name:'A',ink:options.a,hex:inks[options.a],angleDegrees:firstAngle},
      {name:'B',ink:options.b,hex:inks[options.b],angleDegrees:options.angle}
    ],
    spacing:options.spacing,proofShiftB:{x:options.x,y:options.y},
    instructions:'The black areas are the ink masks. Plate exports share a common origin. Only the proof applies the shift. Positive x moves right and positive y moves down. Print all sheets at the same scale.'
  }
}

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {buildLut,separate,rank,thresholds,expose,pull,blend,defaults,rgb,inks,recipe} from './press.mjs'
import {crc32,zip} from './archive.mjs'

const c1=rgb(inks.Cobalt),c2=rgb(inks.Vermilion)
const lut=buildLut(c1,c2)
const average=mask=>mask.reduce((sum,v)=>sum+v,0)/mask.length

test('white and transparent pixels need no ink, solid inks separate cleanly',()=>{
  const {a,b}=separate([255,255,255,255,12,0,120,0,...c1,255,...c2,255],lut)
  assert.equal(a[0]+a[1]+b[0]+b[1],0)
  assert.ok(a[2]>=235&&b[2]<32)
  assert.ok(a[3]<32&&b[3]>=235)
})

test('ink order leaves the multiplicative proof unchanged',()=>{
  assert.deepEqual(blend(c1,c2,.35,.54),blend(c2,c1,.54,.35))
  assert.deepEqual(blend(c1,c2,1,0),c1)
  assert.deepEqual(blend(c1,c2,0,1),c2)
})

test('screen ranks cover the full square without reversing direction',()=>{
  assert.equal(rank(0),0)
  assert.equal(rank(.25),Math.PI/4)
  assert.equal(rank(.5),1)
  for(let i=1;i<=400;i++)assert.ok(rank(i/800)>=rank((i-1)/800))
})

test('three rotated dot screens preserve requested ink area within 2 percent',()=>{
  for(const angle of [15,28,67]){
    const screen=thresholds(300,300,13,angle)
    for(const q of [0,.18,.35,.65,.9,1]){
      const tint=expose(new Uint8Array(screen.length).fill(Math.round(q*255)),screen)
      assert.ok(Math.abs(average(tint)-q)<.02)
      assert.ok(tint.every(v=>v===0||v===1))
    }
  }
})

test('moving B by one pixel clips the edge and leaves the exported stencil alone',()=>{
  const plates={a:new Uint8Array(6),b:Uint8Array.from([1,0,1,0,0,0])}
  const shifted={...defaults,x:1,y:1}
  const proof=pull(plates,3,2,shifted)
  const blank=pull({...plates,b:new Uint8Array(6)},3,2,defaults)
  const changed=[0,1,2,3,4,5].filter(i=>proof[4*i+1]!==blank[4*i+1])
  assert.deepEqual(changed,[4])
  assert.deepEqual(pull(plates,3,2,shifted,'b',true),pull(plates,3,2,defaults,'b',true))
  assert.deepEqual(Array.from(pull(plates,3,2,shifted,'a',true)),Array(24).fill(255))
})

test('the recipe contains both inks and the visible offset',()=>{
  const data=recipe({...defaults,x:-17,y:4})
  assert.equal(data.plates[0].hex,inks.Cobalt)
  assert.deepEqual(data.proofShiftB,{x:-17,y:4})
  assert.equal(data.sheet.w,1040)
  assert.equal(data.sheet.h,1300)
})

test('mis-sized plates and malformed settings fail explicitly',()=>{
  assert.throws(()=>separate([0,0,0],lut),RangeError)
  assert.throws(()=>thresholds(10,10,0,30),RangeError)
  assert.throws(()=>expose([],new Uint8Array(3)),RangeError)
  assert.throws(()=>pull({a:[],b:[1]},1,1,defaults),RangeError)
})

test('ZIP data includes correct CRC, length and a directory entry per file',async()=>{
  const bytes=new TextEncoder().encode('123456789')
  assert.equal(crc32(bytes),0xcbf43926)
  const packed=zip([['proof.png',bytes],['recipe.json',bytes]])
  const data=new DataView(await packed.arrayBuffer())
  assert.equal(data.getUint32(0,true),0x04034b50)
  assert.equal(data.getUint32(14,true),0xcbf43926)
  assert.equal(data.getUint32(18,true),9)
  assert.equal(data.getUint16(data.byteLength-12,true),2)
  assert.equal(data.getUint32(data.byteLength-22,true),0x06054b50)
  assert.throws(()=>zip([['../entry.js',bytes]]))
})

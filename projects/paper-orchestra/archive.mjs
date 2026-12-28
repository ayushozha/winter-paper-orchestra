// Standard ZIP stored entries. PNG is already compressed.
const table=Uint32Array.from({length:256},(_,n)=>{
  let c=n
  for(let i=0;i<8;i++)c=c&1?0xedb88320^(c>>>1):c>>>1
  return c>>>0
})
export function crc32(bytes){
  let value=0xffffffff
  for(const byte of bytes)value=table[(value^byte)&255]^(value>>>8)
  return (value^0xffffffff)>>>0
}
function header(size,values){
  const out=new Uint8Array(size),view=new DataView(out.buffer)
  let p=0
  for(const value of values){
    if(Array.isArray(value)){view.setUint32(p,value[0],true);p+=4}
    else{view.setUint16(p,value,true);p+=2}
  }
  if(p!==size)throw new RangeError('ZIP header size mismatch.')
  return out
}
export function zip(parts){
  const local=[],central=[]
  let offset=0,total=0
  for(const [path,bytes] of parts){
    if(!/^[a-z0-9-]+\.[a-z]+$/.test(path)||!(bytes instanceof Uint8Array))throw Error('Invalid export entry.')
    const name=new TextEncoder().encode(path)
    const fields=[20,0,0,0,0x21,[crc32(bytes)],[bytes.length],[bytes.length],name.length,0]
    const meta=header(30,[[0x04034b50],...fields])
    const record=header(46,[[0x02014b50],20,...fields,0,0,0,[0],[offset]])
    local.push(meta,name,bytes)
    central.push(record,name)
    offset+=meta.length+name.length+bytes.length
    total+=record.length+name.length
  }
  const end=header(22,[[0x06054b50],0,0,parts.length,parts.length,[total],[offset],0])
  return new Blob([...local,...central,end],{type:'application/zip'})
}

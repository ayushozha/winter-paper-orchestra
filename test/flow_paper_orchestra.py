"""Exercise the actual print engine and independently decode the ZIP's PNGs."""
import json,zipfile,base64,hashlib
from playwright.sync_api import expect

def run(p,narrow,snap,out):
    del out
    q=p.locator
    def ready(view):
        expect(q('#print')).to_have_attribute('data-layer',view,timeout=16000)
        expect(q('#save')).to_be_enabled(timeout=16000)
    def show(slug,focus):
        if narrow:p.evaluate("window.scrollTo(0,0)")
        snap(slug,focus)
    def finger():
        return q('#print').evaluate("""c=>{
          const bytes=c.getContext('2d').getImageData(0,0,c.width,c.height).data
          let h=0
          for(let i=0;i<bytes.length;i+=31)h=(Math.imul(h,33)^bytes[i])>>>0
          return h
        }""")
    def layer(key):
        q('[data-layer='+key+']').click()
        ready(key)
    def archive():
        with p.expect_download(timeout=20000) as job:q('#save').click()
        assert job.value.suggested_filename=='paper-orchestra.zip'
        with zipfile.ZipFile(job.value.path()) as z:
            assert set(z.namelist())=={'proof.png','plate-a.png','plate-b.png','settings.json'}
            assert z.testzip() is None
            return {name:z.read(name) for name in z.namelist()}
    def palette(data):
        encoded=base64.b64encode(data).decode('ascii')
        return p.evaluate("""async s=>{
          const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0))
          const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
          const ctx=new OffscreenCanvas(bitmap.width,bitmap.height).getContext('2d')
          ctx.drawImage(bitmap,0,0)
          const px=ctx.getImageData(0,0,bitmap.width,bitmap.height).data
          const colors=new Set()
          for(let i=0;i<px.length;i+=4)colors.add(px[i]*65536+px[i+1]*256+px[i+2])
          return [bitmap.width,bitmap.height,...Array.from(colors).sort((a,b)=>a-b)]
        }""",encoded)
    ready('both')
    original=finger()
    focus={'proof':'#print','a':'[data-layer=a]','b':'[data-layer=b]','composite':'[data-layer=both]',
           'spacing':'#spacing','shift':'#x','save':'#save','inks':'#colors'}
    show('press',focus)
    layer('a')
    first=finger()
    assert first!=original
    show('platea',focus)
    layer('b')
    assert finger() not in [first,original]
    show('plateb',focus)
    layer('both')
    assert finger()==original
    q('#spacing').press('End')
    ready('both')
    expect(q('output[for=spacing]')).to_have_text('24 px')
    assert finger()!=original
    show('coarse',focus)
    q('#angle').press('Home')
    ready('both')
    expect(q('output[for=angle]')).to_have_text('-90°')
    q('#in').click()
    expect(q('#fit')).to_have_text('125%')
    show('zoom',focus)
    q('#fit').click()
    q('#reset').click()
    ready('both')
    assert finger()==original
    q('#x').press('End')
    q('#y').press('Home')
    ready('both')
    expect(q('output[for=x]')).to_have_text('+32 px')
    assert finger()!=original
    show('shift',focus)
    shifted=archive()
    settings=json.loads(shifted['settings.json'])
    assert settings['proofShiftB']=={'x':32,'y':-32}
    assert settings['plates'][1]['ink']=='Vermilion'
    for name in ['plate-a.png','plate-b.png']:
        assert palette(shifted[name])==[1040,1300,0,16777215],name
    proof=palette(shifted['proof.png'])
    assert proof[:2]==[1040,1300] and len(proof)>=6
    q('#reset').click()
    ready('both')
    expect(q('#toast')).to_be_empty(timeout=6500)
    show('aligned',focus)
    clean=archive()
    for name in ['plate-a.png','plate-b.png']:
        assert hashlib.sha256(shifted[name]).digest()==hashlib.sha256(clean[name]).digest()
    assert clean['proof.png']!=shifted['proof.png']
    q('#a').select_option('Pine')
    q('#b').select_option('Fuchsia')
    ready('both')
    assert finger()!=original
    expect(q('#toast')).to_be_empty(timeout=6500)
    show('pair',focus)
    q('#file').set_input_files({'name':'fresh.png','mimeType':'image/png','buffer':clean['proof.png']})
    expect(q('#demo')).to_be_visible(timeout=12000)
    ready('both')
    imported=finger()
    q('#file').set_input_files({'name':'broken.png','mimeType':'image/png','buffer':b'broken'})
    expect(q('#toast')).to_contain_text('12 MiB')
    assert finger()==imported
    q('#demo').click()
    expect(q('#demo')).to_be_hidden()
    q('#reset').click()
    ready('both')
    assert finger()==original
    q('summary').click()
    expect(q('details p').last).to_contain_text('12 MiB')

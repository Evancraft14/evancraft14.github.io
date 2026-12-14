// Only airborne flakes use the viewport. Drifts live on the surfaces they cover.
{
  const canvas=$('#winter'), ctx=canvas.getContext('2d')
  const toggle=$('#snow')
  const snowing=()=>toggle.getAttribute('aria-pressed')==='true'
  const random=Math.random
  let flakes=[], width=0, height=0, frame=0, previous=0, elapsed=0
  const frozen=()=>document.body.classList.contains('paused')
  // Keep rendering through the thaw. Turning snow back on reverses the fade.
  let thaw=0
  const enabled=()=>!canvas.hidden && !document.hidden

  function flake(initial){
    const size=.7+random()**2*2.1
    return {x:random()*width,y:initial?random()*height:-5,size,
      speed:22+size*23,phase:random()*Math.PI*2,front:random()<.4}
  }

  const layers=new Map()
  function clearLayers(){
    for(const layer of layers.values())layer.node.remove()
    layers.clear()
  }

  // A separate, shallow canvas follows each surface through scrolling and transforms.
  function surface(host){
    if(layers.has(host))return layers.get(host)
    // Snow on a moving SVG belongs inside the same transformed group.
    if(host instanceof SVGElement){
      const shape=host.firstElementChild
      const node=document.createElementNS(host.namespaceURI,'path')
      node.classList.add('drift')
      host.append(node)
      const layer={host,node,shape,edges:[],local:shape.getBBox()}
      layers.set(host,layer)
      return layer
    }
    const node=document.createElement('canvas')
    node.className='drift'
    node.setAttribute('aria-hidden','true')
    const bottom=host.matches('section,header')
    const w=host.clientWidth, h=bottom?12:host.clientHeight+12
    const ratio=Math.min(devicePixelRatio,2)
    node.width=Math.ceil(w*ratio)
    node.height=Math.ceil(h*ratio)
    node.style.height=h+'px'
    if(bottom)node.classList.add('baseline')
    const brush=node.getContext('2d')
    brush.scale(ratio,ratio)
    host.append(node)
    const layer={node,brush,w,h,edges:[],bottom,host}
    layers.set(host,layer)
    return layer
  }

  function ledge(host,span,profile,depth,offset=0){
    const layer=surface(host)
    const length=Math.ceil(span)
    const edge=Float32Array.from({length},(_,i)=>profile((i+.5)/span))
    const limit=Float32Array.from(edge,(_,i)=>depth*(.76+.16*Math.sin(i*.081)+.13*Math.sin(i*.31)+.15*random()))
    const shelf={edge,limit,pile:new Float32Array(length),offset,layer}
    layer.edges.push(shelf)
  }

  // Detect every transparent-to-ink crossing, including the inside of a letter.
  function lettering(element){
    const style=getComputedStyle(element), size=parseFloat(style.fontSize)
    const mask=document.createElement('canvas')
    mask.width=mask.height=Math.ceil(size*1.5)
    const pen=mask.getContext('2d',{willReadFrequently:true})
    pen.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily
    const range=document.createRange()
    // Measure the browser's baseline rather than assuming the glyphs sit at midline.
    const sample=document.createElement('span')
    sample.style.cssText='position:fixed;left:0;top:0;visibility:hidden;white-space:nowrap'
    sample.style.font=pen.font
    sample.style.textSizeAdjust="none"
    sample.style.webkitTextSizeAdjust="none"
    sample.style.lineHeight=style.lineHeight
    sample.textContent='M'
    const marker=document.createElement('span')
    marker.style.display='inline-block'
    sample.append(marker)
    document.body.append(sample)
    range.selectNodeContents(sample.firstChild)
    const baseline=marker.getBoundingClientRect().top-range.getBoundingClientRect().top
    sample.remove()
    const parent=element.getBoundingClientRect()
    const layer=surface(element)
    const canvasBox=layer.node.getBoundingClientRect()
    const scaleX=canvasBox.width/layer.w || 1
    const scaleY=canvasBox.height/layer.h || 1
    const outlines=new Map()
    for(const text of element.childNodes){
      if(text.nodeType!==Node.TEXT_NODE)continue
      for(let i=0;i<text.length;i++){
        const letter=text.data[i]
        if(!letter.trim())continue
        range.setStart(text,i)
        range.setEnd(text,i+1)
        const rect=range.getBoundingClientRect()
        if(!outlines.has(letter)){
          pen.clearRect(0,0,mask.width,mask.height)
          pen.textBaseline='alphabetic'
          pen.fillText(letter,Math.ceil(size*.2),Math.ceil(size))
          const pixels=pen.getImageData(0,0,mask.width,mask.height).data
          const strokes=[]
          const columns=Math.min(mask.width,Math.ceil(size*.2+Math.max(pen.measureText(letter).width,pen.measureText(letter).actualBoundingBoxRight)))
          for(let x=0;x<columns;x++){
            let gap=Infinity,level=0
            for(let y=0;y<mask.height;y++){
              if(pixels[(y*mask.width+x)*4+3]<110){gap++;continue}
              if(gap>=2){
                strokes[level]??=new Float32Array(columns).fill(NaN)
                strokes[level++][x]=y-Math.ceil(size)
              }
              gap=0
            }
          }
          outlines.set(letter,strokes)
        }
        const center=(rect.top-canvasBox.top)/scaleY-12+baseline+.5
        const left=(rect.left-canvasBox.left)/scaleX
        for(const [level,stroke] of outlines.get(letter).entries()){
          const cap=level===0?Math.min(6,size*.09):Math.min(3,size*.048)
          ledge(element,stroke.length,t=>center+stroke[Math.floor(t*stroke.length)],cap,left-Math.ceil(size*.2))
        }
      }
    }
  }

  function build(){
    clearLayers()
    for(const el of document.querySelectorAll('header,main section')){
      ledge(el,el.clientWidth,()=>0,7)
    }
    for(const poster of document.querySelectorAll('.poster')){
      ledge(poster.parentElement,poster.clientWidth,()=>0,6)
    }
    const button=$('.cta'), w=button.clientWidth, r=button.clientHeight/2
    ledge(button,w,t=>{
      const dx=Math.max(0,r-Math.min(t,1-t)*w)
      return r-Math.sqrt(Math.max(0,r*r-dx*dx))
    },5)
    for(const el of document.querySelectorAll('h1,h2,h3'))lettering(el)
    const plate=$('.stack g:last-child')
    const scale=$('.stack').clientWidth/460
    ledge(plate,280*scale,t=>Math.abs(t-.5)*106*scale,5)
    for(const el of document.querySelectorAll('.sunset,.traveller')){
      const host=el.closest('.art')
      const size=2*el.firstElementChild.r.baseVal.value*host.clientWidth/el.ownerSVGElement.viewBox.baseVal.width
      ledge(el,size,t=>size*(.5-Math.sqrt(Math.max(0,t*(1-t)))),4)
    }
    buildPrint()
  }

  function buildPrint(){
    const print=$('.sky-layer')
    if(layers.has(print)){
      layers.get(print).node.remove()
      layers.delete(print)
    }
    if(settings.Artwork==='Orbit'){
      const scale=print.clientWidth/1350
      const radius=151*.94*scale
      ledge(print,2*radius,t=>500*scale-radius*Math.sqrt(Math.max(0,4*t*(1-t))),5,675*scale-radius)
      return
    }
    const art=$('#sky')
    const pixels=art.getContext('2d').getImageData(0,0,art.width,art.height).data
    const span=art.clientWidth
    ledge(print,span,t=>{
      const x=Math.floor(t*art.width)
      for(let y=0;y<art.height;y++){
        if(pixels[(y*art.width+x)*4+3]>100)return y*span/art.width
      }
      return NaN
    },7)
  }

  function resize(){
    if(!enabled())return
    const ratio=Math.min(devicePixelRatio,2)
    const nextWidth=canvas.clientWidth, nextHeight=canvas.clientHeight
    const reflow=width!==nextWidth || !layers.size
    if(!reflow && height===nextHeight && canvas.width===Math.round(nextWidth*ratio))return
    const oldHeight=height
    width=nextWidth
    height=nextHeight
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const count=Math.floor(Math.max(68,Math.min(330,width*height/4800)))
    // Keep visible flakes in place when mobile browser chrome changes height.
    if(reflow)flakes=Array.from({length:count},()=>flake(true))
    else{
      flakes=flakes.filter(f=>f.y<=height+4)
      while(flakes.length<count){
        const f=flake(false)
        if(height>oldHeight)f.y=oldHeight+random()*(height-oldHeight)
        flakes.push(f)
      }
    }
    if(reflow){
      build()
      // Reduced motion gets a static dusting without requiring animation frames.
      if(!moving())for(const layer of layers.values())for(const edge of layer.edges)dust(edge,4)
    }
    schedule()
  }

  function settle(shelf,i,size){
    const radius=Math.ceil(size*3)
    for(let j=Math.max(0,i-radius);j<=Math.min(i+radius,shelf.edge.length-1);j++){
      if(Math.abs(shelf.edge[j]-shelf.edge[i])>radius)continue
      const amount=size*(1-Math.abs(i-j)/(radius+1))
      shelf.pile[j]=Math.min(shelf.limit[j],shelf.pile[j]+amount)
    }
  }

  // Fine windblown powder reaches sheltered strokes as well as direct hits.
  function dust(shelf,dt){
    const count=shelf.edge.length*dt*.16
    for(let n=Math.floor(count+random());n>0;n--){
      const i=Math.floor(random()*shelf.edge.length)
      if(Number.isFinite(shelf.edge[i]))settle(shelf,i,.45+random()*.85)
    }
  }

  // Tiny snow puffs are attached to the characters' own ground plane.
  function puff(host,x){
    const powder=document.createElement('i')
    powder.className='powder'
    powder.setAttribute('aria-hidden','true')
    powder.style.left=x+'px'
    host.append(powder)
    powder.onanimationend=()=>powder.remove()
  }
  const steps=new WeakMap()
  function footprints(shelf){
    for(const walker of shelf.layer.host.querySelectorAll('.trail span svg,#friends .cat,#friends .bot')){
      const box=walker.getBoundingClientRect()
      const x=Math.round(box.left+box.width/2-shelf.x)
      if(Math.abs(box.bottom-shelf.y)>4 || Math.abs(x-(steps.get(walker)??-100))<8)continue
      steps.set(walker,x)
      if(shelf.pile[x]>1.2)puff(shelf.layer.host,x)
      for(let j=x-3;j<=x+3;j++){
        if(shelf.pile[j]>0)shelf.pile[j]*=.17
      }
    }
  }

  function paintVectorDrift(layer,shelf,color,cover){
    const {x,y,width}=layer.local
    const scale=width/shelf.edge.length
    const strips=[]
    for(let i=0;i<shelf.edge.length;i++){
      if(!shelf.pile[i])continue
      const base=y+scale*shelf.edge[i]
      const depth=cover*scale*(shelf.pile[i]+.5)
      strips.push(`M${x+i*scale} ${base+.3}v-${depth}h${scale+.35}v${depth}Z`)
    }
    layer.node.setAttribute('fill',color)
    layer.node.setAttribute('d',strips.join(''))
  }

  let lastDust=0
  function draw(now){
    frame=0
    if(!enabled())return
    const dt=frozen()?0:Math.min(.05,(now-previous)/1000)
    if(!snowing()){
      thaw+=dt/5
      if(frozen() || thaw>=1)return clearSnow()
    }else thaw=Math.max(0,thaw-dt)
    const fall=Math.max(0,1-thaw*1.7)
    const cover=1-thaw*thaw*(3-2*thaw)
    previous=now
    elapsed+=dt
    // Fixed surfaces ride with the page and need only occasional paint updates.
    const dustTime=elapsed-lastDust>=.08?elapsed-lastDust:0
    if(dustTime)lastDust=elapsed
    ctx.clearRect(0,0,width,height)
    const dark=document.body.classList.contains('dark')
    const visible=[]
    for(const layer of layers.values()){
      const box=(layer.shape || layer.node).getBoundingClientRect()
      const wasVisible=layer.visible
      layer.visible=box.bottom>=0 && box.top<=height
      layer.repaint=!wasVisible || !dt || dustTime>0 || layer.dark!==dark
      layer.dark=dark
      if(!layer.visible)continue
      for(const shelf of layer.edges){
        shelf.dx=shelf.offset
        shelf.dy=layer.shape?0:12
        shelf.x=box.left+shelf.dx
        shelf.y=box.top+shelf.dy
        visible.push(shelf)
      }
    }

    // A few flakes fall in front. The rest land on the first surface they cross.
    ctx.fillStyle=dark?'#f1faff':'#7099b3'
    for(const f of flakes){
      const before=f.y
      f.y+=dt*f.speed
      f.x+=dt*(9*Math.sin(elapsed*.46)+14*Math.sin(elapsed*1.25+f.phase))
      if(f.x<0)f.x+=width
      if(f.x>width)f.x-=width
      if(!f.front && dt){
        for(const shelf of visible){
          const i=Math.floor(f.x-shelf.x)
          if(i<0 || i>=shelf.edge.length)continue
          const y=shelf.y+shelf.edge[i]-shelf.pile[i]
          if(before<=y && f.y>=y){
            if(snowing())settle(shelf,i,f.size)
            f.y=height+10
            break
          }
        }
      }
      if(f.y>height+4)Object.assign(f,flake(false))
      ctx.globalAlpha=fall*(.25+.21*f.size)
      ctx.beginPath()
      ctx.arc(f.x,f.y,f.size,0,Math.PI*2)
      ctx.fill()
    }

    for(const layer of layers.values()){
      const {brush,w,h}=layer
      const color=dark?'#edf7ff':'#b4d5e8'
      if(brush && layer.visible && layer.repaint){
        brush.clearRect(0,0,w,h)
        brush.fillStyle=color
      }
      for(const shelf of layer.edges){
        if(snowing() && dustTime && elapsed>1)dust(shelf,dustTime)
        if(!layer.visible || !layer.repaint)continue
        if(layer.shape){
          paintVectorDrift(layer,shelf,color,cover)
          continue
        }
        if(layer.bottom && dt)footprints(shelf)
        for(let i=0;i<shelf.edge.length;i++){
          const snow=cover*shelf.pile[i]
          if(!snow || !Number.isFinite(shelf.edge[i]))continue
          const y=shelf.dy+shelf.edge[i]
          brush.fillRect(Math.round(shelf.dx)+i,y-snow,1,snow+.35*cover)
        }
      }
    }
    if(!frozen())schedule()
  }
  function schedule(){
    if(enabled() && !frame)frame=requestAnimationFrame(draw)
  }
  function switchSnow(on){
    toggle.setAttribute('aria-pressed',String(on))
    toggle.title=on?'Turn off snow':'Turn on snow'
    if(on && canvas.hidden){
      canvas.hidden=false
      elapsed=lastDust=thaw=0
      resize()
      // Re-measure if the toggle was hit during the opening sequence.
      const intro=document.getAnimations().filter(a=>a.id==='entrance')
      if(intro.length)Promise.allSettled(intro.map(a=>a.finished)).then(()=>{
        if(snowing() && enabled()){build();schedule()}
      })
    }
    else if(!on && frozen())clearSnow()
    else schedule()
    cue(on?'Open':'Close')
  }
  function clearSnow(){
    cancelAnimationFrame(frame)
    frame=0
    canvas.hidden=true
    flakes=[]
    clearLayers()
    document.querySelectorAll(".powder").forEach(el=>el.remove())
    canvas.width=canvas.height=1
  }
  toggle.onclick=()=>switchSnow(!snowing())
  window.addEventListener('resize',resize)
  window.addEventListener('scroll',schedule,{passive:true})
  document.addEventListener('visibilitychange',schedule)
  document.addEventListener('click',event=>{
    if(enabled() && event.target.closest('#shuffle')){buildPrint();schedule()}
  })
  new MutationObserver(schedule).observe(document.body,{attributes:true,attributeFilter:['class']})
  const headingSizes=new WeakMap()
  const layoutObserver=new ResizeObserver(entries=>{
    let changed=false
    for(const {target,contentRect:{width,height}} of entries){
      const key=width+':'+height
      if(headingSizes.has(target) && headingSizes.get(target)!==key)changed=true
      headingSizes.set(target,key)
    }
    if(changed && enabled()){
      build()
      if(!moving())for(const layer of layers.values())for(const edge of layer.edges)dust(edge,4)
    }
    schedule()
  })
  document.querySelectorAll('h1,h2,h3').forEach(el=>layoutObserver.observe(el))
  new ResizeObserver(schedule).observe(document.body)
  document.fonts?.ready.then(()=>{if(enabled()){build();schedule()}})
}

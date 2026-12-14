// Only the pointer preview is a copy. A successful drop transfers the original actors.
{
  const toggle=document.querySelector('#playtime')
  const help=document.querySelector('#playHelp')
  const selector='.rail>span,.trail>span,.travelling,#friends .bot,#friends .cat'
  const actors=()=>[...document.querySelectorAll(selector)].filter(el=>el.getClientRects().length)
  let enabled=false,held=null,pointer=null,target=null,keyboard=null
  const center=el=>{
    const rect=el.getBoundingClientRect()
    return {x:rect.left+rect.width/2,y:rect.top+rect.height/2}
  }
  function highlight(el){
    target?.classList.remove('greeting')
    target=el
    target?.classList.add('greeting')
  }
  function nearest(x,y){
    let best=null,distance=56
    for(const actor of actors()){
      if(actor===held?.actor)continue
      const p=center(actor)
      const d=Math.hypot(x-p.x,y-p.y)
      if(d<distance){distance=d;best=actor}
    }
    return best
  }
  function copy(actor){
    const el=document.createElement('div')
    el.className='play-copy'
    el.setAttribute('aria-hidden','true')
    if(actor instanceof SVGElement){
      const svg=document.createElementNS(actor.namespaceURI,'svg')
      svg.setAttribute('viewBox',actor.matches('.bot')?'0 15 28 36':'108 25 36 26')
      svg.append(actor.cloneNode(true))
      el.append(svg)
    }else{
      el.append(actor.querySelector('svg').cloneNode(true))
      el.firstChild.style.scale=actor.style.scale||'1'
    }
    actor.classList.add('lifted')
    document.body.append(el)
    return el
  }
  function place(el,x,y){
    el.style.left=x+'px'
    el.style.top=y+'px'
  }
  function pickUp(actor){
    highlight(null)
    document.body.classList.add('holding')
    const p=center(actor)
    held={actor,el:copy(actor)}
    place(held.el,p.x,p.y-12)
    cue('Open')
  }
  // Keep the carried sprite under the pointer while the page moves behind it.
  let scrollFrame=0
  function scrollEdge(now){
    scrollFrame=0
    if(!pointer?.drag)return
    const {clientX:x,clientY:y}=pointer
    const edge=Math.min(70,innerHeight*.12)
    const speed=Math.max(-1,Math.min(1,y<edge?(y-edge)/edge:Math.max(0,(y-innerHeight+edge)/edge)))
    const elapsed=Math.min(40,now-pointer.lastScroll)
    pointer.lastScroll=now
    if(!speed)return
    const before=scrollY
    window.scrollBy(0,Math.sign(speed)*Math.max(1,Math.abs(speed)*elapsed*.42))
    if(scrollY!==before){
      highlight(nearest(x,y))
      scrollFrame=requestAnimationFrame(scrollEdge)
    }
  }
  function release(){
    cancelAnimationFrame(scrollFrame)
    scrollFrame=0
    const old=held
    held=pointer=keyboard=null
    highlight(null)
    document.body.classList.remove('holding')
    if(!old)return
    old.actor.classList.remove('lifted')
    old.el.remove()
  }
  function drop(partner){
    if(!held)return
    const {actor}=held
    release()
    if(partner && partner!==actor){
      document.dispatchEvent(new CustomEvent('friendvisit',{detail:{actor,partner}}))
      cue('Change')
    }else cue('Close')
  }

  function syncSleep(){
    toggle.disabled=!moving()
    if(toggle.disabled && enabled){
      release()
      enabled=false
      toggle.setAttribute('aria-pressed','false')
      help.hidden=true
      document.body.classList.remove('playtime')
    }
  }
  syncSleep()
  reduced.addEventListener('change',syncSleep)
  document.querySelector('#still').addEventListener('change',syncSleep)
  toggle.onclick=()=>{
    release()
    enabled=!enabled
    toggle.setAttribute('aria-pressed',enabled)
    help.hidden=!enabled
    document.body.classList.toggle('playtime',enabled)
    cue(enabled?'Open':'Close')
  }
  document.addEventListener('pointerdown',event=>{
    if(!enabled || pointer || !event.isPrimary || event.button!==0)return
    const actor=event.target.closest(selector)
    if(!actor){
      if(held)release()
      return
    }
    event.preventDefault()
    if(held){drop(actor);return}
    pickUp(actor)
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,drag:false}
    document.body.setPointerCapture(pointer.id)
  })
  document.addEventListener('pointermove',event=>{
    if(!pointer || event.pointerId!==pointer.id)return
    const x=event.clientX,y=event.clientY
    if(Math.hypot(x-pointer.x,y-pointer.y)>5)pointer.drag=true
    if(!pointer.drag)return
    pointer.clientX=x
    pointer.clientY=y
    if(!scrollFrame){
      pointer.lastScroll=performance.now()
      scrollFrame=requestAnimationFrame(scrollEdge)
    }
    place(held.el,x,y-(event.pointerType==='touch'?30:0))
    highlight(nearest(x,y))
  })
  document.addEventListener('pointerup',event=>{
    if(!pointer || event.pointerId!==pointer.id)return
    const dragged=pointer.drag
    pointer=null
    if(dragged)drop(nearest(event.clientX,event.clientY))
  })
  for(const type of ['lostpointercapture','pointercancel']){
    document.addEventListener(type,event=>{if(pointer?.id===event.pointerId)release()})
  }
  window.addEventListener('blur',release)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)release()})
  document.addEventListener('keydown',event=>{
    if(!enabled || document.querySelector('dialog[open]'))return
    if(event.key==='Escape'){release();return}
    if(pointer || document.activeElement!==toggle)return
    if(event.key.startsWith('Arrow')){
      event.preventDefault()
      const list=actors().filter(el=>el!==held?.actor)
      const backward=['ArrowUp','ArrowLeft'].includes(event.key)
      const index=list.indexOf(keyboard)
      keyboard=list[index<0?(backward?list.length-1:0):(index+(backward?-1:1)+list.length)%list.length]
      highlight(keyboard)
      keyboard.scrollIntoView({block:'center',behavior:'instant'})
    }else if(event.key==='Enter' && keyboard){
      event.preventDefault()
      if(held)drop(keyboard)
      else pickUp(keyboard)
      keyboard=null
    }
  })
}

const $=s=>document.querySelector(s)
const palette=['#FFFCF2','#CCC5B9','#403D39','#252422','#EB5E28']
const settings={Theme:'Dark',Typography:'Mono',Artwork:'Signal',Motion:'Bloom',Voice:'Cork',Ambience:'Suede'}
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const moving=()=>!reduced.matches && settings.Motion!=='Still'
let seed=1
function paint(){
  // Grain is generated once per layer. Only the transforms animate.
  $('.print').dataset.art=settings.Artwork
  const [sky,ink]=Array.from(document.querySelectorAll('#sky,#ink'),canvas=>{
    canvas.width=1350
    canvas.height=1000
    return canvas.getContext('2d')
  })
  let c=sky
  const [cream,sand,stone,coal,orange]=palette
  const dark=settings.Theme==='Dark'
  let n=seed
  const random=()=> (n=n*16807%2147483647)/2147483647
  const disc=(x,y,r,color)=>{
    c.fillStyle=color
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
  }
  const {sin,cos}=Math
  if(settings.Artwork==='Horizon'){
    disc(785+sin(seed-1)*220,428,363,orange)
    c=ink
    for(let i=0;i<5;i++){
      const phase=random()*7
      c.beginPath();c.moveTo(0,1000)
      for(let x=0;x<=1350;x++){
        const y=500+i*106+115*sin(x/390+phase)+37*sin(x/130+phase)+12*sin(x/39)+5*cos(x/12)+random()*9
        c.lineTo(x,y)
      }
      c.lineTo(1350,1000)
      c.fillStyle=(dark?[stone,sand,'#938e85','#625e58','#181715']:[sand,'#a29c92','#736f68',stone,coal])[i]
      c.fill()
    }
  }else if(settings.Artwork==='Signal'){
    disc(660,500,425,orange)
    c=ink
    for(let j=0;j<90;j++){
      c.beginPath()
      for(let x=0;x<=1350;x+=3){
        // Keep even the outermost crest inside the frame at peak tide (1.04x).
        const y=500+.82*((j-44.5)*7+240*cos(x/185+seed+j*.05)*sin(x/430))
        c.lineTo(x,y)
      }
      c.strokeStyle=dark?cream:coal;c.lineWidth=3;c.stroke()
    }
  }else{
    c=ink
    c.translate(675,500)
    c.scale(.94,.94)
    c.rotate(seed*.42)
    for(let i=0;i<32;i++){
      c.rotate(.0982)
      c.beginPath();c.ellipse(0,0,490,185,0,0,Math.PI*2)
      c.lineWidth=3;c.strokeStyle=dark?sand:stone;c.stroke()
    }
    disc(0,0,151,orange)
    disc(480,0,42,dark?cream:coal)
  }
  for(const layer of [sky,ink]){
    if(layer===sky && settings.Artwork==='Orbit')continue
    const pixels=layer.getImageData(0,0,1350,1000)
    for(let i=0;i<pixels.data.length;i+=4){
      if(!pixels.data[i+3])continue
      const grain=(random()-.5)*43
      for(let j=0;j<3;j++)pixels.data[i+j]+=grain
    }
    layer.putImageData(pixels,0,0)
  }
  $('#caption').textContent='Fig. '+String(seed).padStart(2,'0')+' / '+settings.Artwork
}
// Shared timing for CSS states, native dialogs and staggered entrances.
const motions={
  Still:[0,'linear','none'],
  Smooth:[520,'cubic-bezier(.22,.61,.36,1)','translateY(26px)'],
  Spring:[680,'linear(0,.14 6%,.49 14%,.88 25%,1.075 38%,1.08 43%,1.02 60%,.993 75%,1)','translateY(32px)'],
  Snap:[195,'cubic-bezier(.16,1,.3,1)','scale(.93)'],
  Drift:[950,'cubic-bezier(.37,0,.16,1)','translateX(-32px)'],
  Bloom:[760,'cubic-bezier(.25,.95,.39,1.19)','scale(.8) translateY(12px)']
}
function timing(){
  const [duration,easing]=motions[settings.Motion]
  return {duration:moving()?duration:0,easing}
}
function entrance(elements){
  elements.forEach((el,i)=>{
    el.getAnimations().filter(a=>a.id==='entrance').forEach(a=>a.cancel())
    if(!moving())return
    el.animate([{opacity:0,transform:motions[settings.Motion][2]},{opacity:1,transform:'none'}],
      {...timing(),id:'entrance',delay:i*timing().duration*.09,fill:'backwards'})
  })
}
let paused=false
function syncLoops(){
  const button=$('#pause')
  button.hidden=!moving()
  document.body.classList.toggle('paused',paused || document.hidden || !moving())
  const label=paused?'Resume continuous motion':'Pause continuous motion'
  button.title=label
  button.setAttribute('aria-label',label)
  button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24">'+
    (paused?'<path d="M7 4L20 12L7 20Z"/>':'<path d="M8 5V19M16 5V19"/>')+'</svg>'
}
$('#pause').onclick=()=>{paused=!paused;syncLoops();cue('Change')}
document.addEventListener('visibilitychange',syncLoops)
function update(){
  syncLoops()
  document.body.classList.toggle('sleeping',!moving())
  if(!moving()){
    scrolling?.cancel()
    document.getAnimations().filter(a=>['entrance','signal','section'].includes(a.id)).forEach(a=>a.cancel())
  }
  document.body.style.setProperty('--duration',timing().duration+'ms')
  document.body.style.setProperty('--curve',timing().easing)
  document.body.classList.toggle('dark',settings.Theme==='Dark')
  document.body.dataset.type=settings.Typography
  $('#still').checked=!moving()
  $('#still').disabled=reduced.matches
  document.body.dataset.motion=settings.Motion
  $('#mode').setAttribute('aria-pressed',settings.Theme==='Dark')
  document.querySelectorAll('.options button').forEach(b=>b.setAttribute('aria-pressed',settings[b.dataset.key]===b.textContent))
}
$('#still').onchange=()=>{
  settings.Motion=$('#still').checked?'Still':'Bloom'
  update()
  cue('Change')
}
const choices={Theme:['Light','Dark']}
for(const [key,options] of Object.entries(choices)){
  const group=$('#'+key)
  group.innerHTML=key+'<div role="group" aria-label="'+key+'" class="options"></div>'
  for(const option of options){
    const b=document.createElement('button')
    b.dataset.key=key
    b.textContent=option
    group.lastChild.append(b)
    b.onclick=()=>{
      settings[key]=option
      update()
      paint()
      drawArtwork()
      cue('Change')
    }
  }
}
$('#mode').onclick=()=>$('#Theme [aria-pressed=false]').click()
$('#shuffle').onclick=()=>{seed++;$('#shuffle').style.setProperty('--turn',(seed-1)*360+'deg');paint();drawArtwork();cue('Change')}
document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{
  const panel=$('#'+b.dataset.panel)
  panel.showModal()
  entrance([panel])
  cue('Open')
})
document.querySelectorAll('dialog').forEach(d=>{
  function dismiss(e){
    e.preventDefault()
    if(!moving())return d.close()
    if(d.dataset.closing)return
    d.dataset.closing='yes'
    const exit=d.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(14px)'}],
      {...timing(),duration:timing().duration*.5})
    exit.onfinish=()=>{delete d.dataset.closing;d.close()}
  }
  d.onsubmit=d.oncancel=dismiss
  d.onclick=e=>{const r=d.getBoundingClientRect();if(e.target===d && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dismiss(e)}
  d.onclose=()=>cue('Close')
})
let scrolling
function scrollToSection(destination){
  scrolling?.cancel()
  const start=window.scrollY
  const end=Math.min(destination,document.documentElement.scrollHeight-innerHeight)
  if(!moving())return window.scrollTo(0,end)
  // Use the same timing function without applying a transform to the page.
  const animation=new Animation(new KeyframeEffect(null,[],timing()),document.timeline)
  scrolling=animation
  animation.play()
  function step(){
    if(animation.playState==='idle')return
    const progress=animation.effect.getComputedTiming().progress
    if(progress===null || animation.playState==='finished')return window.scrollTo(0,end)
    window.scrollTo(0,start+(end-start)*Math.min(1,progress))
    requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
for(const type of ['wheel','touchstart','keydown'])window.addEventListener(type,()=>scrolling?.cancel(),{passive:true})
document.querySelectorAll('a[href^="#"]').forEach(a=>a.onclick=e=>{
  if(e.ctrlKey||e.metaKey)return
  e.preventDefault()
  const target=$(a.hash)
  target.tabIndex=-1
  target.focus({preventScroll:true})
  scrollToSection(a.hash==='#intro'?0:target.offsetTop)
  cue('Navigate')
})
document.querySelectorAll('.title').forEach(button=>button.onclick=()=>{
  const open=button.getAttribute('aria-expanded')!=='true'
  button.setAttribute('aria-expanded',open)
  document.getElementById(button.getAttribute('aria-controls')).inert=!open
  cue(open?'Open':'Close')
})
reduced.onchange=update
update()
paint()

// Reveal the waveform over the disc without interrupting the live tide.
function drawArtwork(){
  const ink=$('#ink')
  ink.getAnimations().filter(a=>a.id==='signal').forEach(a=>a.cancel())
  if(!moving())return
  if(settings.Artwork!=='Signal')return entrance([$('.print')])
  ink.animate([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],
    {...timing(),id:'signal',duration:timing().duration*1.45})
}
function playIntro(){
  entrance([...document.querySelectorAll('.lead > *,figcaption')])
  drawArtwork()
}
if(window.scrollY===0)playIntro()

// Leave content visible until it intersects, including when scripting is disabled.
if('IntersectionObserver' in window){
  const reveals=new IntersectionObserver(entries=>{
    let index=0
    for(const {target,isIntersecting,boundingClientRect} of entries){
      if(!isIntersecting)continue
      target.getAnimations().filter(a=>a.id==='section').forEach(a=>a.cancel())
      const fromAbove=boundingClientRect.top<0
      if(target.closest('#intro') && !target.dataset.seen){
        target.dataset.seen='true'
        if(window.scrollY===0)continue
      }
      if(!moving() || target.matches(':focus-within'))continue
      // Anchor the entering edge so scaling cannot retrigger the observer.
      target.style.transformOrigin=fromAbove?'left bottom':'left top'
      const from=settings.Motion==='Bloom'
        ?`translateY(${fromAbove?16:-16}px) scale(.97)`
        :motions[settings.Motion][2].replace('translateY(',fromAbove?'translateY(':'translateY(-')
      target.animate([{transform:from,opacity:.35},{transform:'none',opacity:1}],
        {...timing(),id:'section',delay:Math.min(index++,3)*55,fill:'backwards'})
    }
  },{rootMargin:'0px 0px -24px'})
  document.querySelectorAll('h2,.entry,.rows,#contact p,.timeline p,#about .split>div,.art,.lead,.print').forEach(el=>reveals.observe(el))
}

// Older browsers can still track reading progress without CSS scroll timelines.
if(!CSS.supports('animation-timeline: scroll()')){
  const headings=[...document.querySelectorAll('section h2')]
  function progress(){
    const rules=headings.map(h=>moving()?Math.min(1,Math.max(0,(innerHeight-h.getBoundingClientRect().top)/(.35*innerHeight))):1)
    const range=document.documentElement.scrollHeight-innerHeight
    const amount=moving() && range>0?Math.min(1,Math.max(0,scrollY/range)):0
    headings.forEach((h,i)=>h.style.setProperty('--rule',rules[i]))
    $('#progress').style.transform='scaleX('+amount+')'
  }
  window.addEventListener('scroll',progress,{passive:true})
  new ResizeObserver(progress).observe(document.body)
  reduced.addEventListener('change',progress)
  $('#still').addEventListener('change',progress)
}

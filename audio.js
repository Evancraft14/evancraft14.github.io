// All voices share a master fader. Audio starts only on a user gesture.
let context,master,layer
const outputLevel=percent=>3*percent/100
function initAudio(){
  if(!context){
    context=new AudioContext()
    master=context.createGain()
    master.gain.value=outputLevel($('#volume').value)
    // Tame peaks when taps and chords overlap.
    const limiter=context.createDynamicsCompressor()
    limiter.threshold.value=-5
    limiter.knee.value=4
    limiter.ratio.value=16
    limiter.attack.value=.002
    limiter.release.value=.12
    master.connect(limiter).connect(context.destination)
  }
  if(context.state==='suspended')context.resume()
}
function cue(event,audition=false){
  if(!audition && !audible())return
  initAudio()
  const [base,tail,wave,bend,partial]={
    Glass:[660,.65,'sine',1],Felt:[330,.34,'triangle',.98],
    Wood:[490,.09,'sine',.48],
    Maple:[630,.135,'sine',.8,2.65],
    Birch:[705,.105,'sine',.83,2.85],
    Cherry:[535,.165,'sine',.78,2.38],
    Ash:[655,.21,'sine',.94,3.02],
    Beech:[595,.098,'sine',.7,1.86],
    Walnut:[290,.19,'sine',.72,2.1],
    Bamboo:[810,.17,'sine',.96,3.1],
    Cork:[380,.065,'triangle',.44],
    Pulse:[220,.22,'sine',1.45]
  }[settings.Voice]
  const notes={Hover:[1.3],Navigate:[1],Open:[1,1.5],Close:[1.5,1],Change:[1.25,2,1.5]}
  notes[event].forEach((ratio,i)=>{
    const osc=context.createOscillator(),gain=context.createGain()
    const t=context.currentTime+i*.085
    osc.type=wave
    osc.frequency.setValueAtTime(base*ratio,t)
    osc.frequency.exponentialRampToValueAtTime(base*ratio*bend,t+tail)
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(event==='Hover'?.065:.19,t+.007)
    gain.gain.exponentialRampToValueAtTime(.0001,t+tail)
    osc.connect(gain).connect(master)
    osc.start(t);osc.stop(t+tail)
    if(partial){
      const tap=context.createOscillator(), envelope=context.createGain()
      tap.frequency.value=base*ratio*partial
      envelope.gain.setValueAtTime(0,t)
      envelope.gain.linearRampToValueAtTime(.055,t+.002)
      envelope.gain.exponentialRampToValueAtTime(.0001,t+tail*.31)
      tap.connect(envelope).connect(master)
      tap.start(t);tap.stop(t+tail*.31)
    }
  })
}
// Each phrase ends completely before the silence timer starts.
const phrases={
  Suede:{attack:.09,spread:.044,tail:3.5,partials:[1,.35,.1],
    notes:[[41,52,57,60,67],[40,50,56,60,65],[45,55,60,64,71],[38,48,54,59,64]]},
  Snowglobe:{attack:.065,spread:.38,tail:4.25,partials:[1,.18,.11],times:[0,.06,.13,.72,1.18],
    notes:[[41,52,57,72,79],[38,48,53,69,76],[43,53,59,74,81],[36,47,52,67,74]]},
}
let pendingChord
const sequence=new Map()
function stopPhrase(){
  clearTimeout(pendingChord)
  if(!layer)return
  const t=context.currentTime
  layer.gain.gain.setTargetAtTime(0,t,.025)
  layer.sources.forEach(source=>source.stop(t+.15))
  layer=null
}
function background(){
  stopPhrase()
  if(!audible())return
  initAudio()
  const name=settings.Ambience
  const {attack,spread,tail,notes,partials=[1,.14],times}=phrases[name]
  const index=sequence.get(name)||0
  const chord=notes[index]
  sequence.set(name,(index+1)%notes.length)
  const gain=context.createGain(),sources=[]
  layer={gain,sources}
  gain.connect(master)
  const start=context.currentTime
  chord.forEach((note,i)=>{
    const t=start+(times?.[i]??i*spread)
    const frequency=440*2**((note-69)/12)
    for(const [index,level] of partials.entries()){
      const osc=context.createOscillator(),env=context.createGain()
      osc.frequency.value=frequency*(index+1)
      env.gain.setValueAtTime(0,t)
      env.gain.linearRampToValueAtTime(.085*level,t+attack)
      env.gain.exponentialRampToValueAtTime(.00001,t+tail)
      osc.connect(env).connect(gain)
      sources.push(osc)
      osc.start(t);osc.stop(t+tail)
    }
  })
  sources.at(-1).onended=()=>{
    gain.disconnect()
    if(layer?.gain!==gain)return
    layer=null
    if(audible())pendingChord=setTimeout(()=>background(),4000)
  }
}
const quiet=$('#quiet'), volume=$('#volume')
const audible=()=>volume.valueAsNumber>0
function switchMusic(){
  const name=$('#snow').getAttribute('aria-pressed')==='true'?'Snowglobe':'Suede'
  if(settings.Ambience===name)return
  settings.Ambience=name
  if(started)background()
}
let lastVolume=volume.valueAsNumber || 75
function syncSound(){
  const muted=!audible()
  quiet.classList.toggle('muted',muted)
  quiet.title=muted?'Restore sounds':'Mute all sounds'
  quiet.setAttribute('aria-label',quiet.title)
}
volume.oninput=()=>{
  const wasMuted=quiet.classList.contains('muted')
  syncSound()
  master?.gain.setTargetAtTime(outputLevel(volume.value),context.currentTime,.025)
  if(!audible())return stopPhrase()
  lastVolume=volume.valueAsNumber
  if(wasMuted)background()
}
quiet.onclick=()=>{
  volume.value=audible()?0:lastVolume
  volume.oninput()
  if(audible())cue('Open')
}
syncSound()
// Start on the first gesture accepted by the browser's autoplay policy.
let started=false
switchMusic()
new MutationObserver(switchMusic).observe($('#snow'),{attributes:true,attributeFilter:['aria-pressed']})
function unlock(event){
  if(event.type==='keydown' && (event.repeat || event.key==='Tab'))return
  if(!started && audible() && !event.target.closest?.('#quiet'))background()
  started=true
  for(const type of ['click','keydown','pointerup'])document.removeEventListener(type,unlock,true)
}
for(const type of ['click','keydown','pointerup'])document.addEventListener(type,unlock,true)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopPhrase()
  else if(started && audible())background()
})

// A quiet single tap on entering a new control, after audio is unlocked.
let lastHover=0
document.addEventListener('pointerover',event=>{
  if(!started || event.pointerType!=='mouse' || !audible())return
  const control=event.target.closest('nav a,.cta,.title,#contact a,.dock button,#snow,#mode')
  if(!control || control.contains(event.relatedTarget) || performance.now()-lastHover<300)return
  lastHover=performance.now()
  cue('Hover')
})

// Short, quiet accents for visible scenes. Never unlock audio from an animation.
const friendVoices={
  bounce:[330,145,.13,.026],
  wood:[510,280,.095,.022],
  snow:[245,132,.17,.022],
  drop:[520,880,.18,.016],
  ember:[1100,360,.055,.012],
  heart:[440,660,.28,.017],
  star:[880,884,.42,.012],
  note:[440,440,.48,.018]
}
let lastFriendSound=-Infinity
function friendSound(actor,voice,pitch=1){
  if(!started || context?.state!=='running' || !audible() || document.hidden ||
    document.body.matches('.paused,.holding,.sleeping'))return
  const t=context.currentTime
  if(t-lastFriendSound<.24)return
  const box=actor.getBoundingClientRect()
  if(!box.width || box.bottom<=0 || box.top>=innerHeight || box.right<=0 || box.left>=innerWidth)return
  lastFriendSound=t
  const [from,to,duration,level]=friendVoices[voice]
  const osc=context.createOscillator(), envelope=context.createGain()
  osc.type=['wood','ember','bounce'].includes(voice)?'triangle':'sine'
  osc.frequency.setValueAtTime(from*pitch,t)
  osc.frequency.exponentialRampToValueAtTime(to*pitch,t+duration*.65)
  envelope.gain.setValueAtTime(0,t)
  envelope.gain.linearRampToValueAtTime(level,t+.007)
  envelope.gain.exponentialRampToValueAtTime(.00001,t+duration)
  osc.connect(envelope).connect(master)
  osc.start(t)
  osc.stop(t+duration)
}

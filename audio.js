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
// Replace any of these WAV files, or change the paths to MP3/OGG files.
const soundFiles={
  interface:Object.fromEntries(['Hover','Navigate','Open','Close','Change'].map(name=>[name,`sounds/interface/${name.toLowerCase()}.wav`])),
  ambience:{Suede:'sounds/ambience/suede.wav',Snowglobe:'sounds/ambience/snowglobe.wav'},
  friends:Object.fromEntries(['bounce','wood','snow','drop','ember','heart','star','note'].map(name=>[name,`sounds/friends/${name}.wav`]))
}
const soundCache=new Map()
function loadSound(path){
  if(!soundCache.has(path))soundCache.set(path,fetch(path).then(response=>{
    if(!response.ok)throw Error(response.status+' '+path)
    return response.arrayBuffer()
  }).then(bytes=>context.decodeAudioData(bytes)).catch(error=>{
    soundCache.delete(path);console.warn('Sound unavailable:',path,error);return null
  }))
  return soundCache.get(path)
}
async function playSound(path,pitch=1){
  const buffer=await loadSound(path)
  if(!buffer || !audible() || document.hidden)return
  const source=context.createBufferSource()
  source.buffer=buffer;source.playbackRate.value=pitch
  source.connect(master);source.onended=()=>source.disconnect();source.start()
}
function cue(event,audition=false){
  if(!audible() || !soundFiles.interface[event])return
  initAudio();playSound(soundFiles.interface[event])
}
let musicVersion=0
function stopPhrase(){
  musicVersion++
  if(!layer)return
  const {source,gain}=layer;layer=null
  const t=context.currentTime
  gain.gain.setTargetAtTime(0,t,.025)
  source.stop(t+.15)
}
async function background(){
  stopPhrase()
  if(!audible() || document.hidden)return
  initAudio()
  const version=musicVersion
  const buffer=await loadSound(soundFiles.ambience[settings.Ambience])
  if(!buffer || version!==musicVersion || !audible() || document.hidden)return
  const source=context.createBufferSource(),gain=context.createGain()
  source.buffer=buffer;source.loop=true
  source.connect(gain).connect(master)
  layer={source,gain}
  source.onended=()=>{source.disconnect();gain.disconnect()}
  source.start()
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

let lastFriendSound=-Infinity
function friendSound(actor,voice,pitch=1){
  if(!started || context?.state!=='running' || !audible() || document.hidden ||
    document.body.matches('.paused,.holding,.sleeping'))return
  const t=context.currentTime
  if(t-lastFriendSound<.24)return
  const box=actor.getBoundingClientRect()
  if(!box.width || box.bottom<=0 || box.top>=innerHeight || box.right<=0 || box.left>=innerWidth)return
  lastFriendSound=t
  if(soundFiles.friends[voice])playSound(soundFiles.friends[voice],pitch)
}

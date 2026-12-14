// Decorative pixel sprites share a tiny palette and a 12-pixel grid.
{
  const sprites={
    ghost:['....aaaa....','..aaaaaaaa..','.aaaaaaaaaa.','.aaaaaaaaaa.','aaa..aa..aaa','aaa..aa..aaa','aaaaaaaaaaaa','aaaaaaaaaaaa','aaaaaaaaaaaa','aaa.aaaa.aaa','aa...aa...aa'],
    rabbit:['..ww..ww....','..ww..ww....','..ww..ww....','..ww..ww....','.wwwwwwww...','.wwwwwwwww..','wwww.ww.ww..','wwwwwwwwww..','.wwwwwwww...','wwwwwwwwww..','..www..www..'],
    saucer:['....aaaa....','...aaaaaa...','..aa.aa.aa..','..aaaaaaaa..','.wwwwwwwwww.','ww.ww.ww.ww.','.wwwwwwwwww.','...aaaaaa...'],
    duck:['......wwww..','.....wwwwww.','.....www.ww.','.....wwwwwaa','w....wwwww..','wwwwwwwww...','.wwaaawww...','.wwwwwww....','...a..a.....','...aa.aa....']
  }
  function sprite(name){
    const rows=sprites[name]
    return '<svg data-sprite="'+name+'" viewBox="0 0 12 '+rows.length+'" shape-rendering="crispEdges">'+rows.map((row,y)=>
      [...row].map((pixel,x)=>pixel==='.'?'':`<rect x="${x}" y="${y}" width="1" height="1" fill="var(--${pixel==='a'?'orange':'ink'})"/>`).join('')
    ).join('')+'</svg>'
  }
  const repeat=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('')
  document.querySelectorAll('main section').forEach((section,i)=>{
    const name=['saucer','ghost','duck','rabbit','ghost','saucer'][i]
    section.insertAdjacentHTML('beforeend',`<div aria-hidden="true" class="rail"><span>${sprite(name)}</span></div><div aria-hidden="true" class="ticks"></div>`)
    if(i)section.insertAdjacentHTML('beforeend',`<div class="trail" aria-hidden="true"><span>${sprite(['','rabbit','ghost','duck','rabbit','duck'][i])}</span></div>`)
  })
  const picture=(content,frame="0 0 460 220")=>`<svg viewBox="${frame}">${content}</svg>`
  document.querySelector('.stack').innerHTML=picture(repeat(5,i=>
    `<g style="--delay:${-i*.38}s"><path d="M90 ${148-i*24}l140 -53 140 53 -140 53Z" fill="${i===4?'var(--orange)':'var(--bg)'}" stroke="${i===4?'var(--orange)':'var(--soft)'}"/></g>`),'0 -24 460 240')
  document.querySelector('.path').innerHTML=picture(
    repeat(18,i=>`<ellipse cx="${100+15*i}" cy="110" rx="70" ry="95" transform="rotate(${i*9} ${100+15*i} 110)" stroke="var(--soft)" stroke-width="1"/>`)+
    '<g class="traveller"><circle cx="100" cy="110" r="22" fill="var(--orange)"/></g>')
  // Only the first ridge masks the sun. Open strokes leave the last valley intact.
  const ridge=i=>`M0 ${85+i*6} Q90 ${35+i*10} 220 ${113+i*4} T460 ${88+i*5}`
  document.querySelector('.hills').innerHTML=picture(
    '<g class="sunset"><circle cx="295" cy="87" r="69" fill="var(--orange)"/></g>'+
    `<path d="${ridge(0)} V240 H0Z" fill="var(--bg)"/>`+
    repeat(23,i=>`<path d="${ridge(i)}" fill="none" stroke="var(--soft)" stroke-width="1"/>`),
    '-2 -6 464 264')

  // Each character picks a destination and an activity after each short trip.
  const random=(min,max)=>min+Math.random()*(max-min)
  const tracks=new Map()
  const visible=new Set()
  const active=track=>visible.has(track) && !document.body.matches('.paused,.holding')
  function sync(track){
    for(const animation of tracks.get(track)){
      if(['finished','idle'].includes(animation.playState))continue
      if(active(track))animation.play()
      else animation.pause()
    }
  }
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(isIntersecting)visible.add(target)
      else visible.delete(target)
      sync(target)
    }
  })
  new MutationObserver(()=>tracks.forEach((_,track)=>sync(track)))
    .observe(document.body,{attributes:true,attributeFilter:['class']})

  async function perform(track,actor,frames,duration,iterations=1,easing='ease-in-out'){
    const animation=actor.animate(frames,{duration,iterations,easing})
    tracks.get(track).add(animation)
    if(!active(track))animation.pause()
    try{await animation.finished}finally{tracks.get(track).delete(animation)}
  }

  const main=document.querySelector('main')
  const trails=[...document.querySelectorAll('.trail')]
  const pick=items=>items[Math.floor(random(0,items.length))]
  const play=(el,frames,ms,count)=>perform(main,el,frames,ms,count)
  const jump=el=>play(el,[{translate:'0 0'},{translate:'0 -7px'},{translate:'0 0'}],480)
  const face=(actor,direction)=>actor.style.scale=direction+' 1'

  // Only the current action may restart a sprite's idle loop after a drag.
  const actions=new WeakMap()
  async function busy(actors,run){
    const token={}
    for(const actor of actors){
      actions.set(actor,token)
      actor.classList.add('busy')
    }
    try{await run()}finally{
      for(const actor of actors)if(actions.get(actor)===token)actor.classList.remove('busy')
    }
  }
  function rhythm(actor){
    actor.style.setProperty('--pace',random(3.8,6.4)+'s')
    actor.style.setProperty('--phase',-random(0,6)+'s')
    actor.classList.toggle('floating',!!actor.querySelector('[data-sprite="ghost"],[data-sprite="saucer"]'))
  }
  async function rest(actor,track){
    if(random(0,1)<.5){
      const sleep=document.createElement('i')
      sleep.textContent='z'
      actor.append(sleep)
      try{
        await Promise.all([
          perform(track,sleep,[{opacity:0},{opacity:1,translate:'0 -5px'},{opacity:0,translate:'0 -12px'}],1550,3),
          perform(track,actor,[{rotate:'0deg'},{rotate:'-13deg',offset:.2},{rotate:'-13deg',offset:.85},{rotate:'0deg'}],4650)
        ])
      }finally{sleep.remove()}
    }else{
      await perform(track,actor,[{rotate:'0deg'},{rotate:'-14deg'},{rotate:'12deg'},{rotate:'0deg'}],1800)
    }
  }
  async function floatAlongRail(track){
    const actor=track.firstElementChild
    while(true){
      const top=random(5,82)+'%'
      await perform(track,actor,[{top:actor.style.top||'32%'},{top}],random(5700,9400))
      actor.style.top=top
      await busy([actor],()=>rest(actor,track))
    }
  }
  // Spend time in proportion to the length of each leg, easing only at turns.
  async function stroll(actor,frames,pixels){
    const duration=650+pixels*9
    const steps=Math.max(1,Math.round(duration/780))
    await busy([actor],()=>Promise.all([
      perform(main,actor,frames,duration,1,'cubic-bezier(.24,.1,.76,.9)'),
      play(actor.firstElementChild,[{translate:'0 0'},{translate:'0 -3px'},{translate:'0 0'}],duration/steps,steps)
    ]))
  }
  async function walk(actor,to){
    const start=parseFloat(actor.style.left)
    face(actor,to>start?1:-1)
    await stroll(actor,[{left:start+'%'},{left:to+'%'}],
      Math.abs(to-start)*actor.parentElement.clientWidth/100)
    actor.style.left=to+'%'
  }

  // Keep the waypoints relative to the section if its height changes in transit.
  async function travel(actor,destination,to,side){
    const source=actor.parentElement
    const down=trails.indexOf(source)<trails.indexOf(destination)
    const section=(down?destination:source).parentElement
    const start=10+.8*parseFloat(actor.style.left)
    const end=10+.8*to
    const edge=side<0?'calc(-1 * var(--gutter))':'calc(100% - 24px + var(--gutter))'
    const fromY=down?'100%':'0%',toY=down?'0%':'100%'
    const distance=x=>section.clientWidth*(side<0?x:100-x)/100
    face(actor,side)
    actor.classList.add('travelling')
    section.append(actor)
    const turn={left:edge,bottom:fromY}
    const arrival={left:edge,bottom:toY}
    await stroll(actor,[{left:start+'%',bottom:fromY},turn],distance(start))
    await stroll(actor,[turn,arrival],section.clientHeight)
    face(actor,-side)
    await stroll(actor,[arrival,{left:end+'%',bottom:toY}],distance(end))
    destination.append(actor)
    actor.classList.remove('travelling')
    actor.style.left=to+'%'
  }
  async function catchGame(track,left,right){
    face(left,1)
    face(right,-1)
    const ball=document.createElement('b')
    ball.className='catch-ball'
    track.append(ball)
    const from=parseFloat(left.style.left),to=parseFloat(right.style.left)
    const passes=pick([4,6])
    ball.style.left=`calc(${from}% + 9px)`
    ball.style.bottom='12px'
    try{
      await play(ball,[{scale:'0'},{scale:'1.25'},{scale:'1'}],650)
      for(let i=0;i<passes;i++){
        const [start,end]=i%2?[to,from]:[from,to]
        const arc=Array.from({length:21},(_,k)=>{
          const t=k/20
          return {left:`calc(${start+(end-start)*t}% + 9px)`,bottom:(12+(i%2?88:112)*t*(1-t))+'px'}
        })
        await play(ball,arc,1100)
        ball.style.left=arc.at(-1).left
        friendSound(ball,'bounce',i%2?1:1.12)
        await Promise.all([jump(i%2?left:right),play(ball,[{translate:'0 0'},{translate:'0 -7px'},{translate:'0 0'}],480)])
      }
      await play(ball,[{scale:'1'},{translate:'0 -10px'},{scale:'0',translate:'0 9px'}],850)
    }finally{ball.remove()}
  }

  // Props use the same two-pixel grid as the characters. Every scene owns
  // its props so the next activity always starts with a clear divider.
  const icons={
    note:['...aaaa','...a..a','...a..a','...a.aa','.aaa.aa','.aaa...'],
    heart:['.aa.aa.','aaaaaaa','aaaaaaa','.aaaaa.','..aaa..','...a...'],
    bloom:['..aa..','.aaaa.','aawwaa','.aaaa.','..aa..','..w...','..w.ww','www.w.','..ww..','..w...'],
    fire:['...a...','...aa..','.a.aa..','.aaaaa.','aaayaaa','aayyyaa','.aywya.'],
    log:['bbbbbbb','bdddddb'],
    mallow:['sss','sss','sss'],
    smoke:['..ggg.', '.gg.gg','ggggg.','..gg..'],
    drop:['.s.','sss','.s.'],
    butterfly:['aa...aa','awa.awa','aaawaaa','..awa..','.aa.aa.','.a...a.'],
    plane:['.......ww','.....www.','...wwww..','.wwwwww..','...aaa...','...aa....','...a.....'],
    star:['...a...','...a...','..aaa..','aawwwaa','..aaa..','...a...','...a...'],
    base:['..ssssss..','.ssssssss.','ssssdsssss','ssssssssss','ssssdsssss','.ssssssss.'],
    head:['..ssss..','.ssssss.','ssdssdss','ssssaaaa','ssssssss','.aaaaaa.','..aaaaa.'],
    hat:['.aaaaa.','.aaaaa.','.wwwww.','aaaaaaa'],
    tower:['aaaaaaaa','awaaaaaw','aaaaaaaa','awaaaaaw','aaaaaaaa'],
    roof:['...ww...','..wwww..','.wwwwww.','wwwwwwww'],
    flag:['awww','awww','a...','a...'],
    seed:['aa','aa'],
    snow:['.ss.','ssss','ssss','.ss.']
  }
  const colors={a:'var(--orange)',w:'var(--ink)',s:'#e4f5ff',d:'#514a50',b:'#b77b57',y:'#ffb746',g:'#a9a7a2'}
  const pos=actor=>actor.matches('.bot')?1:actor.matches('.cat')?77:parseFloat(actor.style.left)
  const winter=()=>document.querySelector('#snow').getAttribute('aria-pressed')==='true'
  const wait=ms=>play(main,[{},{}],ms)
  const bow=actor=>play(actor,[{rotate:'0deg'},{rotate:'16deg'},{rotate:'0deg'}],680)
  function scene(track){
    const props=[]
    function prop(icon,x,y=0,dx=0){
      const el=document.createElement('b')
      const rows=icons[icon]
      el.className='pixel-prop'
      el.style.left=`calc(${x}% + ${12+dx-rows[0].length}px)`
      el.style.bottom=y+'px'
      el.style.width=rows[0].length*2+'px'
      el.innerHTML=`<svg viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges">`+
        rows.map((row,j)=>[...row].map((c,i)=>colors[c]?`<rect x="${i}" y="${j}" width="1" height="1" fill="${colors[c]}"/>`:'').join('')).join('')+'</svg>'
      track.append(el)
      props.push(el)
      return el
    }
    return {prop,clear:()=>props.forEach(el=>el.remove())}
  }
  async function sink(el,height=0,duration=950){
    await play(el,[{opacity:1,scale:'1',translate:'0 0'},
      {opacity:.85,scale:'1.12 .45',translate:'0 '+height*.6+'px'},
      {opacity:0,scale:'.8 0',translate:'0 '+height+'px'}],duration)
    el.remove()
  }
  async function floatIcon(prop,name,x,dx=0){
    const el=prop(name,x,23,dx)
    if(name==='heart' || name==='star')friendSound(el,name)
    if(name==='note')friendSound(el,'note',dx<0?1:dx>0?1.5:x<50?1.125:1.5)
    await play(el,[{opacity:0},{opacity:1,translate:'3px -8px'},{opacity:0,translate:'-3px -18px'}],1400)
    el.remove()
  }
  async function garden({prop},actor){
    const x=pos(actor),side=x>50?-1:1
    face(actor,side)
    const seed=prop('seed',x,0,side*23)
    await Promise.all([bow(actor),play(seed,[{translate:-side*23+'px -12px'},
      {translate:-side*10+'px -20px'},{translate:'0 0'}],850)])
    for(const dx of [-3,3,0]){
      const water=prop('drop',x,0,side*23+dx)
      await play(water,[{translate:'0 -23px',opacity:0},{opacity:1},{translate:'0 0',opacity:0}],460)
      water.remove()
      friendSound(seed,'drop',1+dx*.04)
    }
    seed.remove()
    const flower=prop('bloom',x,0,side*23)
    await play(flower,[{scale:'0.2 0'},{scale:'1 1.15'},{scale:'1'}],1600)
    await Promise.all([floatIcon(prop,'heart',x),play(flower,[{rotate:'0deg'},{rotate:'-9deg'},{rotate:'8deg'},{rotate:'0deg'}],2100)])
    await sink(flower,0,1250)
  }
  async function juggling({prop},actor){
    await Promise.all([-1,1].map(async side=>{
      const bead=prop(winter()?'snow':'seed',pos(actor),17)
      const loop=Array.from({length:33},(_,i)=>{
        const a=i*Math.PI/16
        return {translate:`${side*12*Math.cos(a)}px ${-21*Math.abs(Math.sin(a))}px`}
      })
      await play(bead,[{scale:'0'},{scale:'1',translate:loop[0].translate}],550)
      await perform(main,bead,loop,2200,3,'linear')
      await play(bead,[loop[0],{scale:'0',translate:'0 4px'}],450)
      bead.remove()
    }))
    await bow(actor)
  }
  async function butterfly({prop},actor){
    const x=pos(actor)
    const bug=prop(winter()?'star':'butterfly',x,22)
    await Promise.all([
      play(bug,[{opacity:0,translate:'-28px -14px'},{opacity:1,translate:'-9px -4px'},
        {translate:'8px -17px'},{translate:'0 0'},{translate:'0 0',offset:.72},
        {translate:'20px -15px'},{translate:'31px -20px',opacity:0}],6000),
      play(bug.firstChild,[{scale:'1 1'},{scale:'.4 1'},{scale:'1 1'}],400,15),
      play(actor,[{rotate:'0deg'},{rotate:'-11deg'},{rotate:'10deg'},{rotate:'0deg'}],3200)
    ])
    bug.remove()
    await jump(actor)
  }
  async function dancing({prop},actor){
    await jump(actor)
    await Promise.all([
      play(actor,[{rotate:'0deg'},{rotate:'-17deg',translate:'-4px -3px'},
        {rotate:'0deg'},{rotate:'17deg',translate:'4px -3px'},{rotate:'0deg'}],1400,3),
      (async()=>{for(const dx of [-6,6,0])await floatIcon(prop,'note',pos(actor),dx)})()
    ])
    await jump(actor)
    await bow(actor)
  }
  async function stargaze({prop},actor){
    const x=pos(actor)
    await Promise.all([
      play(actor,[{rotate:'0deg'},{rotate:'-15deg'},{rotate:'0deg'}],3200),
      ...[-1,0,1].map(async i=>{
        await wait(500+i*420)
        const star=prop('star',x,30-Math.abs(i)*7,i*19)
        friendSound(actor,'star',[.75,1,1.125][i+1])
        await play(star,[{scale:'0',rotate:'0deg'},{scale:'1',rotate:'90deg'},{scale:'0',rotate:'180deg'}],1650)
        star.remove()
      })
    ])
    const comet=prop('star',x,30)
    await play(comet,[{opacity:0,translate:'-36px -12px'},{opacity:1},{opacity:0,translate:'36px 8px'}],1250)
    comet.remove()
    await floatIcon(prop,'heart',x)
  }

  async function buildTogether({prop},left,right,snow){
    const center=(pos(left)+pos(right))/2
    const parts=snow?[['base',0],['head',11],['hat',24]]:[['tower',0],['roof',10],['flag',18]]
    const built=[]
    for(const [i,[name,y]] of parts.entries()){
      const builder=i%2?right:left
      await bow(builder)
      const part=prop(name,center,y)
      built.push([part,y])
      const dx=(pos(builder)-center)*part.parentElement.clientWidth/100
      await play(part,[{translate:`${dx}px ${y-10}px`,scale:'.35'},
        {translate:`${dx/2}px -10px`,scale:'.9'},{translate:'0 0',scale:'1'}],1100)
      friendSound(builder,snow?'snow':'wood',1+i*.15)
    }
    await Promise.all([jump(left),jump(right),floatIcon(prop,'heart',center)])
    await wait(2200)
    if(snow){
      await Promise.all(built.map(([part,y])=>sink(part,y,2200)))
      const puddle=prop('snow',center)
      await play(puddle,[{scale:'2 .3'},{scale:'3 .2'},{opacity:0,scale:'4 0'}],900)
      puddle.remove()
    }else{
      for(const [part,y] of built.reverse())await sink(part,y,650)
    }
  }
  async function campfire({prop},left,right){
    const x=(pos(left)+pos(right))/2
    const logs=[]
    // Each camper brings a log from their own side.
    for(const [actor,side] of [[left,-1],[right,1]]){
      const log=prop('log',x,0,side*3)
      const start=(pos(actor)-x)*log.parentElement.clientWidth/100
      log.style.rotate=side*12+'deg'
      logs.push(log)
      await Promise.all([bow(actor),play(log,[
        {translate:start+'px -9px',scale:'.3',opacity:0},
        {translate:start/2+'px -12px',scale:'1',opacity:1},
        {translate:'0 0'}],1150)])
      friendSound(actor,'wood',.83)
    }
    const spark=prop('star',x,3)
    await play(spark,[{scale:'0'},{scale:'.8'},{scale:'0'}],430,2)
    spark.remove()
    const fire=prop('fire',x,4)
    fire.classList.add('flame')
    await play(fire,[{scale:'.1',opacity:.2},{scale:'.55 .7'},{scale:'.5 .4'},{scale:'1',opacity:1}],1350)
    async function embers(){
      for(const dx of [-4,3,-2,2,0]){
        const ember=prop('seed',x,15,dx)
        friendSound(ember,'ember',1+dx*.08)
        await play(ember,[{opacity:0},{opacity:1,translate:'0 -5px'},
          {translate:(dx+4)+'px -22px',opacity:0,scale:'.4'}],1280)
        ember.remove()
      }
    }
    async function toast(actor,side){
      const stick=prop('mallow',x,20,side*7)
      const reach=Math.max(5,Math.abs(pos(actor)-x)*stick.parentElement.clientWidth/100-15)
      const skewer=document.createElement('em')
      skewer.style.cssText=`position:absolute;top:3px;height:2px;background:#b77b57;width:${reach}px;`+
        (side<0?'right:5px;transform-origin:right':'left:5px;transform-origin:left')
      stick.append(skewer)
      // Keep each skewer anchored at the camper's side while the tip dips.
      const poses=[[0,11,0],[1,0,.24],[1,2,.45],[1,-1,.7],[0,11,1]]
      await Promise.all([
        play(stick,poses.map(([extension,y,offset])=>({
          translate:`${side*reach*(1-extension)}px ${y}px`,opacity:extension,offset
        })),4800),
        play(skewer,poses.map(([extension,y,offset])=>({
          transform:`rotate(${side*Math.atan2(11-y,reach)}rad) scaleX(${extension*Math.hypot(reach,11-y)/reach})`,offset
        })),4800)
      ])
      stick.remove()
      await Promise.all([jump(actor),floatIcon(prop,'heart',pos(actor))])
    }
    await Promise.all([
      play(fire,[{scale:'1'},{scale:'.9 1.22',rotate:'6deg'},
        {scale:'1.1 .85',rotate:'-5deg'},{scale:'1'}],640,10),
      embers(),toast(left,-1),toast(right,1)
    ])
    await play(fire,[{scale:'1'},{scale:'.8 .4'},{scale:'.55 .58'},{scale:'.4 .08',opacity:0}],1550)
    fire.remove()
    await Promise.all([
      ...logs.map(log=>sink(log,0,1800)),
      ...[-1,1].map(async side=>{
        if(side===1)await wait(450)
        const smoke=prop('smoke',x,2)
        await play(smoke,[{opacity:0,scale:'.4'},{opacity:.65,translate:side*4+'px -12px'},
          {opacity:0,translate:-side*5+'px -29px',scale:'1.3'}],1900)
        smoke.remove()
      })
    ])
  }
  async function duet({prop},left,right){
    await Promise.all([bow(left),bow(right)])
    for(const actor of [left,right,left,right]){
      await Promise.all([jump(actor),floatIcon(prop,'note',pos(actor))])
    }
    await Promise.all([left,right].map(actor=>Promise.all([jump(actor),floatIcon(prop,'note',pos(actor))])))
    await Promise.all([bow(left),bow(right)])
  }
  async function planeRace({prop},left,right){
    const plane=prop('plane',pos(left),15)
    await play(plane,[{scale:'0 .1'},{scale:'1 .3'},{scale:'1'}],900)
    for(const [a,b] of [[left,right],[right,left]]){
      plane.style.scale=a===left?'1 1':'-1 1'
      await bow(a)
      await play(plane,[{left:`calc(${pos(a)}% + 3px)`,bottom:'15px'},
        {left:`calc(${(pos(a)+pos(b))/2}% + 3px)`,bottom:'38px'},
        {left:`calc(${pos(b)}% + 3px)`,bottom:'16px',rotate:'15deg'}],2100)
      plane.style.left=`calc(${pos(b)}% + 3px)`
      friendSound(b,'wood',1.25)
      await jump(b)
    }
    await play(plane,[{translate:'0 0'},{translate:'-12px -19px'},{translate:'-32px -13px',opacity:0}],1300)
    plane.remove()
  }
  async function kickball({prop},left,right){
    const ball=prop('snow',pos(left))
    await play(ball,[{scale:'0',translate:'0 -14px'},{scale:'1.2 .8'},{scale:'1'}],720)
    for(let i=0;i<4;i++){
      const a=i%2?right:left,b=i%2?left:right
      friendSound(a,'bounce',.85)
      const arc=Array.from({length:25},(_,k)=>{
        const t=k/24
        return {left:`calc(${pos(a)+(pos(b)-pos(a))*t}% + 8px)`,
          bottom:Math.abs(Math.sin(t*3*Math.PI))*14*(1-t)+'px',rotate:360*t+'deg'}
      })
      await Promise.all([bow(a),perform(main,ball,arc,1350,1,'linear')])
      ball.style.left=`calc(${pos(b)}% + 8px)`
      await wait(230)
    }
    await Promise.all([jump(left),jump(right),sink(ball)])
    await floatIcon(prop,'star',(pos(left)+pos(right))/2)
  }

  // Draw from shuffled decks so repeat visits show different activities.
  function deck(items){
    let remaining=[]
    return ()=>{
      if(!remaining.length)remaining=items.slice()
      return remaining.splice(Math.floor(random(0,remaining.length)),1)[0]
    }
  }
  const solo=deck([garden,juggling,butterfly,dancing,stargaze,(_,actor)=>rest(actor,main)])
  async function greeting({prop},left,right){
    await jump(left)
    await jump(right)
    await Promise.all([bow(left),bow(right)])
    await floatIcon(prop,'heart',(pos(left)+pos(right))/2)
    await Promise.all([jump(left),jump(right)])
  }
  const group=deck([campfire,duet,planeRace,kickball,greeting,
    (_,left,right)=>catchGame(left.parentElement,left,right),
    (props,left,right)=>buildTogether(props,left,right,winter())])
  let firstSnow=true
  function activity(track,...actors){
    return busy(actors,()=>performScene(track,actors))
  }
  async function performScene(track,actors){
    const props=scene(track)
    try{
      if(actors.length===1)return await solo()(props,...actors)
      face(actors[0],1)
      face(actors[1],-1)
      if(winter() && firstSnow){
        firstSnow=false
        return await buildTogether(props,...actors,true)
      }
      await group()(props,...actors)
    }finally{
      props.clear()
    }
  }

  // The pair in the introduction breaks from its rally at a catch, so
  // visitors can see different scenes without waiting for a long journey.
  const friends=document.querySelector('#friends')
  const robot=friends.querySelector('.bot'),cat=friends.querySelector('.cat')
  const interlude=deck([campfire,duet,planeRace,kickball,
    (props,a,b)=>buildTogether(props,a,b,winter())])
  let rallies=0, nextBreak=5, snowRequest=winter()
  new MutationObserver(()=>{
    snowRequest=winter()
    firstSnow=true
  }).observe(document.querySelector('#snow'),{attributes:true,attributeFilter:['aria-pressed']})
  friends.addEventListener('animationiteration',async event=>{
    if(event.animationName!=='rally'||friends.classList.contains('playing'))return
    if(!friends.getClientRects().length || friends.getBoundingClientRect().bottom<0)return
    friendSound(friends,winter()?'snow':'bounce',.9+Math.random()*.18)
    if(!snowRequest && ++rallies<nextBreak)return
    const props=scene(friends)
    friends.classList.add('playing')
    rallies=0
    nextBreak=pick([5,6,7])
    try{
      if(snowRequest){
        snowRequest=false
        await buildTogether(props,robot,cat,true)
      }else await interlude()(props,robot,cat)
    }catch(error){interrupted(error)}finally{
      props.clear()
      friends.classList.remove('playing')
    }
  })

  // One director owns the horizontal routes. Each divider can host multiple
  // residents, including a guest who decided to stay after a game.
  const residents=track=>Array.from(track.querySelectorAll(':scope > span'))
  const origins=new WeakMap()
  const railHomes=new WeakMap()
  const choices=deck(['stay','home','wander'])
  function interrupted(error){
    if(error.name!=='AbortError')console.error(error)
  }
  function stopTrack(track){
    for(const animation of tracks.get(track))animation.cancel()
  }
  function addTrack(track){
    tracks.set(track,new Set())
    observer.observe(track)
  }
  function convertIntro(){
    if(friends.hidden)return
    const initial=[robot,cat].map(el=>el.getBoundingClientRect().left)
    friends.hidden=true
    const track=document.createElement('div')
    track.className='trail'
    track.setAttribute('aria-hidden','true')
    friends.parentElement.append(track)
    trails.unshift(track)
    addTrack(track)
    for(const original of [robot,cat]){
      const actor=document.createElement('span')
      const svg=document.createElementNS(original.namespaceURI,'svg')
      svg.setAttribute('viewBox',original===robot?'0 15 28 36':'108 25 36 26')
      svg.style.fill='var(--ink)'
      original.classList.remove('bot','cat')
      if(original===cat)original.setAttribute('transform','translate(252 0) scale(-1 1)')
      svg.append(original)
      actor.append(svg)
      const x=initial[original===robot?0:1]-track.getBoundingClientRect().left
      actor.style.left=Math.max(0,Math.min(92,100*x/track.clientWidth))+'%'
      rhythm(actor)
      track.append(actor)
      origins.set(actor,track)
    }
  }
  const sectionTrail=section=>section.querySelector('.trail:not(.margin-visit)')
  function resident(actor){
    return actor instanceof SVGElement?actor.closest('span'):actor
  }
  function park(actor,track,x){
    track.append(actor)
    actor.classList.remove('travelling')
    actor.style.top=''
    actor.style.left=x+'%'
  }
  function divider(actor){
    if(trails.includes(actor.parentElement))return actor.parentElement
    return sectionTrail(actor.closest('section'))
  }
  function openSpot(track,except){
    const occupied=residents(track).filter(a=>a!==except).map(pos)
    const spots=[5,20,36,52,68,84]
    const clearance=x=>Math.min(100,...occupied.map(y=>Math.abs(x-y)))
    return pick(spots.filter(x=>clearance(x)>10))??spots.sort((a,b)=>clearance(b)-clearance(a))[0]
  }
  async function journey(actor,destination){
    const start=trails.indexOf(divider(actor)),end=trails.indexOf(destination)
    if(start===end)return walk(actor,openSpot(destination,actor))
    const step=Math.sign(end-start)
    const side=pos(actor)<50?-1:1
    for(let i=start+step;i!==end+step;i+=step){
      const spot=i===end?openSpot(destination,actor):(side<0?3:87)
      await travel(actor,trails[i],spot,side)
    }
  }
  function neighbours(track){
    const index=trails.indexOf(track)
    return [trails[index-1],trails[index+1]].filter(Boolean)
  }
  async function returnHome(actor,destination){
    await journey(actor,destination)
    const rail=railHomes.get(actor)
    if(!rail || !rail.clientWidth || rail.parentElement!==destination.parentElement || rail.childElementCount)return
    const side=rail.getBoundingClientRect().left<innerWidth/2?-1:1
    await walk(actor,side<0?0:90)
    const start=actor.getBoundingClientRect(),box=rail.getBoundingClientRect()
    rail.append(actor)
    actor.style.left=''
    actor.style.top='36%'
    const end=actor.getBoundingClientRect()
    const dx=start.left-end.left,dy=start.top-end.top
    await play(actor,[{translate:dx+'px '+dy+'px'},{translate:'0px '+dy+'px',offset:.24},{translate:'0 0'}],
      1000+(Math.abs(dx)+box.height*.66)*8)
    floatAlongRail(rail).catch(interrupted)
  }
  async function pair(track,guest,partner,oldHome){
    const side=pos(guest)<pos(partner)?-1:1
    const left=side<0?guest:partner,right=side<0?partner:guest
    await activity(track,left,right)
    const outcome=choices()
    if(outcome==='stay'){
      await walk(guest,openSpot(track,guest))
      await activity(track,guest)
    }else{
      if(outcome==='home')await returnHome(guest,oldHome)
      else await journey(guest,pick(neighbours(track).filter(t=>t!==oldHome))??pick(neighbours(track)))
    }
    await wait(1700)
  }
  async function visits(){
    while(true){
      const nearby=trails.filter(t=>visible.has(t) && residents(t).length)
      if(!nearby.length){await wait(850);continue}
      const home=pick(nearby)
      const partner=pick(residents(home))
      const others=residents(home).filter(a=>a!==partner)
      const guest=pick(others.length?others:neighbours(home).flatMap(residents))
      if(!guest){
        await walk(partner,openSpot(home,partner))
        await activity(home,partner)
        await wait(1200)
        continue
      }
      const source=divider(guest)
      const side=pos(guest)<50?-1:1
      const center=random(32,60), gap=Math.min(18,66/home.clientWidth*100)
      await Promise.all([
        walk(partner,center-side*gap),
        source===home?walk(guest,center+side*gap):travel(guest,home,center+side*gap,side)
      ])
      await pair(home,guest,partner,source===home?origins.get(guest):source)
      await Promise.all(trails.filter(t=>visible.has(t) && residents(t).length).map(async t=>{
        const actor=pick(residents(t))
        await walk(actor,openSpot(t,actor))
        await activity(t,actor)
      }))
    }
  }

  // Hosts on the side rails meet visitors at their actual height. Afterwards
  // the host keeps floating and the visitor walks down the edge to a divider.
  async function marginVisit(home,guest,partner,source,box){
    const rail=partner.parentElement
    const section=rail.parentElement
    const stage=document.createElement('div')
    const right=box.left>innerWidth/2
    stage.className='trail margin-visit '+(right?'right':'left')
    stage.setAttribute('aria-hidden','true')
    const distance=section.getBoundingClientRect().bottom-box.bottom
    const bottom=distance/section.clientHeight*100+'%'
    stage.style.bottom=bottom
    section.append(stage)
    park(partner,stage,right?72:2)
    park(guest,stage,right?2:72)
    try{
      await activity(stage,...(right?[guest,partner]:[partner,guest]))
      const y=(box.bottom-rail.getBoundingClientRect().top-24)/rail.clientHeight*100
      rail.append(partner)
      partner.style.left=''
      partner.style.top=Math.min(84,Math.max(0,y))+'%'
      floatAlongRail(rail).catch(interrupted)
      await play(stage,[{bottom},{bottom:'0%'}],1000+distance*8)
      park(guest,home,right?90:0)
      await walk(guest,openSpot(home,guest))
      const decision=choices()
      if(decision==='stay')await activity(home,guest)
      else if(decision==='home')await returnHome(guest,source)
      else await journey(guest,pick(neighbours(home)))
    }finally{
      stage.remove()
    }
  }

  // Interrupt the current routine without duplicating a character. Capture
  // their on-screen positions before cancelling the animations.
  function introduce(first,second){
    const box=second.getBoundingClientRect()
    const x=box.left+box.width/2
    const positions=new Map([...main.querySelectorAll('.trail>span,.travelling')].map(a=>[a,a.getBoundingClientRect().left]))
    stopTrack(main)
    main.querySelectorAll('.pixel-prop,.catch-ball,.trail i').forEach(prop=>prop.remove())
    if(first.closest('#intro') || second.closest('#intro'))convertIntro()
    const guest=resident(first),partner=resident(second)
    for(const [actor,left] of positions){
      const track=divider(actor)
      const offset=(left-track.getBoundingClientRect().left)*100/track.clientWidth
      park(actor,track,Math.max(0,Math.min(90,offset)))
    }
    for(const actor of [guest,partner]){
      if(actor.parentElement.matches('.rail')){
        railHomes.set(actor,actor.parentElement)
        stopTrack(actor.parentElement)
        actor.querySelector('i')?.remove()
        origins.set(actor,divider(actor))
      }
    }
    const home=divider(partner),source=divider(guest)
    if(partner.parentElement.matches('.rail')){
      marginVisit(home,guest,partner,source,box).then(visits).catch(interrupted)
      return
    }
    const width=home.clientWidth
    const gap=Math.min(21,56/width*100)
    const point=(x-home.getBoundingClientRect().left-12)*100/width
    const direction=point>44?-1:1
    const start=Math.min(100-26/width*100,Math.max(0,point))
    park(partner,home,start)
    park(guest,home,start+direction*gap*2)
    // Make room for the new pair on an already occupied divider.
    for(const actor of residents(home)){
      if(actor!==guest && actor!==partner && Math.min(Math.abs(pos(actor)-start),Math.abs(pos(actor)-pos(guest)))*width<3200){
        actor.style.left=openSpot(home,actor)+'%'
      }
    }
    pair(home,guest,partner,source===home?origins.get(guest):source).then(visits).catch(interrupted)
  }
  document.addEventListener('friendvisit',event=>introduce(event.detail.actor,event.detail.partner))

  for(const track of [main,...document.querySelectorAll('.rail,.trail')]){
    addTrack(track)
    if(track!==main)rhythm(track.firstElementChild)
    if(track.matches('.rail'))floatAlongRail(track).catch(interrupted)
    if(track.matches('.trail')){
      const actor=track.firstElementChild
      actor.style.left=random(8,82)+'%'
      actor.setAttribute('aria-hidden','true')
      origins.set(actor,track)
    }
  }
  visits().catch(interrupted)

}

// Change the object only when a character catches it.
const serve=document.querySelector('.serve')
let catches=0
serve.addEventListener('animationiteration',event=>{
  if(event.animationName!=='rally')return
  catches++
  const gift=catches>=3 && Math.random()<.38
  serve.classList.toggle('special',gift)
  if(gift)catches=0
})

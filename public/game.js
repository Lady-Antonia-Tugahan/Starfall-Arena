'use strict';
const $=id=>document.getElementById(id);
const canvas=$('field');
const gl=canvas.getContext('webgl',{alpha:false,antialias:true});
let rendererError='';
let program, buffer, position, color, resolution;
if(!gl) rendererError='WebGL is unavailable. Enable graphics acceleration or try Chrome/Edge.';
else try {
  function shader(kind,source){const s=gl.createShader(kind);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;}
  program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec2 a_position; attribute vec4 a_color; uniform vec2 u_resolution; varying vec4 v_color; void main(){vec2 p=a_position/u_resolution*2.0-1.0;gl_Position=vec4(p.x,-p.y,0.0,1.0);v_color=a_color;}'));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float; varying vec4 v_color; void main(){gl_FragColor=v_color;}'));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  position=gl.getAttribLocation(program,'a_position');color=gl.getAttribLocation(program,'a_color');resolution=gl.getUniformLocation(program,'u_resolution');
  gl.enableVertexAttribArray(position);gl.enableVertexAttribArray(color);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,24,0);gl.vertexAttribPointer(color,4,gl.FLOAT,false,24,8);
  gl.uniform2f(resolution,960,600);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  $('renderer').textContent='WebGL active';
}catch(e){rendererError='WebGL initialization failed: '+e.message;}
if(rendererError){$('joinError').textContent=rendererError;$('joinButton').disabled=true;}

let session=null,state=null,stream=null,connected=false,heartbeat=null,requestBusy=false,lastInput='',lastSent=0,dashQueued=false;
let chatHistory=[],chatInitialized=false,unreadCount=0;
const keys=new Set(), display=new Map(), nameLabels=new Map();
const stars=Array.from({length:100},(_,i)=>({x:(i*137.391+57)%960,y:(i*89.223+29)%600,r:i%5===0?1.4:.7,a:.12+(i%7)*.05}));
let verts=[];
function vertex(x,y,c){verts.push(x,y,...c);}
function tri(a,b,c,col){vertex(...a,col);vertex(...b,col);vertex(...c,col);}
function rect(x,y,w,h,c){tri([x,y],[x+w,y],[x+w,y+h],c);tri([x,y],[x+w,y+h],[x,y+h],c);}
function circle(x,y,r,c,n=20){for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;tri([x,y],[x+Math.cos(a)*r,y+Math.sin(a)*r],[x+Math.cos(b)*r,y+Math.sin(b)*r],c);}}
function ring(x,y,r,w,c,n=24){for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;const pt=(q,rr)=>[x+Math.cos(q)*rr,y+Math.sin(q)*rr];tri(pt(a,r),pt(b,r),pt(a,r-w),c);tri(pt(b,r),pt(b,r-w),pt(a,r-w),c);}}
function diamond(x,y,r,c){tri([x,y-r],[x+r*.72,y],[x,y+r],c);tri([x,y-r],[x,y+r],[x-r*.72,y],c);}
function rgb(hex,a=1){return [parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255,a];}
function draw(t){
  requestAnimationFrame(draw);if(!gl||rendererError||!state||$('play').hidden)return;
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  gl.viewport(0,0,w,h);gl.clearColor(.033,.055,.105,1);gl.clear(gl.COLOR_BUFFER_BIT);verts=[];
  // Layered glows and a quiet procedural starfield are rendered with WebGL geometry.
  for(let i=0;i<8;i++)circle(125+i*105,80+Math.sin(i*.9)*95,120,[.12,.15,.35,.022],25);
  for(let x=0;x<960;x+=48)rect(x,0,1,600,[.16,.28,.40,.22]);
  for(let y=0;y<600;y+=48)rect(0,y,960,1,[.16,.28,.40,.22]);
  for(const s of stars)circle(s.x,s.y,s.r,[.66,.84,1,s.a*(.7+.3*Math.sin(t/1000+s.x))],6);
  if(state.finalRush){rect(0,0,960,4,[1,.49,.25,.8]);rect(0,596,960,4,[1,.49,.25,.8]);rect(0,0,4,600,[1,.49,.25,.8]);rect(956,0,4,600,[1,.49,.25,.8]);}
  for(const portal of state.portals||[]){circle(portal.x,portal.y,28,[.62,.34,1,.15]);ring(portal.x,portal.y,24+Math.sin(t/130)*3,3,[.76,.45,1,.85]);ring(portal.x,portal.y,15,2,[.55,.92,1,.9]);}
  for(const g of state.gems){
    const base=g.value===10?[.25,1,.93]:g.value===3?[.77,.4,1]:[1,.73,.23],pulse=1+Math.sin(t/350+g.x)*.12,r=g.value===10?21:g.value===3?15:11;
    circle(g.x,g.y,r*1.8*pulse,[...base,.08]);circle(g.x,g.y,r*1.25*pulse,[...base,.17]);diamond(g.x,g.y,r*pulse,[...base,1]);diamond(g.x-1,g.y-2,r*.45*pulse,[1,.96,.95,1]);if(g.value===10)ring(g.x,g.y,29,2,[...base,.85]);
  }
  for(const item of state.powers||[]){const c=item.type==='shield'?[.23,1,.6]:[.28,.75,1],pulse=1+Math.sin(t/190)*.08;circle(item.x,item.y,24,[...c,.1]);ring(item.x,item.y,18*pulse,2,[...c,.9]);if(item.type==='shield'){const x=item.x,y=item.y;tri([x-9,y-8],[x+9,y-8],[x,y+12],[...c,.95]);tri([x-6,y-5],[x+6,y-5],[x,y+7],[.06,.23,.18,1]);}else{diamond(item.x-5,item.y,9,[...c,1]);diamond(item.x+5,item.y,9,[.8,.96,1,1]);}}
  for(const c of state.comets||[]){const a=Math.atan2(c.vy,c.vx),x=c.x,y=c.y,r=c.radius;circle(x,y,r+10,[1,.2,.12,.09]);circle(x,y,r+4,[1,.23,.12,.25]);tri([x-Math.sin(a)*r,y+Math.cos(a)*r],[x-Math.cos(a)*r*3.3,y-Math.sin(a)*r*3.3],[x+Math.sin(a)*r,y-Math.cos(a)*r],[1,.32,.12,.42]);circle(x,y,r,[.78,.23,.17,1],7);circle(x-4,y-5,r*.54,[1,.55,.33,1],6);circle(x+5,y+4,r*.23,[.4,.09,.08,1],6);}
  for(const b of state.bullets||[]){const a=Math.atan2(b.vy,b.vx),dx=Math.cos(a),dy=Math.sin(a),c=rgb(b.color);circle(b.x,b.y,7,[...c.slice(0,3),.22],8);tri([b.x+dx*8,b.y+dy*8],[b.x-dx*11-dy*3,b.y-dy*11+dx*3],[b.x-dx*11+dy*3,b.y-dy*11-dx*3],c);circle(b.x,b.y,2.8,[1,1,1,1],8);}
  for(const p of state.players){
    const label=nameLabels.get(p.id);if(p.hp<=0){if(label)label.hidden=true;display.delete(p.id);continue;}if(label)label.hidden=false;
    let d=display.get(p.id);if(!d||Math.hypot(p.x-d.x,p.y-d.y)>250){d={x:p.x,y:p.y,angle:p.angle};display.set(p.id,d);}d.x+=(p.x-d.x)*.33;d.y+=(p.y-d.y)*.33;d.angle+=Math.atan2(Math.sin(p.angle-d.angle),Math.cos(p.angle-d.angle))*.3;
    const cr=rgb(p.color),x=d.x,y=d.y,a=d.angle,pt=(xx,yy)=>[x+Math.cos(a)*xx-Math.sin(a)*yy,y+Math.sin(a)*xx+Math.cos(a)*yy];
    circle(x,y,28,[...cr.slice(0,3),.07]);circle(x,y,20,[...cr.slice(0,3),.13]);if(p.id===session?.id)ring(x,y,20,1.8,[...cr.slice(0,3),.8]);
    if(p.team)ring(x,y,25,2,p.team==='blue'?[.25,.62,1,.9]:[1,.25,.38,.9]);if(p.shield>0)ring(x,y,30,3,[.25,1,.6,.95]);if(p.double>0)ring(x,y,34,2,[.42,.68,1,.9]);if(p.stunned)ring(x,y,36,2,[1,.25,.2,.85]);if(p.invulnerable)ring(x,y,38,1,[.85,.95,1,.45]);
    tri(pt(-10,-5),pt(-(p.dashing?57:23)-Math.sin(t/90)*3,0),pt(-10,5),[...cr.slice(0,3),.48]);
    if(p.shape==='interceptor'){tri(pt(21,0),pt(-14,-13),pt(-6,0),cr);tri(pt(21,0),pt(-6,0),pt(-14,13),cr);tri(pt(15,0),pt(-12,-5),pt(-12,5),[.82,.94,1,.9]);}
    else if(p.shape==='guardian'){tri(pt(16,0),pt(2,-14),pt(-15,-10),cr);tri(pt(16,0),pt(-15,-10),pt(-15,10),cr);tri(pt(16,0),pt(-15,10),pt(2,14),cr);tri(pt(9,0),pt(-5,-6),pt(-5,6),[.92,.98,1,.9]);}
    else{tri(pt(18,0),pt(-12,-12),pt(-7,0),cr);tri(pt(18,0),pt(-7,0),pt(-12,12),cr);tri(pt(9,0),pt(-5,-4),pt(-5,4),[.92,.98,1,.9]);}
    rect(x-15,y-30,30,3,[.15,.22,.30,1]);rect(x-15,y-30,30*p.hp/100,3,[p.hp>50?.25:1,p.hp>50?.93:.40,.55,1]);if(label){label.style.left=(x/960*100)+'%';label.style.top=(y/600*100)+'%';}
  }
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
}
requestAnimationFrame(draw);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();rendererError='Graphics context lost. Reload and rejoin.';showPlayError(rendererError);});
async function api(route,data){const r=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const b=await r.json();if(!r.ok){const e=Error(b.error||'Request failed');e.status=r.status;throw e;}return b;}
function auth(data={}){return {code:session.code,id:session.id,token:session.token,...data};}
function status(ok,label){if(connected===ok&&$('connection').textContent.trim()===label)return;connected=ok;$('connection').classList.toggle('online',ok);$('connection').innerHTML='<i></i> '+label;$('miniStatus').classList.toggle('online',ok);$('miniStatus').textContent=ok?'Live':label;}
function showPlayError(message=''){const error=$('playError');error.textContent=message;error.hidden=!message;}
function stopControls(){keys.clear();dashQueued=false;sendInput();}
function closeDrawers(focus=false){$('detailsPanel').hidden=true;$('chatPanel').hidden=true;$('detailsToggle').setAttribute('aria-expanded','false');$('chatToggle').setAttribute('aria-expanded','false');if(focus)canvas.focus({preventScroll:true});}
function updateUnread(){$('unread').hidden=!unreadCount;$('unread').textContent=unreadCount>99?'99+':String(unreadCount);}
function openChat(){closeDrawers();$('chatPanel').hidden=false;$('chatToggle').setAttribute('aria-expanded','true');unreadCount=0;updateUnread();$('chatLog').scrollTop=$('chatLog').scrollHeight;stopControls();$('chatInput').focus();}
function renderChat(messages){
  const previous=new Set(chatHistory.map(m=>m.id));
  if(chatInitialized&&$('chatPanel').hidden){unreadCount+=messages.filter(m=>!previous.has(m.id)&&m.playerId!==session?.id).length;updateUnread();}
  chatInitialized=true;chatHistory=messages;
  const log=$('chatLog'),atBottom=log.scrollHeight-log.scrollTop-log.clientHeight<45,oldTop=log.scrollTop;
  if(!messages.length){const empty=document.createElement('p');empty.className='chat-empty';empty.textContent='No messages yet. Say hello!';log.replaceChildren(empty);return;}
  log.replaceChildren(...messages.map(m=>{const item=document.createElement('div');item.className='chat-message'+(m.playerId===session?.id?' mine':'');const meta=document.createElement('div');meta.className='chat-meta';const name=document.createElement('strong');name.textContent=m.name+(m.playerId===session?.id?' (you)':'');name.style.color=m.color;const time=document.createElement('time');time.textContent=new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});const text=document.createElement('p');text.textContent=m.text;meta.append(name,time);item.append(meta,text);return item;}));
  log.scrollTop=atBottom?log.scrollHeight:oldTop;
}
$('chatToggle').addEventListener('click',()=>{$('chatPanel').hidden?openChat():closeDrawers(true);});
$('chatClose').addEventListener('click',()=>closeDrawers(true));
$('detailsToggle').addEventListener('click',()=>{const open=$('detailsPanel').hidden;closeDrawers(!open);if(open){$('detailsPanel').hidden=false;$('detailsToggle').setAttribute('aria-expanded','true');}});
$('detailsClose').addEventListener('click',()=>closeDrawers(true));
$('chatInput').addEventListener('focus',stopControls);
$('chatForm').addEventListener('submit',async e=>{e.preventDefault();if(!session)return;const text=$('chatInput').value.trim();if(!text)return;$('chatSend').disabled=true;$('chatError').textContent='';try{await api('/api/chat',auth({text}));$('chatInput').value='';$('chatLog').scrollTop=$('chatLog').scrollHeight;}catch(err){$('chatError').textContent=err.message;}finally{$('chatSend').disabled=false;$('chatInput').focus();}});
function fullElement(){return document.fullscreenElement||document.webkitFullscreenElement;}
async function toggleFullscreen(){try{if(fullElement()){if(document.exitFullscreen)await document.exitFullscreen();else document.webkitExitFullscreen?.();}else{const p=$('play');if(p.requestFullscreen)await p.requestFullscreen();else if(p.webkitRequestFullscreen)p.webkitRequestFullscreen();else showPlayError('Use your browser’s full-screen option.');}}catch{showPlayError('Full screen unavailable. Use your browser’s full-screen option.');}}
$('fullscreen').addEventListener('click',toggleFullscreen);
function fullscreenLabel(){$('fullscreen').textContent=fullElement()?'Exit full screen':'Full screen';}
document.addEventListener('fullscreenchange',fullscreenLabel);document.addEventListener('webkitfullscreenchange',fullscreenLabel);
function typing(e){return !!e.target?.closest?.('input,textarea,select,[contenteditable=true]');}
const events={shower:'Crystal shower — bonus crystals in the arena',jackpot:'Nova crystal — worth 10 points',wormhole:'Wormholes open — enter a portal to teleport'};
let lastUI='',settingsKey='';
function update(s){
  if(state?.phase!==s.phase){display.clear();if(s.phase==='running'&&!$('detailsPanel').hidden)closeDrawers();}state=s;const me=s.players.find(p=>p.id===session.id);if(!me)return;
  const ids=new Set(s.players.map(p=>p.id));for(const [id,l] of nameLabels)if(!ids.has(id)){l.remove();nameLabels.delete(id);display.delete(id);}
  for(const p of s.players){if(!nameLabels.has(p.id)){const l=document.createElement('div');l.className='player-label';$('labels').append(l);nameLabels.set(p.id,l);}const l=nameLabels.get(p.id);l.textContent=p.name+(p.id===session.id?' (you)':'');l.style.color=p.color;}
  const sec=Math.ceil(s.remaining/1000);$('timer').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
  $('modeLabel').textContent=s.mode==='team'?'TEAM BATTLE':'CRYSTAL RUSH';$('myScore').textContent=me.score;
  $('teamBoard').hidden=s.mode!=='team';$('blueScore').textContent=s.teams.find(t=>t.team==='blue')?.score||0;$('redScore').textContent=s.teams.find(t=>t.team==='red')?.score||0;
  $('healthStatus').textContent=me.hp+' / 100';$('healthFill').style.width=me.hp+'%';$('dashStatus').textContent=me.dashCooldown?(me.dashCooldown/1000).toFixed(1)+'s':'Ready';$('dashFill').style.width=(100*(1-Math.min(4000,me.dashCooldown)/4000))+'%';
  $('shieldStatus').textContent=me.shield>0?Math.ceil(me.shield/1000)+'s':'None';$('boostStatus').textContent=(me.double>0?(s.finalRush?'4×':'2×'):(s.finalRush?'2×':'1×'))+(me.double>0?' · '+Math.ceil(me.double/1000)+'s':'');
  $('rush').hidden=!s.finalRush;$('eventBanner').hidden=!s.arenaEvent;$('eventBanner').textContent=events[s.arenaEvent]||'';
  $('respawnOverlay').hidden=!(s.phase==='running'&&me.hp===0);$('respawnText').textContent='Respawning in '+Math.ceil(me.respawn/1000)+'s';
  for(const key of ['kills','deaths','crystals','ramPoints'])$(key).textContent=me[key];$('accuracy').textContent=(me.shots?Math.round(me.hits/me.shots*100):0)+'%';
  const eventKey=(s.feed||[]).map(e=>e.id).join(',');if($('feed').dataset.key!==eventKey){$('feed').dataset.key=eventKey;$('feed').replaceChildren(...(s.feed?.length?s.feed.map(e=>Object.assign(document.createElement('p'),{textContent:e.text})):[Object.assign(document.createElement('p'),{textContent:'No events yet.'})]));}
  const sorted=[...s.players].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));$('leaderPeek').textContent=['lobby','finished'].includes(s.phase)?s.players.filter(p=>p.ready).length+'/'+s.players.length+' ready':('Lead: '+(sorted[0]?.name||'—')+' '+(sorted[0]?.score||0));const uiKey=JSON.stringify([s.phase,s.host,s.mode,sorted.map(p=>[p.id,p.name,p.score,p.ready,p.team,p.kills])]);
  if(lastUI!==uiKey){lastUI=uiKey;$('count').textContent=s.players.length+'/8';$('leaderboard').replaceChildren(...sorted.map(p=>{const li=document.createElement('li');li.className='pilot';const dot=document.createElement('span');dot.className='dot';dot.style.background=p.color;const name=document.createElement('span');name.className='pilot-name';name.textContent=p.name+(p.id===session.id?' (you)':'')+(p.id===s.host?' ★':'');const sub=document.createElement('small');sub.textContent=['lobby','finished'].includes(s.phase)?(p.ready?'Ready':'Not ready'):(p.team?p.team.toUpperCase()+' · ':'')+p.kills+' eliminations';if(p.ready)sub.className='pilot-ready';name.append(sub);const score=document.createElement('strong');score.textContent=p.score;li.append(dot,name,score);return li;}));}
  const waiting=['lobby','finished'].includes(s.phase),host=s.host===session.id;
  $('overlay').hidden=s.phase==='running';$('settings').hidden=!(waiting&&host);$('lobbyActions').hidden=!waiting;$('start').hidden=!host;$('start').disabled=!s.players.every(p=>p.ready)||(s.mode==='team'&&s.players.length<2);$('ready').textContent=me.ready?'Unready':'Ready';
  const sk=s.mode+','+s.duration;if(sk!==settingsKey){settingsKey=sk;$('mode').value=s.mode;$('duration').value=String(s.duration);}
  if(s.phase==='lobby'){$('phaseTag').textContent='LOBBY';$('phaseTitle').textContent='Ready for launch?';$('phaseText').textContent='All pilots must select Ready. '+(host?'Choose the mode and start when everyone is ready.':'Waiting for the host.');$('start').textContent='Start round';}
  if(s.phase==='countdown'){$('phaseTag').textContent='LAUNCHING';$('phaseTitle').textContent=String(s.countdown||1);$('phaseText').textContent='Get ready to fly.';}
  if(s.phase==='finished'){$('phaseTag').textContent='ROUND COMPLETE';const result=s.result;if(result?.mode==='team'){const [b,r]=result.teams;$('phaseTitle').textContent=result.winners.length===2?'Tie game!':result.winners[0]+' team wins!';$('phaseText').textContent='Blue '+b.score+' · Red '+r.score+' points. Ready up to play again.';}else{const winners=result?.winners||[];$('phaseTitle').textContent=winners.length===1?winners[0]+' wins!':'Tie game!';$('phaseText').textContent=winners.join(', ')+' · '+(result?.rankings[0]?.score||0)+' points. Ready up to play again.';}$('start').textContent='Play again';}
}
function connect(){const current=session;stream=new EventSource('/events?'+new URLSearchParams(auth()));stream.onopen=()=>{if(session===current)status(true,'Live connection');};stream.onmessage=e=>{if(session===current){status(true,'Live connection');update(JSON.parse(e.data));}};stream.addEventListener('chat',e=>{if(session===current)renderChat(JSON.parse(e.data));});stream.onerror=()=>{if(session===current)status(false,'Reconnecting…');};heartbeat=setInterval(sendInput,100);}
$('joinForm').addEventListener('submit',async e=>{e.preventDefault();$('joinError').textContent='';$('joinButton').disabled=true;try{const shape=document.querySelector('input[name="shape"]:checked').value;session=await api('/api/join',{name:$('name').value,code:$('code').value,shape});$('roomCode').textContent=session.code;$('entry').hidden=true;$('play').hidden=false;document.body.classList.add('playing');chatHistory=[];chatInitialized=false;unreadCount=0;updateUnread();closeDrawers();$('copy').textContent=['localhost','127.0.0.1','[::1]'].includes(location.hostname)?'Copy code':'Invite';lastUI='';settingsKey='';update(session.state);connect();}catch(e){$('joinError').textContent=e.message;}finally{$('joinButton').disabled=!!rendererError;}});
const inviteCode=new URLSearchParams(location.search).get('room');if(inviteCode&&/^[A-F0-9]{6}$/i.test(inviteCode))$('code').value=inviteCode.toUpperCase();
const valid=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','j']);
function vector(){return {dx:Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),dy:Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup')),shoot:keys.has('j')};}
async function sendInput(){if(!session||requestBusy)return;const v=vector(),sig=v.dx+','+v.dy+','+v.shoot,now=Date.now();if(!dashQueued&&sig===lastInput&&now-lastSent<700)return;const current=session;requestBusy=true;lastInput=sig;lastSent=now;const dash=dashQueued;dashQueued=false;try{await api('/api/input',auth({...v,dash}));}catch(e){if(current===session){if(e.status===401)reset('Session expired. Please join again.');else status(false,'Reconnecting…');}}finally{requestBusy=false;}}
window.addEventListener('keydown',e=>{
  if(!session)return;
  if(e.key==='Escape'&&(!$('chatPanel').hidden||!$('detailsPanel').hidden)){e.preventDefault();closeDrawers(true);return;}
  if(typing(e))return;
  if(e.key==='Enter'&&(state?.phase==='running'||!e.target?.closest?.('button'))){e.preventDefault();openChat();return;}
  if(state?.phase!=='running')return;
  if(e.code==='Space'){e.preventDefault();if(!e.repeat){dashQueued=true;sendInput();}return;}
  const k=e.key.toLowerCase();if(valid.has(k)){e.preventDefault();keys.add(k);sendInput();}
});
window.addEventListener('keyup',e=>{if(valid.has(e.key.toLowerCase())){keys.delete(e.key.toLowerCase());sendInput();}});
window.addEventListener('blur',()=>{keys.clear();dashQueued=false;sendInput();});document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();dashQueued=false;sendInput();}});
async function action(route,data={}){if(!session)return;showPlayError();try{await api(route,auth(data));}catch(e){showPlayError(e.message);}}
$('ready').addEventListener('click',()=>action('/api/ready',{ready:!state.players.find(p=>p.id===session.id).ready}));$('saveSettings').addEventListener('click',()=>action('/api/settings',{mode:$('mode').value,duration:Number($('duration').value)}));$('start').addEventListener('click',()=>action('/api/start'));
$('copy').addEventListener('click',async()=>{if(!session)return;const local=['localhost','127.0.0.1','[::1]'].includes(location.hostname);const invite=location.origin+'/?room='+encodeURIComponent(session.code);try{await navigator.clipboard.writeText(local?session.code:invite);$('copy').textContent='Copied';setTimeout(()=>$('copy').textContent=local?'Copy code':'Invite',1200);}catch{showPlayError('Copy the visible room code manually and share the server URL.');}});
function reset(msg=''){if(stream)stream.close();clearInterval(heartbeat);stream=null;session=null;state=null;dashQueued=false;keys.clear();display.clear();nameLabels.clear();$('labels').replaceChildren();lastInput='';lastSent=0;$('play').hidden=true;$('entry').hidden=false;document.body.classList.remove('playing');closeDrawers();chatHistory=[];chatInitialized=false;unreadCount=0;updateUnread();$('chatInput').value='';$('chatError').textContent='';$('joinError').textContent=msg;showPlayError();status(false,'Not connected');if(fullElement())toggleFullscreen();}
$('leave').addEventListener('click',async()=>{if(session){const data=auth();reset();try{await api('/api/leave',data);}catch{}}});window.addEventListener('pagehide',()=>{if(session)navigator.sendBeacon('/api/leave',new Blob([JSON.stringify(auth())],{type:'application/json'}));});

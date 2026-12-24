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

let session=null,state=null,stream=null,connected=false,heartbeat=null,requestBusy=false,lastInput='',lastSent=0;
const keys=new Set(), display=new Map(), nameLabels=new Map();
const stars=Array.from({length:100},(_,i)=>({x:(i*137.391+57)%960,y:(i*89.223+29)%600,r:i%5===0?1.4:.7,a:.12+(i%7)*.05}));
let verts=[];
function vertex(x,y,c){verts.push(x,y,...c);}
function tri(a,b,c,col){vertex(...a,col);vertex(...b,col);vertex(...c,col);}
function rect(x,y,w,h,c){tri([x,y],[x+w,y],[x+w,y+h],c);tri([x,y],[x+w,y+h],[x,y+h],c);}
function circle(x,y,r,c,n=20){for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;tri([x,y],[x+Math.cos(a)*r,y+Math.sin(a)*r],[x+Math.cos(b)*r,y+Math.sin(b)*r],c);}}
function diamond(x,y,r,c){tri([x,y-r],[x+r*.72,y],[x,y+r],c);tri([x,y-r],[x,y+r],[x-r*.72,y],c);}
function rgb(hex,a=1){return [parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255,a];}
function draw(t){
  requestAnimationFrame(draw);if(!gl||rendererError||!state||$('play').hidden)return;
  const dpr=Math.min(devicePixelRatio||1,2),w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.clearColor(.035,.065,.105,1);gl.clear(gl.COLOR_BUFFER_BIT);verts=[];
  for(let x=0;x<960;x+=48)rect(x,0,1,600,[.16,.28,.40,.28]);
  for(let y=0;y<600;y+=48)rect(0,y,960,1,[.16,.28,.40,.28]);
  for(const s of stars)circle(s.x,s.y,s.r,[.66,.84,1,s.a],6);
  for(const g of state.gems){
    const pulse=1+Math.sin(t/350+g.x)*.12;circle(g.x,g.y,21*pulse,[1,.75,.25,.05]);circle(g.x,g.y,14*pulse,[1,.75,.25,.13]);
    diamond(g.x,g.y,11*pulse,[1,.73,.23,1]);diamond(g.x-1,g.y-2,5*pulse,[1,.96,.7,1]);
  }
  for(const p of state.players){
    let d=display.get(p.id);if(!d){d={x:p.x,y:p.y,angle:p.angle};display.set(p.id,d);}
    d.x+=(p.x-d.x)*.24;d.y+=(p.y-d.y)*.24;let da=Math.atan2(Math.sin(p.angle-d.angle),Math.cos(p.angle-d.angle));d.angle+=da*.3;
    const cr=rgb(p.color),x=d.x,y=d.y,a=d.angle;
    circle(x,y,28,[...cr.slice(0,3),.07]);circle(x,y,20,[...cr.slice(0,3),.13]);
    if(p.id===session?.id){circle(x,y,19,[...cr.slice(0,3),.35]);circle(x,y,16,[.05,.10,.16,1]);}
    const pt=(xx,yy)=>[x+Math.cos(a)*xx-Math.sin(a)*yy,y+Math.sin(a)*xx+Math.cos(a)*yy];
    tri(pt(-10,-5),pt(-23-Math.sin(t/90)*3,0),pt(-10,5),[...cr.slice(0,3),.48]);
    tri(pt(18,0),pt(-12,-12),pt(-7,0),cr);tri(pt(18,0),pt(-7,0),pt(-12,12),cr);
    tri(pt(9,0),pt(-5,-4),pt(-5,4),[.92,.98,1,.9]);
    const label=nameLabels.get(p.id);if(label){label.style.left=(x/960*100)+'%';label.style.top=(y/600*100)+'%';}
  }
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
}
requestAnimationFrame(draw);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();rendererError='Graphics context lost. Reload the page and rejoin.';$('playError').textContent=rendererError;});

async function api(route,data){const r=await fetch(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const b=await r.json();if(!r.ok){const e=Error(b.error||'Request failed');e.status=r.status;throw e;}return b;}
function auth(data={}){return {code:session.code,id:session.id,token:session.token,...data};}
function status(ok,label){connected=ok;$('connection').classList.toggle('online',ok);$('connection').innerHTML='<i></i> '+label;}
let lastUI='';
function update(s){
  const phaseChanged=state?.phase!==s.phase;
  state=s;
  if(phaseChanged)display.clear();
  const live=new Set(s.players.map(p=>p.id));
  for(const [id,l] of nameLabels)if(!live.has(id)){l.remove();nameLabels.delete(id);display.delete(id);}
  for(const p of s.players){
    if(!nameLabels.has(p.id)){const l=document.createElement('div');l.className='player-label';$('labels').append(l);nameLabels.set(p.id,l);}
    const l=nameLabels.get(p.id);l.textContent=p.name+(p.id===session.id?' (you)':'');l.style.color=p.color;
  }
  const seconds=Math.ceil(s.remaining/1000);$('timer').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  $('myScore').textContent=s.players.find(p=>p.id===session.id)?.score||0;
  const sorted=[...s.players].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
  const uiKey=JSON.stringify([s.phase,s.host,sorted.map(p=>[p.id,p.name,p.score])]);
  if(uiKey===lastUI)return;lastUI=uiKey;
  $('count').textContent=s.players.length+'/8';
  $('leaderboard').replaceChildren(...sorted.map(p=>{const li=document.createElement('li');li.className='pilot';
    const dot=document.createElement('span');dot.className='dot';dot.style.background=p.color;
    const name=document.createElement('span');name.className='pilot-name';name.textContent=p.name+(p.id===session.id?' (you)':'')+(p.id===s.host?' ★':'');
    const score=document.createElement('strong');score.textContent=p.score;li.append(dot,name,score);return li;}));
  $('overlay').hidden=s.phase==='running';const host=s.host===session.id;
  $('start').hidden=!host;$('start').disabled=false;
  if(s.phase==='lobby'){$('phaseTag').textContent='LOBBY';$('phaseTitle').textContent='Awaiting pilots';$('phaseText').textContent=host?'Share the room code, then start when everyone is ready.':'Waiting for the host to start the round.';$('start').textContent='Start round';}
  if(s.phase==='finished'){
    const winners=sorted.filter(p=>p.score===sorted[0]?.score);
    $('phaseTag').textContent='ROUND COMPLETE';$('phaseTitle').textContent=winners.length===1?winners[0].name+' wins!':'Tie game!';
    $('phaseText').textContent=winners.map(p=>p.name).join(', ')+' · '+(sorted[0]?.score||0)+' crystals. '+(host?'Start another round whenever ready.':'Waiting for the host.');
    $('start').textContent='Play again';
  }
}
function connect(){
  const params=new URLSearchParams(auth());stream=new EventSource('/events?'+params);
  stream.onopen=()=>status(true,'Live connection');
  stream.onmessage=e=>{status(true,'Live connection');update(JSON.parse(e.data));};
  stream.onerror=()=>status(false,'Reconnecting…');
  heartbeat=setInterval(sendInput,100);
}
$('joinForm').addEventListener('submit',async e=>{
  e.preventDefault();$('joinError').textContent='';$('joinButton').disabled=true;
  try{
    session=await api('/api/join',{name:$('name').value,code:$('code').value});
    $('roomCode').textContent=session.code;$('entry').hidden=true;$('play').hidden=false;lastUI='';update(session.state);connect();
  }catch(e){$('joinError').textContent=e.message;}finally{$('joinButton').disabled=!!rendererError;}
});
const valid=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
function vector(){return {dx:Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft')),dy:Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'))};}
async function sendInput(){
  if(!session||requestBusy)return;const v=vector(),sig=v.dx+','+v.dy,now=Date.now();
  if(sig===lastInput&&now-lastSent<700)return;const current=session;requestBusy=true;lastInput=sig;lastSent=now;
  try{await api('/api/input',auth(v));}catch(e){if(current===session){if(e.status===401)reset('Session expired. Please join again.');else status(false,'Reconnecting…');}}finally{requestBusy=false;}
}
window.addEventListener('keydown',e=>{if(session&&valid.has(e.key.toLowerCase())){e.preventDefault();keys.add(e.key.toLowerCase());sendInput();}});
window.addEventListener('keyup',e=>{if(valid.has(e.key.toLowerCase())){keys.delete(e.key.toLowerCase());sendInput();}});
window.addEventListener('blur',()=>{keys.clear();sendInput();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();sendInput();}});
$('start').addEventListener('click',async()=>{$('start').disabled=true;$('playError').textContent='';try{await api('/api/start',auth());}catch(e){$('playError').textContent=e.message;$('start').disabled=false;}});
$('copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(session.code);$('copy').textContent='Copied!';setTimeout(()=>$('copy').textContent='Copy code',1200);}catch{$('copy').textContent='Select code manually';}});
function reset(msg=''){
  if(stream)stream.close();clearInterval(heartbeat);stream=null;session=null;state=null;keys.clear();display.clear();nameLabels.clear();$('labels').replaceChildren();lastInput='';lastSent=0;
  $('play').hidden=true;$('entry').hidden=false;$('joinError').textContent=msg;$('playError').textContent='';status(false,'Not connected');
}
$('leave').addEventListener('click',async()=>{if(session){const data=auth();reset();try{await api('/api/leave',data);}catch{}}});
window.addEventListener('pagehide',()=>{if(session){navigator.sendBeacon('/api/leave',new Blob([JSON.stringify(auth())],{type:'application/json'}));}});

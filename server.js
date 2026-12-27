'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os');
const M=require('./mechanics');
const WIDTH=960,HEIGHT=600,MAX_PLAYERS=8,TICK_MS=50,SPEED=235;
const colors=['#54e6ff','#ffbc66','#b9a0ff','#74ffae','#ff8ab8','#ffe36e','#9bc3ff','#ff957d'];
const shapes=['scout','interceptor','guardian'];
const rooms=new Map(),root=path.join(__dirname,'public');
const assets={'/':'index.html','/index.html':'index.html','/style.css':'style.css','/game.js':'game.js'};
const type={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const rand=(min,max)=>min+Math.random()*(max-min),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function roomCode(){let code;do{code=crypto.randomBytes(3).toString('hex').toUpperCase();}while(rooms.has(code));return code;}
function newRoom(){const r={code:roomCode(),players:new Map(),gems:[],powers:[],comets:[],bullets:[],portals:[],feed:[],chat:[],lastBroadcast:0,phase:'lobby',host:null,mode:'crystal',duration:60,endAt:0,countdownAt:0,retired:{blue:0,red:0},arenaEvent:null,result:null,events:[],nextEvent:0,nextPower:0};rooms.set(r.code,r);return r;}
function addPlayer(room,name,shape){const id=crypto.randomUUID(),color=colors.find(c=>![...room.players.values()].some(p=>p.color===c));const p={id,token:crypto.randomBytes(24).toString('hex'),name,color,shape:shapes.includes(shape)?shape:'scout',team:null,ready:false,x:rand(60,900),y:rand(60,540),angle:-Math.PI/2,lastInput:0,lastSeen:Date.now(),lastChat:0,stream:null};M.resetRoundPilot(p);room.players.set(id,p);if(!room.host)room.host=id;return p;}
function removePlayer(room,p){if(room.mode==='team'&&p.team&&(room.phase==='running'||room.phase==='finished'))room.retired[p.team]+=p.score;if(p.stream){const stream=p.stream;p.stream=null;stream.end();}room.players.delete(p.id);if(room.host===p.id)room.host=room.players.keys().next().value||null;if(!room.players.size)rooms.delete(room.code);}
function snapshot(r){const now=Date.now();return {code:r.code,phase:r.phase,host:r.host,mode:r.mode,duration:r.duration,width:WIDTH,height:HEIGHT,remaining:r.phase==='running'?Math.max(0,r.endAt-now):r.phase==='finished'?0:r.duration*1000,countdown:r.phase==='countdown'?Math.max(0,Math.ceil((r.countdownAt-now)/1000)):0,teams:M.teamTotals(r),result:r.result,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,color:p.color,shape:p.shape,team:p.team,ready:p.ready,x:p.x,y:p.y,angle:p.angle,score:p.score,hp:p.hp,kills:p.kills,deaths:p.deaths,crystals:p.crystals,ramPoints:p.ramPoints,shots:p.shots,hits:p.hits,respawn:Math.max(0,p.respawnAt-now),invulnerable:p.invulnerableUntil>now,dashCooldown:Math.max(0,p.dashReady-now),dashing:p.dashUntil>now,shield:Math.max(0,p.shieldUntil-now),double:Math.max(0,p.doubleUntil-now),stunned:p.stunUntil>now})),gems:r.gems,powers:r.powers,comets:r.comets,bullets:r.bullets.map(({id,x,y,vx,vy,color})=>({id,x,y,vx,vy,color})),portals:r.portals,feed:r.feed,arenaEvent:r.arenaEvent?.kind||null,finalRush:r.phase==='running'&&r.endAt-now<=15000};}
function broadcast(r){r.lastBroadcast=Date.now();const msg='data: '+JSON.stringify(snapshot(r))+'\n\n';for(const p of r.players.values())if(p.stream&&!p.stream.destroyed&&!p.stream.writableEnded&&!p.stream.writableNeedDrain)p.stream.write(msg);}
function chatPacket(r){return 'event: chat\ndata: '+JSON.stringify(r.chat)+'\n\n';}
function broadcastChat(r){const data=chatPacket(r);for(const p of r.players.values())if(p.stream&&!p.stream.destroyed&&!p.stream.writableEnded)p.stream.write(data);}
function spawn(r,p,now,first=false,index=0){M.respawn(p,now);if(first&&r.mode==='team'){p.x=p.team==='blue'?110:850;p.y=90+index*110;p.angle=p.team==='blue'?0:Math.PI;}else if(first){const a=index*2*Math.PI/r.players.size;p.x=480+Math.cos(a)*326;p.y=300+Math.sin(a)*204;p.angle=a+Math.PI;}else{let x,y;for(let i=0;i<20;i++){x=rand(50,910);y=rand(50,550);if([...r.players.values()].every(q=>q===p||!M.alive(q)||Math.hypot(q.x-x,q.y-y)>95))break;}p.x=x;p.y=y;p.angle=rand(-Math.PI,Math.PI);}}
function itemAway(r,type='crystal'){let item;for(let i=0;i<20;i++){item=type==='crystal'?M.crystal():M.pickup(type);if([...r.players.values()].every(p=>!M.alive(p)||Math.hypot(item.x-p.x,item.y-p.y)>55))break;}return item;}
function startRound(r,now){r.phase='running';r.result=null;r.endAt=now+r.duration*1000;r.retired={blue:0,red:0};let blue=0,red=0;[...r.players.values()].forEach((p,i)=>{p.team=r.mode==='team'?(i%2?'red':'blue'):null;M.resetRoundPilot(p);spawn(r,p,now,true,p.team==='blue'?blue++:p.team==='red'?red++:i);p.ready=false;});r.gems=Array.from({length:14},()=>itemAway(r));r.powers=[itemAway(r,'shield'),itemAway(r,'double')];r.comets=M.comets();r.bullets=[];r.portals=[];r.feed=[];r.arenaEvent=null;r.events=['shower','jackpot','wormhole'];for(let i=r.events.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[r.events[i],r.events[j]]=[r.events[j],r.events[i]];}r.nextEvent=now+10000;r.nextPower=now+8000;broadcast(r);}
function tickRoom(r,now,dt){
  for(const p of r.players.values()){if(now-p.lastSeen>30000){removePlayer(r,p);continue;}if(now-p.lastInput>1600){p.dx=p.dy=0;p.shoot=false;}}
  if(!r.players.size)return;
  if(r.phase==='countdown'&&now>=r.countdownAt){if(r.mode==='team'&&r.players.size<2){r.phase='lobby';}else startRound(r,now);}
  if(r.phase==='running'){
    if(now>=r.endAt){r.result=M.finalResult(r);r.phase='finished';r.bullets=[];r.portals=[];r.arenaEvent=null;for(const p of r.players.values()){p.ready=false;p.shoot=false;}}
    else{
      if(r.arenaEvent&&now>=r.arenaEvent.until){r.gems=r.gems.filter(g=>!g.bonus);r.portals=[];r.arenaEvent=null;}
      if(r.events.length&&now>=r.nextEvent){M.triggerEvent(r,now,r.events.shift());r.nextEvent=now+15000;}
      M.moveComets(r.comets,dt);
      for(const p of r.players.values()){
        if(!M.alive(p)){if(now>=p.respawnAt)spawn(r,p,now);else continue;}
        const mag=Math.hypot(p.dx,p.dy);
        if(p.stunUntil<=now){if(p.dashUntil>now){p.x=clamp(p.x+p.dashX*620*dt,15,945);p.y=clamp(p.y+p.dashY*620*dt,15,585);}else if(mag>0){p.x=clamp(p.x+p.dx/mag*SPEED*dt,15,945);p.y=clamp(p.y+p.dy/mag*SPEED*dt,15,585);p.angle=Math.atan2(p.dy,p.dx);}}
        M.portal(r,p,now);
        if(p.shoot)M.fire(r,p,now);
        for(let i=r.gems.length-1;i>=0;i--){const g=r.gems[i];if(Math.hypot(p.x-g.x,p.y-g.y)<(g.value===10?32:25)){p.score+=M.points(p,g,r,now);p.crystals++;r.gems.splice(i,1);}}
        for(let i=r.powers.length-1;i>=0;i--){const item=r.powers[i];if(Math.hypot(p.x-item.x,p.y-item.y)<29){M.grantPower(r,p,item.type,now);r.powers.splice(i,1);}}
        for(const c of r.comets)M.cometHit(r,p,c,now);
      }
      M.moveBullets(r,dt,now);
      for(const p of r.players.values())for(const q of r.players.values())M.hit(r,p,q,now);
      while(r.gems.filter(g=>!g.bonus).length<14)r.gems.push(itemAway(r));
      if(now>=r.nextPower){for(const t of ['shield','double'])if(!r.powers.some(p=>p.type===t))r.powers.push(itemAway(r,t));r.nextPower=now+8000;}
    }
  }
  if(r.phase==='running'||r.phase==='countdown'||now-r.lastBroadcast>=1000)broadcast(r);
}
let lastTick=Date.now();const tick=setInterval(()=>{const now=Date.now(),dt=Math.min((now-lastTick)/1000,.1);lastTick=now;for(const r of rooms.values())tickRoom(r,now,dt);},TICK_MS);tick.unref();
function json(res,status,obj){if(!res.writableEnded){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}}
async function body(req){let data='';for await(const c of req){data+=c;if(data.length>8192)throw Error('Too large');}return JSON.parse(data||'{}');}
function authenticate(code,id,token){const room=rooms.get(code),p=room?.players.get(id);return p&&p.token===token?{room,p}:null;}
const server=http.createServer(async(req,res)=>{const url=new URL(req.url,'http://localhost');try{
  if(req.method==='GET'&&assets[url.pathname]){const file=path.join(root,assets[url.pathname]);res.writeHead(200,{'Content-Type':type[path.extname(file)],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});fs.createReadStream(file).pipe(res);return;}
  if(req.method==='GET'&&url.pathname==='/health')return json(res,200,{status:'ok',rooms:rooms.size,version:'4.0.0'});
  if(req.method==='GET'&&url.pathname==='/events'){const a=authenticate(url.searchParams.get('code'),url.searchParams.get('id'),url.searchParams.get('token'));if(!a)return json(res,401,{error:'Session not found. Please rejoin.'});const {room,p}=a;if(p.stream)p.stream.end();res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});res.flushHeaders();p.stream=res;p.lastSeen=Date.now();res.write('retry: 1000\n\n');res.write(chatPacket(room));broadcast(room);res.on('close',()=>{if(p.stream===res){p.stream=null;p.dx=p.dy=0;p.shoot=false;}});return;}
  if(req.method==='POST'&&url.pathname==='/api/join'){const b=await body(req),name=typeof b.name==='string'?b.name.trim().slice(0,20):'',code=typeof b.code==='string'?b.code.trim().toUpperCase():'';if(!name)return json(res,400,{error:'Enter a player name.'});let room;if(code){room=rooms.get(code);if(!room)return json(res,404,{error:'Room not found. Check the code.'});if(['running','countdown'].includes(room.phase))return json(res,409,{error:'Round in progress. Join after the round ends.'});}else{if(rooms.size>=100)return json(res,503,{error:'Server is full.'});room=newRoom();}if(room.players.size>=MAX_PLAYERS)return json(res,409,{error:'Room is full (8 players).'});const p=addPlayer(room,name,b.shape);broadcast(room);return json(res,200,{code:room.code,id:p.id,token:p.token,state:snapshot(room)});}
  if(req.method==='POST'&&['/api/input','/api/start','/api/leave','/api/ready','/api/settings','/api/chat'].includes(url.pathname)){
    const b=await body(req),a=authenticate(b.code,b.id,b.token);if(!a)return json(res,401,{error:'Session expired. Please rejoin.'});const {room,p}=a;p.lastSeen=Date.now();const waiting=['lobby','finished'].includes(room.phase);
    if(url.pathname==='/api/input'){p.dx=Number.isFinite(b.dx)?clamp(b.dx,-1,1):0;p.dy=Number.isFinite(b.dy)?clamp(b.dy,-1,1):0;p.shoot=b.shoot===true;p.lastInput=Date.now();if(b.dash===true&&room.phase==='running')M.dash(p,Date.now());}
    if(url.pathname==='/api/chat'){
      const text=typeof b.text==='string'?b.text.trim():'';
      if(!text||text.length>200)return json(res,400,{error:'Message must contain 1–200 characters.'});
      const now=Date.now();if(now-p.lastChat<750)return json(res,429,{error:'Please wait a moment before sending another message.'});
      p.lastChat=now;room.chat.push({id:crypto.randomUUID(),playerId:p.id,name:p.name,color:p.color,text,at:now});if(room.chat.length>40)room.chat.shift();
      broadcastChat(room);
    }
    if(url.pathname==='/api/ready'){if(!waiting)return json(res,409,{error:'Wait until the round ends.'});p.ready=b.ready===true;broadcast(room);}
    if(url.pathname==='/api/settings'){if(room.host!==p.id)return json(res,403,{error:'Only the host can change settings.'});if(!waiting)return json(res,409,{error:'Wait until the round ends.'});if(!['crystal','team'].includes(b.mode)||![60,90,120].includes(b.duration))return json(res,400,{error:'Invalid settings.'});room.mode=b.mode;room.duration=b.duration;for(const q of room.players.values())q.ready=false;broadcast(room);}
    if(url.pathname==='/api/start'){if(room.host!==p.id)return json(res,403,{error:'Only the room host can start.'});if(!waiting)return json(res,409,{error:'Round already started.'});if(room.mode==='team'&&room.players.size<2)return json(res,409,{error:'Team Battle needs two players.'});if(![...room.players.values()].every(q=>q.ready))return json(res,409,{error:'Every player must be ready.'});room.phase='countdown';room.countdownAt=Date.now()+3000;broadcast(room);}
    if(url.pathname==='/api/leave'){removePlayer(room,p);broadcast(room);}
    return json(res,200,{ok:true});
  }
  json(res,404,{error:'Not found'});
}catch(e){if(!res.headersSent)json(res,400,{error:'Invalid request.'});else res.end();}});
if(require.main===module){const port=Number(process.env.PORT||3000);server.listen(port,'0.0.0.0',()=>{console.log('\n  STARFALL ARENA — GALACTIC SHOWDOWN\n  Host: http://localhost:'+port);try{for(const nets of Object.values(os.networkInterfaces()))for(const n of nets||[])if(n.family==='IPv4'&&!n.internal)console.log('  LAN:  http://'+n.address+':'+port);}catch{console.log('  Check active IPv4 address.');}console.log('  Keep this window open. Press Ctrl+C to stop.\n');});}
module.exports={server};

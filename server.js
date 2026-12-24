'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const os = require('node:os');

const WIDTH = 960, HEIGHT = 600, MAX_PLAYERS = 8, ROUND_MS = 60000;
const TICK_MS = 50, SPEED = 235, PLAYER_RADIUS = 15, GEM_RADIUS = 10;
const colors = ['#54e6ff','#ffbc66','#b9a0ff','#74ffae','#ff8ab8','#ffe36e','#9bc3ff','#ff957d'];
const rooms = new Map();
const root = path.join(__dirname, 'public');
const assets = {'/':'index.html','/index.html':'index.html','/style.css':'style.css','/game.js':'game.js'};
const type = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8'};
const rand = (min,max) => min+Math.random()*(max-min);
const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
function gem() { return {id:crypto.randomUUID(),x:rand(35,WIDTH-35),y:rand(35,HEIGHT-35)}; }
function roomCode() {
  let code;
  do { code=crypto.randomBytes(3).toString('hex').toUpperCase(); } while(rooms.has(code));
  return code;
}
function newRoom() {
  const r={code:roomCode(),players:new Map(),gems:[],host:null,phase:'lobby',endAt:0,createdAt:Date.now()};
  rooms.set(r.code,r); return r;
}
function addPlayer(room,name) {
  const id=crypto.randomUUID();
  const color=colors.find(c=>![...room.players.values()].some(p=>p.color===c));
  const p={id,token:crypto.randomBytes(24).toString('hex'),name,color,
    x:rand(60,WIDTH-60),y:rand(60,HEIGHT-60),angle:-Math.PI/2,score:0,dx:0,dy:0,
    lastInput:0,lastSeen:Date.now(),stream:null};
  room.players.set(id,p); if(!room.host) room.host=id; return p;
}
function removePlayer(room,p) {
  if(p.stream) { const stream=p.stream; p.stream=null; stream.end(); }
  room.players.delete(p.id);
  if(room.host===p.id) room.host=room.players.keys().next().value || null;
  if(!room.players.size) rooms.delete(room.code);
}
function snapshot(room) {
  return {code:room.code,phase:room.phase,host:room.host,width:WIDTH,height:HEIGHT,
    remaining:room.phase==='running'?Math.max(0,room.endAt-Date.now()):room.phase==='lobby'?ROUND_MS:0,
    players:[...room.players.values()].map(({id,name,color,x,y,angle,score})=>({id,name,color,x,y,angle,score})),
    gems:room.gems};
}
function broadcast(room) {
  const msg='data: '+JSON.stringify(snapshot(room))+'\n\n';
  for(const p of room.players.values()) {
    if(p.stream && !p.stream.destroyed && !p.stream.writableEnded && !p.stream.writableNeedDrain) p.stream.write(msg);
  }
}
function startRound(room) {
  room.phase='running'; room.endAt=Date.now()+ROUND_MS;
  const list=[...room.players.values()];
  list.forEach((p,i)=>{ const a=2*Math.PI*i/list.length; p.x=WIDTH/2+Math.cos(a)*WIDTH*.34;
    p.y=HEIGHT/2+Math.sin(a)*HEIGHT*.34; p.angle=a+Math.PI; p.score=0;p.dx=0;p.dy=0; });
  room.gems=Array.from({length:14},gem); broadcast(room);
}
let lastTick=Date.now();
const tick=setInterval(()=>{
  const now=Date.now(),dt=Math.min((now-lastTick)/1000,.1); lastTick=now;
  for(const room of rooms.values()) {
    for(const p of room.players.values()) {
      if(now-p.lastSeen>15000) { removePlayer(room,p); continue; }
      if(now-p.lastInput>1600) p.dx=p.dy=0;
    }
    if(!room.players.size) continue;
    if(room.phase==='running') {
      if(now>=room.endAt) room.phase='finished';
      else {
        for(const p of room.players.values()) {
          const mag=Math.hypot(p.dx,p.dy);
          if(mag>0) { p.x=clamp(p.x+p.dx/mag*SPEED*dt,PLAYER_RADIUS,WIDTH-PLAYER_RADIUS);
            p.y=clamp(p.y+p.dy/mag*SPEED*dt,PLAYER_RADIUS,HEIGHT-PLAYER_RADIUS);
            p.angle=Math.atan2(p.dy,p.dx); }
          for(let i=room.gems.length-1;i>=0;i--) {
            const g=room.gems[i];
            if(Math.hypot(p.x-g.x,p.y-g.y)<PLAYER_RADIUS+GEM_RADIUS) { p.score++; room.gems.splice(i,1); }
          }
        }
        while(room.gems.length<14) room.gems.push(gem());
      }
    }
    broadcast(room);
  }
},TICK_MS);
tick.unref();

function json(res,status,obj) { if(!res.writableEnded) { res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj)); } }
async function body(req) {
  let data='';
  for await(const c of req) { data+=c;if(data.length>8192) throw new Error('Request too large'); }
  return JSON.parse(data||'{}');
}
function authenticate(code,id,token) { const room=rooms.get(code);const p=room?.players.get(id); return p&&p.token===token?{room,p}:null; }
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  try {
    if(req.method==='GET'&&assets[url.pathname]) {
      const file=path.join(root,assets[url.pathname]);
      res.writeHead(200,{'Content-Type':type[path.extname(file)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
      fs.createReadStream(file).pipe(res); return;
    }
    if(req.method==='GET'&&url.pathname==='/health') return json(res,200,{status:'ok',rooms:rooms.size});
    if(req.method==='GET'&&url.pathname==='/events') {
      const auth=authenticate(url.searchParams.get('code'),url.searchParams.get('id'),url.searchParams.get('token'));
      if(!auth) return json(res,401,{error:'Session not found. Please rejoin.'});
      const {room,p}=auth;
      if(p.stream) p.stream.end();
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'});
      res.flushHeaders(); p.stream=res; p.lastSeen=Date.now();
      res.write('retry: 1000\n\n');broadcast(room);
      res.on('close',()=>{if(p.stream===res){p.stream=null;p.dx=p.dy=0;}});
      return;
    }
    if(req.method==='POST'&&url.pathname==='/api/join') {
      const b=await body(req); const name=typeof b.name==='string'?b.name.trim().slice(0,20):'';
      if(!name) return json(res,400,{error:'Enter a player name.'});
      const code=typeof b.code==='string'?b.code.trim().toUpperCase():'';
      let room;
      if(code) { room=rooms.get(code);if(!room)return json(res,404,{error:'Room not found. Check the code.'}); }
      else { if(rooms.size>=100)return json(res,503,{error:'Server is full.'});room=newRoom(); }
      if(room.players.size>=MAX_PLAYERS)return json(res,409,{error:'Room is full (8 players).'});
      const p=addPlayer(room,name);broadcast(room);
      return json(res,200,{code:room.code,id:p.id,token:p.token,state:snapshot(room)});
    }
    if(req.method==='POST'&&['/api/input','/api/start','/api/leave'].includes(url.pathname)) {
      const b=await body(req);const auth=authenticate(b.code,b.id,b.token);
      if(!auth)return json(res,401,{error:'Session expired. Please rejoin.'});
      const {room,p}=auth;p.lastSeen=Date.now();
      if(url.pathname==='/api/input') {
        p.dx=Number.isFinite(b.dx)?clamp(b.dx,-1,1):0;p.dy=Number.isFinite(b.dy)?clamp(b.dy,-1,1):0;p.lastInput=Date.now();
      } else if(url.pathname==='/api/start') {
        if(room.host!==p.id)return json(res,403,{error:'Only the room host can start.'});
        if(room.phase==='running')return json(res,409,{error:'Round is already running.'});
        startRound(room);
      } else {removePlayer(room,p);broadcast(room);}
      return json(res,200,{ok:true});
    }
    json(res,404,{error:'Not found'});
  }catch(e){ if(!res.headersSent)json(res,400,{error:'Invalid request.'});else res.end(); }
});
if(require.main===module) {
  const port=Number(process.env.PORT||3000);
  server.listen(port,'0.0.0.0',()=>{
    console.log('\n  STARFALL ARENA — server running\n  Host: http://localhost:'+port);
    try { for(const nets of Object.values(os.networkInterfaces()))for(const n of nets||[])if(n.family==='IPv4'&&!n.internal)console.log('  LAN:  http://'+n.address+':'+port); } catch { console.log('  LAN: Check your computer’s active IPv4 address.'); }
    console.log('  Keep this window open. Press Ctrl+C to stop.\n');
  });
}
module.exports={server};

'use strict';
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {server}=require('../server');
let base;
before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;});
after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));});
async function post(path,data){const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:r.status,body:await r.json()};}
function auth(s,data={}){return {code:s.code,id:s.id,token:s.token,...data};}
async function getState(s,predicate=()=>true){
  const ctl=new AbortController(), timeout=setTimeout(()=>ctl.abort(),3000);
  try{
    const r=await fetch(base+'/events?'+new URLSearchParams(auth(s)),{signal:ctl.signal});assert.equal(r.status,200);
    const reader=r.body.getReader(),decoder=new TextDecoder();let buffer='';
    while(true){const {value,done}=await reader.read();if(done)throw Error('Stream closed');buffer+=decoder.decode(value,{stream:true});
      let index;while((index=buffer.indexOf('\n\n'))>=0){const msg=buffer.slice(0,index);buffer=buffer.slice(index+2);if(msg.startsWith('data: ')){const state=JSON.parse(msg.slice(6));if(predicate(state))return state;}}}
  }finally{clearTimeout(timeout);ctl.abort();}
}
test('serve page, validate rooms, synchronize start, movement and shared gems, enforce host, transfer host',async()=>{
  assert.equal((await fetch(base+'/')).status,200);
  assert.match(await (await fetch(base+'/game.js')).text(),/getContext\('webgl'/);
  assert.equal((await post('/api/join',{name:'',code:''})).status,400);
  assert.equal((await post('/api/join',{name:'No room',code:'ZZZZZZ'})).status,404);
  const a=(await post('/api/join',{name:'Mac pilot'})).body;
  const b=(await post('/api/join',{name:'Windows pilot',code:a.code})).body;
  assert.equal(a.code,b.code);
  assert.equal((await getState(a)).players.length,2);
  assert.equal((await post('/api/start',auth(b))).status,403);
  assert.equal((await post('/api/start',auth(a,{token:'wrong'}))).status,401);
  assert.equal((await post('/api/start',auth(a))).status,200);
  const one=await getState(a),two=await getState(b);
  assert.equal(one.phase,'running');assert.equal(two.phase,'running');assert.deepEqual(one.gems,two.gems);
  const old=one.players.find(p=>p.id===a.id);
  assert.equal((await post('/api/input',auth(a,{dx:-1,dy:0}))).status,200);
  const moved=await getState(b,s=>s.players.find(p=>p.id===a.id).x<old.x-20);
  assert.ok(moved.remaining<=one.remaining);
  assert.ok(moved.players.find(p=>p.id===a.id).x<old.x);
  // Navigate toward the closest shared crystal, then verify scoring on both clients.
  let current=await getState(a);
  const initialScore=current.players.find(p=>p.id===a.id).score;
  for(let attempts=0;attempts<25;attempts++){
    const pilot=current.players.find(p=>p.id===a.id);
    if(pilot.score>initialScore)break;
    const target=[...current.gems].sort((g,h)=>Math.hypot(g.x-pilot.x,g.y-pilot.y)-Math.hypot(h.x-pilot.x,h.y-pilot.y))[0];
    const dist=Math.hypot(target.x-pilot.x,target.y-pilot.y)||1;
    await post('/api/input',auth(a,{dx:(target.x-pilot.x)/dist,dy:(target.y-pilot.y)/dist}));
    await new Promise(r=>setTimeout(r,100));
    current=await getState(a);
  }
  await post('/api/input',auth(a,{dx:0,dy:0}));
  const scored=await getState(b,s=>s.players.find(p=>p.id===a.id).score>initialScore);
  assert.equal(scored.gems.length,14);
  assert.ok(scored.players.find(p=>p.id===a.id).score>initialScore);
  assert.equal((await post('/api/leave',auth(a))).status,200);
  const next=await getState(b);assert.equal(next.host,b.id);assert.equal(next.players.length,1);
  await post('/api/leave',auth(b));
});

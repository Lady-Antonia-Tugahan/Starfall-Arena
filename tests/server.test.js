'use strict';
const {test,before,after}=require('node:test'),assert=require('node:assert/strict'),{server}=require('../server');
let base;
before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;});
after(async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));});
async function post(path,data){const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});return {status:r.status,body:await r.json()};}
function auth(s,data={}){return {code:s.code,id:s.id,token:s.token,...data};}
async function getState(s,predicate=()=>true){
 const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),8000);
 try{const r=await fetch(base+'/events?'+new URLSearchParams(auth(s)),{signal:ctl.signal});assert.equal(r.status,200);
 const reader=r.body.getReader(),decoder=new TextDecoder();let buf='';
 while(true){const {value,done}=await reader.read();if(done)throw Error('Stream closed');buf+=decoder.decode(value,{stream:true});let i;while((i=buf.indexOf('\n\n'))>=0){const msg=buf.slice(0,i);buf=buf.slice(i+2);if(msg.startsWith('data: ')){const s=JSON.parse(msg.slice(6));if(predicate(s))return s;}}}}
 finally{clearTimeout(timeout);ctl.abort();}
}
test('two clients share authenticated ready-up, team settings, countdown, movement, shooting, and host transfer',async()=>{
 assert.equal((await fetch(base+'/')).status,200);
 assert.match(await (await fetch(base+'/game.js')).text(),/getContext\('webgl'/);
 assert.equal((await post('/api/join',{name:''})).status,400);
 assert.equal((await post('/api/join',{name:'Unknown',code:'ZZZZZZ'})).status,404);
 const a=(await post('/api/join',{name:'Mac pilot',shape:'guardian'})).body,b=(await post('/api/join',{name:'Windows pilot',code:a.code,shape:'interceptor'})).body;
 assert.equal(a.code,b.code);assert.equal((await getState(a)).players.length,2);
 assert.equal((await post('/api/settings',auth(b,{mode:'team',duration:60}))).status,403);
 assert.equal((await post('/api/start',auth(a))).status,409);
 assert.equal((await post('/api/settings',auth(a,{mode:'team',duration:90}))).status,200);
 assert.equal((await post('/api/ready',auth(a,{ready:true}))).status,200);
 assert.equal((await post('/api/ready',auth(b,{ready:true}))).status,200);
 assert.equal((await post('/api/start',auth(b))).status,403);
 assert.equal((await post('/api/start',auth(a,{token:'wrong'}))).status,401);
 assert.equal((await post('/api/start',auth(a))).status,200);
 const count=await getState(b,s=>s.phase==='countdown');assert.ok(count.countdown>0);
 const running=await getState(b,s=>s.phase==='running');assert.equal(running.mode,'team');assert.equal(running.duration,90);
 const pa=running.players.find(p=>p.id===a.id),pb=running.players.find(p=>p.id===b.id);assert.notEqual(pa.team,pb.team);assert.equal(pa.hp,100);assert.equal(pa.shape,'guardian');
 assert.equal((await post('/api/join',{name:'Late',code:a.code})).status,409);
 await post('/api/input',auth(a,{dx:1,dy:0,shoot:true,dash:true}));
 const moved=await getState(b,s=>s.players.find(p=>p.id===a.id).x>pa.x+35&&s.players.find(p=>p.id===a.id).dashCooldown>0&&s.players.find(p=>p.id===a.id).shots>0);
 assert.ok(moved.bullets.length>0||moved.players.find(p=>p.id===a.id).shots>0);
 await post('/api/input',auth(a,{dx:0,dy:0,shoot:false}));
 assert.equal((await post('/api/leave',auth(a))).status,200);
 const next=await getState(b);assert.equal(next.host,b.id);assert.equal(next.players.length,1);
 await post('/api/leave',auth(b));
});

async function openChat(s){
 const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),5000);
 try{
  const r=await fetch(base+'/events?'+new URLSearchParams(auth(s)),{signal:ctl.signal});assert.equal(r.status,200);
  const reader=r.body.getReader(),decoder=new TextDecoder();let buf='';
  return {close(){clearTimeout(timeout);ctl.abort();},async next(){
    while(true){let i;while((i=buf.indexOf('\n\n'))>=0){const msg=buf.slice(0,i);buf=buf.slice(i+2);if(msg.startsWith('event: chat\ndata: '))return JSON.parse(msg.slice('event: chat\ndata: '.length));}
      const {value,done}=await reader.read();if(done)throw Error('Stream closed');buf+=decoder.decode(value,{stream:true});
    }
  }};
 }catch(e){clearTimeout(timeout);ctl.abort();throw e;}
}
test('room chat is live, authenticated, isolated, and rate limited',async()=>{
 const a=(await post('/api/join',{name:'Lady'})).body;
 const b=(await post('/api/join',{name:'Remote teammate',code:a.code})).body;
 const c=(await post('/api/join',{name:'Separate room'})).body;
 assert.notEqual(a.code,c.code);
 const live=await openChat(b),outside=await openChat(c);
 try{
  assert.deepEqual(await live.next(),[]);assert.deepEqual(await outside.next(),[]);
  assert.equal((await post('/api/chat',auth(a,{text:'hello',token:'wrong'}))).status,401);
  assert.equal((await post('/api/chat',auth(a,{text:'   '}))).status,400);
  assert.equal((await post('/api/chat',auth(a,{text:'x'.repeat(201)}))).status,400);
  const text='Hello teammate! <b>plain text</b>';
  assert.equal((await post('/api/chat',auth(a,{text}))).status,200);
  const messages=await live.next();assert.equal(messages.length,1);assert.equal(messages[0].text,text);assert.equal(messages[0].name,'Lady');assert.ok(!('token' in messages[0]));
  assert.equal((await post('/api/chat',auth(a,{text:'spam'}))).status,429);
  const reconnect=await openChat(a);try{assert.deepEqual(await reconnect.next(),messages);}finally{reconnect.close();}
  assert.equal((await post('/api/chat',auth(c,{text:'Other room'}))).status,200);
  const other=await outside.next();assert.equal(other.length,1);assert.equal(other[0].text,'Other room');
 }finally{live.close();outside.close();await post('/api/leave',auth(a));await post('/api/leave',auth(b));await post('/api/leave',auth(c));}
});

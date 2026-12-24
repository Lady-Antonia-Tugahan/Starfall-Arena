'use strict';
const {randomUUID}=require('node:crypto');
const WIDTH=960,HEIGHT=600,JUMP_MS=380,COOLDOWN_MS=4000;
const rng=(a,b)=>a+Math.random()*(b-a);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function pickup(type){return {id:randomUUID(),type,x:rng(45,WIDTH-45),y:rng(45,HEIGHT-45)};}
function crystal(){return {...pickup('crystal'),value:Math.random()<.22?3:1};}
function event(room,text){room.feed.unshift({id:randomUUID(),text});room.feed.length=Math.min(room.feed.length,5);}
function resetRoundPilot(p){Object.assign(p,{score:0,kills:0,deaths:0,crystals:0,ramPoints:0,shots:0,hits:0});respawn(p,0);}
function respawn(p,now){Object.assign(p,{hp:100,respawnAt:0,invulnerableUntil:now+1300,dashUntil:0,dashReady:0,dashX:0,dashY:0,rammed:new Set(),shieldUntil:0,doubleUntil:0,stunUntil:0,safeUntil:0,shotReady:0,portalReady:0,dx:0,dy:0,shoot:false});}
function alive(p){return p.hp>0;}
function friendly(room,a,b){return room.mode==='team'&&a.team!==null&&a.team===b.team;}
function dash(p,now){
  if(!alive(p)||p.dashReady>now||p.stunUntil>now)return false;
  const mag=Math.hypot(p.dx,p.dy);
  p.dashX=mag?p.dx/mag:Math.cos(p.angle);p.dashY=mag?p.dy/mag:Math.sin(p.angle);
  p.angle=Math.atan2(p.dashY,p.dashX);p.dashUntil=now+JUMP_MS;p.dashReady=now+COOLDOWN_MS;p.rammed.clear();return true;
}
function block(room,p,now,reason){
  if(p.shieldUntil<=now)return false;
  p.shieldUntil=0;event(room,p.name+' shield blocked '+reason);return true;
}
function damage(room,p,amount,attacker,now){
  if(!alive(p)||p.invulnerableUntil>now||(attacker&&friendly(room,attacker,p)))return false;
  if(block(room,p,now,attacker?'a laser':'a comet'))return false;
  p.hp=Math.max(0,p.hp-amount);
  if(p.hp===0){p.deaths++;p.respawnAt=now+3000;p.dashUntil=0;p.dx=p.dy=0;p.shoot=false;
    if(attacker){attacker.kills++;attacker.score+=5;event(room,attacker.name+' eliminated '+p.name+' · +5 points');}
    else event(room,p.name+' was destroyed by a comet');
  }
  return true;
}
function hit(room,attacker,target,now){
  if(attacker===target||!alive(attacker)||!alive(target)||friendly(room,attacker,target)||target.invulnerableUntil>now||attacker.dashUntil<=now||attacker.rammed.has(target.id)||target.safeUntil>now||Math.hypot(attacker.x-target.x,attacker.y-target.y)>31)return false;
  attacker.rammed.add(target.id);
  if(block(room,target,now,'a ram')){target.safeUntil=now+800;return true;}
  const amount=Math.min(2,target.score);target.score-=amount;attacker.score+=amount;attacker.ramPoints+=amount;
  target.dashUntil=0;target.stunUntil=now+550;target.safeUntil=now+1400;
  event(room,attacker.name+' rammed '+target.name+(amount?' · stole '+amount+' points':''));return true;
}
function cometHit(room,p,c,now){
  if(!alive(p)||p.invulnerableUntil>now||p.safeUntil>now||Math.hypot(p.x-c.x,p.y-c.y)>c.radius+15)return false;
  p.safeUntil=now+1600;if(block(room,p,now,'a comet'))return true;
  p.score=Math.max(0,p.score-1);p.dashUntil=0;p.stunUntil=now+650;
  damage(room,p,20,null,now);event(room,p.name+' hit a comet · -1 point');return true;
}
function grantPower(room,p,type,now){
  if(type==='shield'){p.shieldUntil=now+10000;event(room,p.name+' picked up a shield');}
  else {p.doubleUntil=now+7000;event(room,p.name+' picked up a double-score boost');}
}
function points(p,g,room,now){return g.value*(p.doubleUntil>now?2:1)*(room.endAt-now<=15000?2:1);}
function fire(room,p,now){
  if(!alive(p)||p.stunUntil>now||p.shotReady>now)return false;
  p.shotReady=now+350;p.shots++;
  const vx=Math.cos(p.angle)*650,vy=Math.sin(p.angle)*650;
  room.bullets.push({id:randomUUID(),owner:p.id,x:p.x+Math.cos(p.angle)*20,y:p.y+Math.sin(p.angle)*20,vx,vy,color:p.color,expires:now+1200});return true;
}
function segmentDistance(px,py,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,t=clamp(((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(px-(ax+t*dx),py-(ay+t*dy));}
function moveBullets(room,dt,now){
  const active=[];
  for(const bullet of room.bullets){
    const owner=room.players.get(bullet.owner);if(!owner||now>=bullet.expires)continue;
    const x=bullet.x+bullet.vx*dt,y=bullet.y+bullet.vy*dt;
    const candidates=[...room.players.values()].filter(p=>p.id!==owner.id&&alive(p)&&!friendly(room,owner,p)&&p.invulnerableUntil<=now&&segmentDistance(p.x,p.y,bullet.x,bullet.y,x,y)<19);
    candidates.sort((a,b)=>Math.hypot(a.x-bullet.x,a.y-bullet.y)-Math.hypot(b.x-bullet.x,b.y-bullet.y));
    if(candidates.length){if(damage(room,candidates[0],25,owner,now))owner.hits++;continue;}
    if(x>=0&&x<=WIDTH&&y>=0&&y<=HEIGHT){bullet.x=x;bullet.y=y;active.push(bullet);}
  }
  room.bullets=active;
}
function comets(){return [{id:'c1',x:400,y:165,vx:105,vy:70,radius:17},{id:'c2',x:560,y:435,vx:-95,vy:-80,radius:21}];}
function moveComets(list,dt){for(const c of list){c.x+=c.vx*dt;c.y+=c.vy*dt;if(c.x<c.radius||c.x>WIDTH-c.radius){c.x=clamp(c.x,c.radius,WIDTH-c.radius);c.vx*=-1;}if(c.y<c.radius||c.y>HEIGHT-c.radius){c.y=clamp(c.y,c.radius,HEIGHT-c.radius);c.vy*=-1;}}}
function teamTotals(room){return ['blue','red'].map(team=>({team,score:(room.retired?.[team]||0)+[...room.players.values()].filter(p=>p.team===team).reduce((sum,p)=>sum+p.score,0)}));}
function finalResult(room){
 const rankings=[...room.players.values()].map(p=>({name:p.name,score:p.score,kills:p.kills,deaths:p.deaths,crystals:p.crystals,team:p.team})).sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
 const teams=teamTotals(room);
 return {mode:room.mode,rankings,teams,winners:room.mode==='team'?(teams[0].score===teams[1].score?['Blue','Red']:[teams[0].score>teams[1].score?'Blue':'Red']):rankings.filter(p=>p.score===rankings[0]?.score).map(p=>p.name)};
}
function triggerEvent(room,now,kind){
  room.arenaEvent={kind,until:now+8000};room.portals=[];
  if(kind==='shower'){for(let i=0;i<8;i++)room.gems.push({...crystal(),bonus:true});event(room,'Crystal shower · bonus crystals have appeared');}
  else if(kind==='jackpot'){room.gems.push({...pickup('crystal'),value:10,bonus:true});event(room,'Nova crystal · worth 10 points before multipliers');}
  else {room.portals=[{x:145,y:140},{x:815,y:460}];event(room,'Wormholes opened · travel across the arena');}
}
function portal(room,p,now){if(room.portals.length!==2||p.portalReady>now||!alive(p))return false;const i=room.portals.findIndex(v=>Math.hypot(v.x-p.x,v.y-p.y)<23);if(i<0)return false;const to=room.portals[1-i];p.x=to.x;p.y=to.y;p.portalReady=now+1500;return true;}
module.exports={pickup,crystal,event,resetRoundPilot,respawn,alive,friendly,dash,hit,cometHit,damage,grantPower,points,fire,moveBullets,comets,moveComets,teamTotals,finalResult,triggerEvent,portal,COOLDOWN_MS};

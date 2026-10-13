import assert from 'node:assert/strict';
const base = process.env.APP_URL || 'http://127.0.0.1:3000';
async function request(path, data) {
  const result = await fetch(`${base}/api${path}`, {method:data===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data)});
  const body=await result.json(); assert.ok(result.ok,JSON.stringify(body)); return body;
}
function candidates(rack) {
  const result=[];
  for(let value=1;value<=13;value++) {
    const group=rack.filter(t=>t.value===value).filter((t,i,a)=>a.findIndex(x=>x.color===t.color)===i);
    if(group.length>=3) result.push(group);
  }
  for(const color of ['red','blue','orange','black']) for(let start=1;start<=11;start++) {
    const run=[];
    for(let value=start;value<=13;value++) { const tile=rack.find(t=>t.value===value && t.color===color); if(!tile) break; run.push(tile); }
    if(run.length>=3) result.push(run);
  }
  return result.sort((a,b)=>b.reduce((s,t)=>s+t.value,0)-a.reduce((s,t)=>s+t.value,0));
}
let game=await request('/games',{});
assert.equal(game.rack.length,14); assert.equal(game.poolCount,50);
const id=game.id;
const invalid=await fetch(`${base}/api/games/${id}/play`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:0,melds:[['fake1','fake2','fake3']]})});
assert.equal(invalid.status,400);
for(let turn=0;turn<100 && game.status==='PLAYING';turn++) {
  const meld=candidates(game.rack).find(m=>game.opened[0] || m.reduce((s,t)=>s+t.value,0)>=30);
  const version=game.version;
  game=await request(`/games/${id}/${meld?'play':'draw'}`,{version,...(meld?{melds:[meld.map(t=>t.id)]}:{})});
  assert.equal(game.version,version+1);
  assert.equal(game.poolCount+game.rack.length+game.opponentCounts.reduce((s,n)=>s+n,0)+game.board.flat().length,106);
  assert.equal(new Set([...game.rack,...game.board.flat()].map(t=>t.id)).size,game.rack.length+game.board.flat().length);
}
assert.equal(game.status,'FINISHED');
const resumed=await request(`/games/${id}`); assert.deepEqual(resumed,game);
console.log(`PASS: HTTP proxy, deal, invalid move, complete game (${game.round} rounds), 106-tile conservation, DB resume`);

import type { Arrangement, Tile } from './selection';
export function nearbyMeld(rack: Tile[], options: Arrangement[], anchor: string): Arrangement | null {
  const index = rack.findIndex(t=>t.id===anchor);
  const distance = (option: Arrangement) => Math.max(...option.melds.flat().map(t=>Math.abs(rack.findIndex(r=>r.id===t.id)-index)));
  return options.filter(o=>o.melds.flat().some(t=>t.id===anchor)).sort((a,b)=>distance(a)-distance(b) || b.melds.flat().length-a.melds.flat().length || b.score-a.score)[0] ?? null;
}
export function moveTiles(order: string[], moving: string[], target: string | null): string[] {
  const ids=new Set(moving);
  if(target && ids.has(target)) return order;
  const rest=order.filter(id=>!ids.has(id));
  const at=target ? rest.indexOf(target) : rest.length;
  if(at<0)return order;
  return [...rest.slice(0,at),...order.filter(id=>ids.has(id)),...rest.slice(at)];
}

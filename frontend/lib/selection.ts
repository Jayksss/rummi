export type Tile = { id: string; color: string; value: number };
export type Arrangement = { melds: Tile[][]; score: number };

// Find an exact cover: every selected tile must belong to exactly one legal meld.
// Candidate order also assigns jokers their represented run positions for the server.
function meldCandidates(tiles: Tile[]): Map<bigint, Arrangement> {
  const candidates = new Map<bigint, Arrangement>();
  const bits = new Map(tiles.map((t, i) => [t.id, BigInt(1) << BigInt(i)]));
  const jokers = tiles.filter(t => t.value === 0);
  const colors = ['red', 'blue', 'orange', 'black'];
  function add(meld: Tile[], score: number) {
    const mask = meld.reduce((m, t) => m | bits.get(t.id)!, BigInt(0));
    if (score > (candidates.get(mask)?.score ?? -1)) candidates.set(mask, { melds: [meld], score });
  }
  for (let value = 1; value <= 13; value++) {
    const pool = tiles.filter(t => t.value === value || t.value === 0);
    function group(start: number, meld: Tile[], usedColors: Set<string>) {
      if (meld.length >= 3) add(meld, value * meld.length);
      if (meld.length === 4) return;
      for (let i = start; i < pool.length; i++) {
        const t = pool[i];
        if (t.value !== 0 && usedColors.has(t.color)) continue;
        group(i + 1, [...meld, t], t.value === 0 ? usedColors : new Set([...usedColors, t.color]));
      }
    }
    group(0, [], new Set());
  }
  for (const color of colors) for (let start = 1; start <= 11; start++) {
    function run(value: number, meld: Tile[], used: Set<string>) {
      if (meld.length >= 3) add(meld, (start + value - 1) * meld.length / 2);
      if (value > 13) return;
      for (const tile of [...tiles.filter(t => t.color === color && t.value === value), ...jokers]) {
        if (!used.has(tile.id)) run(value + 1, [...meld, tile], new Set([...used, tile.id]));
      }
    }
    run(start, [], new Set());
  }
  return candidates;
}

export function arrangeSelection(tiles: Tile[]): Arrangement | null {
  if (tiles.length < 3 || new Set(tiles.map(t => t.id)).size !== tiles.length) return null;
  const entries = [...meldCandidates(tiles).entries()];
  const memo = new Map<bigint, Arrangement | null>();
  function cover(remaining: bigint): Arrangement | null {
    if (remaining === BigInt(0)) return { melds: [], score: 0 };
    if (memo.has(remaining)) return memo.get(remaining)!;
    const first = remaining & -remaining;
    let best: Arrangement | null = null;
    for (const [mask, candidate] of entries) {
      if (!(mask & first) || (mask & remaining) !== mask) continue;
      const rest = cover(remaining ^ mask);
      if (rest && (!best || candidate.score + rest.score > best.score))
        best = { melds: [...candidate.melds, ...rest.melds], score: candidate.score + rest.score };
    }
    memo.set(remaining, best);
    return best;
  }
  return cover((BigInt(1) << BigInt(tiles.length)) - BigInt(1));
}

// Suggestions use exactly the same legal meld generator as direct submission.
export function suggestMelds(tiles: Tile[], opened: boolean): { options: Arrangement[]; recommended: Arrangement | null } {
  const entries = [...meldCandidates(tiles).entries()].sort((a,b) => b[1].melds[0].length-a[1].melds[0].length || b[1].score-a[1].score);
  const options = entries.map(([, option]) => option);
  const single = options.find(option => opened || option.score >= 30);
  if (single) return { options, recommended: single };
  // If no single meld opens, find disjoint melds whose combined score reaches 30.
  const failed = new Set<string>();
  function opening(start: number, used: bigint, melds: Tile[][], score: number): Arrangement | null {
    if (score >= 30) return { melds, score };
    const key = `${start}:${used}:${score}`;
    if (failed.has(key)) return null;
    for (let i=start; i<entries.length; i++) {
      const [mask, option] = entries[i];
      if ((used & mask) !== BigInt(0)) continue;
      const result = opening(i+1, used | mask, [...melds, ...option.melds], score+option.score);
      if (result) return result;
    }
    failed.add(key);
    return null;
  }
  return { options, recommended: opening(0, BigInt(0), [], 0) };
}

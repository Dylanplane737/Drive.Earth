// Ear-clipping triangulation of a simple ring given as flat [x, y, ...] in MVT tile space (y down, exterior rings have positive area).
// Holes are ignored in M0. Returns vertex-index triples.
export function earclip(r) {
  const n = r.length / 2, idx = [], out = [];
  for (let i = 0; i < n; i++) idx.push(i);
  const cr = (a, b, c) => (r[2 * b] - r[2 * a]) * (r[2 * c + 1] - r[2 * a + 1]) - (r[2 * b + 1] - r[2 * a + 1]) * (r[2 * c] - r[2 * a]);
  let k = 0, fail = 0;
  while (idx.length > 3 && fail < idx.length) {
    const m = idx.length; k %= m;
    const a = idx[(k + m - 1) % m], b = idx[k], c = idx[(k + 1) % m];
    let ear = cr(a, b, c) > 0;
    for (let i = 0; ear && i < m; i++) {
      const p = idx[i];
      if (p !== a && p !== b && p !== c && cr(a, b, p) > 0 && cr(b, c, p) > 0 && cr(c, a, p) > 0) ear = false;
    }
    if (ear) { out.push(a, b, c); idx.splice(k, 1); fail = 0; } else { k++; fail++; }
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
  return out;
}

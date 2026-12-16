// Minimal Mapbox Vector Tile decoder (no dependencies). Decodes only the layers named in `want`.
const td = new TextDecoder();
const vi = (p) => { let r = 0, s = 0, c; do { c = p.b[p.i++]; r += (c & 127) * 2 ** s; s += 7; } while (c & 128); return r; };
const str = (b, s, e) => td.decode(b.subarray(s, e));

// Walk protobuf fields in b[s..e]; fn(field, varintValue, start, end).
function each(b, s, e, fn) {
  const p = { b, i: s };
  while (p.i < e) {
    const k = vi(p), f = k >>> 3, t = k & 7;
    if (t === 0) fn(f, vi(p), 0, 0);
    else if (t === 2) { const n = vi(p); fn(f, 0, p.i, p.i + n); p.i += n; }
    else { const n = t === 1 ? 8 : 4; fn(f, 0, p.i, p.i + n); p.i += n; }
  }
}

function val(b, s, e) {
  let v = null;
  each(b, s, e, (f, n, a, z) => {
    if (f === 1) v = str(b, a, z);
    else if (f === 2) v = new DataView(b.buffer, b.byteOffset + a, 4).getFloat32(0, true);
    else if (f === 3) v = new DataView(b.buffer, b.byteOffset + a, 8).getFloat64(0, true);
    else if (f === 6) v = n % 2 ? -(n + 1) / 2 : n / 2;
    else if (f === 7) v = !!n;
    else v = n;
  });
  return v;
}

// Geometry commands -> array of parts, each a flat [x, y, x, y, ...] in tile units.
function geom(g) {
  const out = []; let cur, x = 0, y = 0, i = 0;
  while (i < g.length) {
    const c = g[i++], id = c & 7, n = c >> 3;
    for (let j = 0; j < n; j++) {
      if (id === 7) continue; // ClosePath: rings are implicitly closed
      const dx = g[i++], dy = g[i++];
      x += (dx >> 1) ^ -(dx & 1); y += (dy >> 1) ^ -(dy & 1);
      if (id === 1) out.push((cur = []));
      cur.push(x, y);
    }
  }
  return out;
}

export function decode(buf, want) {
  const b = new Uint8Array(buf), out = {};
  each(b, 0, b.length, (f, n, a, z) => {
    if (f !== 3) return;
    const keys = [], vals = [], feats = []; let name = '', extent = 4096;
    each(b, a, z, (f2, n2, s, e) => {
      if (f2 === 1) name = str(b, s, e);
      else if (f2 === 2) feats.push([s, e]);
      else if (f2 === 3) keys.push(str(b, s, e));
      else if (f2 === 4) vals.push(val(b, s, e));
      else if (f2 === 5) extent = n2;
    });
    if (!want.has(name)) return;
    out[name] = {
      extent,
      features: feats.map(([s, e]) => {
        const F = { type: 0, props: {}, parts: [] };
        each(b, s, e, (f3, n3, s3, e3) => {
          if (f3 === 2) { const p = { b, i: s3 }; while (p.i < e3) { const k = vi(p); F.props[keys[k]] = vals[vi(p)]; } }
          else if (f3 === 3) F.type = n3;
          else if (f3 === 4) { const p = { b, i: s3 }, g = []; while (p.i < e3) g.push(vi(p)); F.parts = geom(g); }
        });
        return F;
      }),
    };
  });
  return out;
}

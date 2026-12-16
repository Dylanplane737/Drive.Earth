// Off-main-thread: fetch one vector tile, decode it, and build one triangle soup (positions, normals, vertex colours).
import { decode } from './mvt.js';
import { earclip } from './earclip.js';

const WANT = new Set(['water', 'landcover', 'park', 'transportation', 'building']);
const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map((v) => (v / 255) ** 2.2); // sRGB -> linear
const LAND = { park: rgb(0x86b56a), wood: rgb(0x6f9a5c), grass: rgb(0x98b878), farmland: rgb(0xc9cc92), sand: rgb(0xe3d8a8) };
const WATER = rgb(0x4f93c9);
const ROAD = { motorway: 14, trunk: 12, primary: 10, secondary: 9, tertiary: 8, minor: 6, service: 4, track: 3, path: 2, rail: 2 };
const ROADC = rgb(0x4a4c52), PATHC = rgb(0x9c8f78), RAILC = rgb(0x3a3030);
const BLDG = [0xd8cfc4, 0xc9c2b8, 0xb9b0a6, 0xe2dbd0, 0xa9a39b].map(rgb);

function build(t, d) {
  const P = [], N = [], C = [], n = 2 ** d.z, S = d.o.s;
  const tri = (ax, ay, az, bx, by, bz, cx, cy, cz, c) => {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    P.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    N.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    C.push(...c, ...c, ...c);
  };
  // tile units -> world metres (x east, z south)
  const world = (r, E) => {
    const w = new Float64Array(r.length);
    for (let i = 0; i < r.length; i += 2) { w[i] = ((d.x + r[i] / E) / n - d.o.x) * S; w[i + 1] = ((d.y + r[i + 1] / E) / n - d.o.y) * S; }
    return w;
  };
  const area = (r) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a; };
  const fill = (r, E, y, c) => {
    const w = world(r, E), T = earclip(r);
    for (let i = 0; i < T.length; i += 3) { const a = T[i] * 2, b = T[i + 1] * 2, e = T[i + 2] * 2; tri(w[a], y, w[a + 1], w[b], y, w[b + 1], w[e], y, w[e + 1], c); }
  };

  // Ground cover and water (flat polygons)
  for (const L of ['landcover', 'park', 'water']) {
    const layer = t[L]; if (!layer) continue;
    for (const f of layer.features) {
      if (f.type !== 3) continue;
      const c = L === 'water' ? WATER : L === 'park' ? LAND.park : LAND[f.props.class];
      if (!c) continue;
      for (const r of f.parts) if (r.length >= 6 && area(r) > 0) fill(r, layer.extent, L === 'water' ? 0.1 : 0, c);
    }
  }

  // Roads and rail (flat ribbons, narrower on top of wider)
  const tr = t.transportation;
  for (const f of tr ? tr.features : []) {
    const k = f.props.class, wd = ROAD[k];
    if (!wd || f.type !== 2 || f.props.brunnel === 'tunnel') continue;
    const c = k === 'rail' ? RAILC : wd <= 3 ? PATHC : ROADC, y = 0.2 + (14 - wd) * 0.02, hw = wd / 2;
    for (const r of f.parts) {
      const w = world(r, tr.extent);
      for (let i = 0; i + 3 < w.length; i += 2) {
        const x0 = w[i], z0 = w[i + 1], x1 = w[i + 2], z1 = w[i + 3];
        const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, nx = (-dz / l) * hw, nz = (dx / l) * hw;
        tri(x0 + nx, y, z0 + nz, x0 - nx, y, z0 - nz, x1 - nx, y, z1 - nz, c);
        tri(x0 + nx, y, z0 + nz, x1 - nx, y, z1 - nz, x1 + nx, y, z1 + nz, c);
      }
    }
  }

  // Buildings: extruded footprints (walls + roof)
  const bl = t.building;
  for (const f of bl ? bl.features : []) {
    if (f.type !== 3) continue;
    const h = +f.props.render_height || 8, y0 = +f.props.render_min_height || 0, c = BLDG[Math.floor(h * 7) % BLDG.length];
    for (const r of f.parts) {
      if (r.length < 6 || area(r) <= 0) continue;
      const w = world(r, bl.extent), m = w.length / 2;
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % m, xi = w[2 * i], zi = w[2 * i + 1], xj = w[2 * j], zj = w[2 * j + 1];
        tri(xi, y0, zi, xj, y0, zj, xj, h, zj, c);
        tri(xi, y0, zi, xj, h, zj, xi, h, zi, c);
      }
      fill(r, bl.extent, h, c);
    }
  }
  return { P: new Float32Array(P), N: new Float32Array(N), C: new Float32Array(C) };
}

self.onmessage = async ({ data: d }) => {
  try {
    const res = await fetch(d.url.replace('{z}', d.z).replace('{x}', d.x).replace('{y}', d.y));
    if (!res.ok && res.status !== 404) throw new Error('HTTP ' + res.status); // 404 = empty tile
    const g = res.ok ? build(decode(await res.arrayBuffer(), WANT), d) : { P: new Float32Array(0), N: new Float32Array(0), C: new Float32Array(0) };
    self.postMessage({ key: d.key, epoch: d.epoch, x: d.x, y: d.y, ...g }, [g.P.buffer, g.N.buffer, g.C.buffer]);
  } catch (e) {
    self.postMessage({ key: d.key, epoch: d.epoch, err: String(e) });
  }
};

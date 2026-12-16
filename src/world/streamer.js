// Streams map tiles around the player. Tile parsing and meshing run in workers; the main thread only uploads finished buffers.
import * as THREE from 'three';
import { Z, makeOrigin } from '../geo.js';

const R = 2; // tile radius kept around the player (5x5 tiles of roughly 2 km at zoom 14)
const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });

export function createStreamer(scene, onInfo) {
  // tiles: key -> Mesh (loaded) | null (pending) | false (empty tile)
  const tiles = new Map(), queue = [], idle = [];
  let o = makeOrigin(0, 0), url = null, epoch = 0, ltx = -1, lty = -1;

  const drop = (k) => { const m = tiles.get(k); if (m) { scene.remove(m); m.geometry.dispose(); } tiles.delete(k); };
  const pump = () => {
    while (idle.length && queue.length) {
      const j = queue.shift();
      if (j.epoch === epoch && tiles.get(j.key) === null) idle.pop().postMessage(j);
    }
  };

  function done(r) {
    if (r.epoch !== epoch || tiles.get(r.key) !== null) return; // stale or dropped
    if (r.err) { tiles.delete(r.key); onInfo('Tile failed: ' + r.err); return; }
    if (!r.P.length) { tiles.set(r.key, false); return; }
    const n = 2 ** Z, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(r.P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(r.N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(r.C, 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(((r.x + 0.5) / n - o.x) * o.s, 0, ((r.y + 0.5) / n - o.y) * o.s), (o.s / n) * 0.75 + 300);
    const m = new THREE.Mesh(g, mat); scene.add(m); tiles.set(r.key, m);
  }

  const count = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 1));
  for (let i = 0; i < count; i++) {
    const w = new Worker(new URL('./tile.worker.js', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }) => { idle.push(w); pump(); done(data); };
    idle.push(w);
  }

  // The tile URL carries a dated planet version, so read it from the TileJSON.
  fetch('https://tiles.openfreemap.org/planet').then((r) => r.json()).then((j) => { url = j.tiles[0]; ltx = -1; })
    .catch((e) => onInfo('Could not reach OpenFreeMap: ' + e));

  return {
    // Move the world origin (teleport) and rebuild around it.
    go(lon, lat) {
      epoch++; queue.length = 0;
      for (const k of [...tiles.keys()]) drop(k);
      o = makeOrigin(lon, lat); ltx = lty = -1;
    },
    // Called every frame: arithmetic only, work happens when the player crosses into a new tile.
    update(px, pz) {
      if (!url) return;
      const n = 2 ** Z, tx = Math.floor((o.x + px / o.s) * n), ty = Math.floor((o.y + pz / o.s) * n);
      if (tx === ltx && ty === lty) return;
      ltx = tx; lty = ty;
      for (const k of [...tiles.keys()]) { const [x, y] = k.split(','); if (Math.abs(x - tx) > R + 1 || Math.abs(y - ty) > R + 1) drop(k); }
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
        const x = tx + dx, y = ty + dy, key = x + ',' + y;
        if (!tiles.has(key)) { tiles.set(key, null); queue.push({ key, x, y, z: Z, url, o, epoch }); }
      }
      for (const j of queue) j.d = (j.x - tx) ** 2 + (j.y - ty) ** 2;
      queue.sort((a, b) => a.d - b.d); pump();
      onInfo(`Tile ${Z}/${tx}/${ty}, ${tiles.size} tiles around you`);
    },
  };
}

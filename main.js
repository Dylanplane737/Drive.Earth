import * as THREE from 'three';
import { createStreamer } from './world/streamer.js';

const WALK = 5, RUN = 12, FLY = 150, EYE = 1.7; // m/s, m/s, m/s, m
const PLACES = { Digit1: [-73.9857, 40.7484], Digit2: [-0.1276, 51.5072], Digit3: [139.7671, 35.6812], Digit4: [2.3522, 48.8566] };
const $ = (id) => document.getElementById(id);
const SKY = 0xa9cdea;

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, logarithmicDepthBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 600, 3500);
const camera = new THREE.PerspectiveCamera(70, 1, 0.3, 8000);
camera.rotation.order = 'YXZ';
scene.add(new THREE.HemisphereLight(0xdfeeff, 0x778866, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(300, 600, 200); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9aab7e }));
scene.add(ground);

const streamer = createStreamer(scene, (s) => { $('info').textContent = s; });

// Player state (world metres; x east, z south). Reused every frame, nothing allocated in the loop.
let px = 0, py = EYE, pz = 0, yaw = 0, pitch = 0, fly = false;
const keys = new Set();

const go = (lon, lat) => { px = pz = 0; streamer.go(lon, lat); };
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code in PLACES) go(...PLACES[e.code]);
  if (e.code === 'KeyF') { fly = !fly; py = fly ? 80 : EYE; }
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
$('c').addEventListener('click', () => $('c').requestPointerLock());
document.addEventListener('pointerlockchange', () => { $('msg').style.display = document.pointerLockElement ? 'none' : 'grid'; });
addEventListener('mousemove', (e) => {
  if (!document.pointerLockElement) return;
  yaw -= e.movementX * 0.0022;
  pitch = Math.max(-1.5, Math.min(1.5, pitch - e.movementY * 0.0022));
});
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();

function update(dt) {
  const f = keys.has('KeyW') - keys.has('KeyS'), s = keys.has('KeyD') - keys.has('KeyA'), run = keys.has('ShiftLeft');
  const v = (fly ? FLY * (run ? 6 : 1) : run ? RUN : WALK) * dt;
  px += (-Math.sin(yaw) * f + Math.cos(yaw) * s) * v;
  pz += (-Math.cos(yaw) * f - Math.sin(yaw) * s) * v;
  if (fly) py = Math.max(EYE, py + (keys.has('Space') - keys.has('KeyC')) * 80 * dt);
  camera.position.set(px, py, pz);
  camera.rotation.set(pitch, yaw, 0);
  ground.position.set(px, -0.6, pz);
  streamer.update(px, pz);
}

go(-73.9857, 40.7484); // start in Manhattan
let last = 0;
renderer.setAnimationLoop((t) => {
  const dt = Math.min((t - last) / 1000, 0.1); last = t;
  update(dt);
  renderer.render(scene, camera);
});

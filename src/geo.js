// Web Mercator helpers. World units are metres, relative to a movable origin.
export const Z = 14; // OpenFreeMap tile zoom used for streaming
const C = 40075016.686; // Earth circumference at the equator (m)
const mx = (lon) => (lon + 180) / 360;
const my = (lat) => { const s = Math.sin((lat * Math.PI) / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
// x, y: origin in 0..1 mercator space; s: metres per mercator unit at that latitude (so 1 world unit = 1 real metre near the origin).
export const makeOrigin = (lon, lat) => ({ x: mx(lon), y: my(lat), s: C * Math.cos((lat * Math.PI) / 180) });

// Gimli Glider. Timed to words.json (220 words, 67.632 s).
export const FPS = 30;
export const TOTAL = 2029;
export const D0 = 0.0;
export const PARK: V3 = [150, D0, -150];
export const POND_AT: V3 = [150, D0, -150];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const EXPLODE = 53.779; // nose wheel folded (kick)
export const HIT = 28.229; // first engine stopped (gentle kick)
export const FLAK = 50.791; // sideways
export const PATCH = 31.028; // Luckily
export const KETTLE = 46.462; // bus
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 141, light: "day", crowd: "none", tau: (t) => t },
  { id: 2, a: 141, b: 373, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 373, b: 478, light: "day", crowd: "none", tau: (t) => t },
  { id: 4, a: 478, b: 614, light: "day", crowd: "none", tau: (t) => t },
  { id: 5, a: 614, b: 804, light: "day", crowd: "none", tau: (t) => t },
  { id: 6, a: 804, b: 931, light: "day", crowd: "none", tau: (t) => t },
  { id: 7, a: 931, b: 1090, light: "day", crowd: "none", tau: (t) => t },
  { id: 8, a: 1090, b: 1245, light: "day", crowd: "none", tau: (t) => t },
  { id: 9, a: 1245, b: 1343, light: "day", crowd: "none", tau: (t) => t },
  { id: 10, a: 1343, b: 1458, light: "day", crowd: "none", tau: (t) => t },
  { id: 11, a: 1458, b: 1591, light: "day", crowd: "none", tau: (t) => t },
  { id: 12, a: 1591, b: 1694, light: "day", crowd: "none", tau: (t) => t },
  { id: 13, a: 1694, b: 1750, light: "golden", crowd: "none", tau: (t) => t },
  { id: 14, a: 1750, b: 1872, light: "day", crowd: "none", tau: (t) => t },
  { id: 15, a: 1872, b: 2029, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 3: 8, 5: 8, 7: 8, 9: 8, 10: 8, 11: 8, 14: 8, 15: 8 };
export const FLASH_AT = 141;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const S1a=(f:number)=>dolly([14.8, 6.87, 29.6],[0, 2.4, 0],pushK(f,0,0.0017),{fov:45,roll:0});
const S1b=(f:number)=>dolly([-12.95, 6.47, 27.75],[0, 2.3, 0],pushK(f,70,0.0017),{fov:43,roll:0.035});
const S2a=(f:number)=>dolly([16.65, 7.87, 31.45],[0, 2, 0],pushK(f,141,0.0017),{fov:45,roll:0});
const S2b=(f:number)=>dolly([-14.8, 7.37, 29.6],[0, 1.9, 0],pushK(f,257,0.0017),{fov:43,roll:-0.035});
const S3a=(f:number)=>dolly([7.25, 4.79, 15.95],[0, 1.8, 0],pushK(f,373,0.0017),{fov:45,roll:0});
const S3b=(f:number)=>dolly([-6.52, 4.49, 15.22],[0, 1.7, 0],pushK(f,425,0.0017),{fov:43,roll:0.035});
const S4a=(f:number)=>dolly([10.31, 5.96, 21.41],[0, 2, 0],pushK(f,478,0.0017),{fov:45,roll:0});
const S4b=(f:number)=>dolly([-9.52, 5.66, 20.62],[0, 1.9, 0],pushK(f,546,0.0017),{fov:43,roll:-0.035});
const S5a=(f:number)=>dolly([13.88, 6.87, 27.75],[0, 2.2, 0],pushK(f,614,0.0017),{fov:45,roll:0});
const S5b=(f:number)=>dolly([-12.95, 6.67, 25.9],[0, 2.1, 0],pushK(f,709,0.0017),{fov:43,roll:0.035});
const S6a=(f:number)=>dolly([14.4, 7.26, 28.8],[0, 2.6, 0],pushK(f,804,0.0017),{fov:45,roll:0});
const S6b=(f:number)=>dolly([-13.5, 6.76, 27.0],[0, 2.5, 0],pushK(f,867,0.0017),{fov:43,roll:-0.035});
const S7a=(f:number)=>dolly([13.96, 7.0, 28.93],[0, 2.2, 0],pushK(f,931,0.0017),{fov:45,roll:0});
const S7b=(f:number)=>dolly([-12.97, 6.7, 27.93],[0, 2.1, 0],pushK(f,1010,0.0017),{fov:43,roll:0.035});
const S8a=(f:number)=>dolly([16.2, 8.26, 32.4],[0, 2.8, 0],pushK(f,1090,0.0017),{fov:45,roll:0});
const S8b=(f:number)=>dolly([-14.4, 7.76, 30.6],[0, 2.7, 0],pushK(f,1167,0.0017),{fov:43,roll:-0.035});
const S9a=(f:number)=>dolly([13.88, 6.87, 27.75],[0, 1.8, 0],pushK(f,1245,0.0017),{fov:45,roll:0});
const S9b=(f:number)=>dolly([-12.95, 6.57, 25.9],[0, 1.7, 0],pushK(f,1294,0.0017),{fov:43,roll:0.035});
const S10a=(f:number)=>dolly([7.2, 5.04, 15.6],[0, 2, 0],pushK(f,1343,0.0017),{fov:45,roll:0});
const S10b=(f:number)=>dolly([-6.6, 4.74, 15.0],[0, 1.9, 0],pushK(f,1400,0.0017),{fov:43,roll:-0.035});
const S11a=(f:number)=>dolly([15.73, 7.37, 30.53],[0, 2.6, 0],pushK(f,1458,0.0017),{fov:45,roll:0});
const S11b=(f:number)=>dolly([-14.8, 7.07, 28.68],[0, 2.5, 0],pushK(f,1524,0.0017),{fov:43,roll:0.035});
const S12a=(f:number)=>dolly([14.8, 6.67, 28.68],[0, 2, 0],pushK(f,1591,0.0017),{fov:45,roll:0});
const S12b=(f:number)=>dolly([-13.88, 6.37, 27.75],[0, 1.9, 0],pushK(f,1642,0.0017),{fov:43,roll:-0.035});
const S13a=(f:number)=>dolly([12.6, 6.56, 26.1],[0, 2, 0],pushK(f,1694,0.0017),{fov:45,roll:0});
const S13b=(f:number)=>dolly([-11.7, 6.26, 25.2],[0, 1.9, 0],pushK(f,1722,0.0017),{fov:43,roll:0.035});
const S14a=(f:number)=>dolly([11.1, 6.16, 23.0],[0, 2, 0],pushK(f,1750,0.0017),{fov:45,roll:0});
const S14b=(f:number)=>dolly([-10.31, 5.86, 22.2],[0, 1.9, 0],pushK(f,1811,0.0017),{fov:43,roll:-0.035});
const S15a=(f:number)=>dolly([16.65, 7.87, 31.45],[0, 2.4, 0],pushK(f,1872,0.0017),{fov:45,roll:0});
const S15b=(f:number)=>dolly([-14.8, 7.37, 29.6],[0, 2.3, 0],pushK(f,1950,0.0017),{fov:43,roll:0.035});
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:70,dur:26,s:S1b}],
 2:[{f:141,s:S2a},{f:257,dur:26,s:S2b}],
 3:[{f:373,s:S3a},{f:425,dur:26,s:S3b}],
 4:[{f:478,s:S4a},{f:546,dur:26,s:S4b}],
 5:[{f:614,s:S5a},{f:709,dur:26,s:S5b}],
 6:[{f:804,s:S6a},{f:867,dur:26,s:S6b}],
 7:[{f:931,s:S7a},{f:1010,dur:26,s:S7b}],
 8:[{f:1090,s:S8a},{f:1167,dur:26,s:S8b}],
 9:[{f:1245,s:S9a},{f:1294,dur:26,s:S9b}],
 10:[{f:1343,s:S10a},{f:1400,dur:26,s:S10b}],
 11:[{f:1458,s:S11a},{f:1524,dur:26,s:S11b}],
 12:[{f:1591,s:S12a},{f:1642,dur:26,s:S12b}],
 13:[{f:1694,s:S13a},{f:1722,dur:26,s:S13b}],
 14:[{f:1750,s:S14a},{f:1811,dur:26,s:S14b}],
 15:[{f:1872,s:S15a},{f:1950,dur:26,s:S15b}],
};
const KICKS: [number, number][] = [[HIT, 0.45], [EXPLODE, 0.7]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
{f:0,cInf:7,focus:()=>[0,2.4,0]}, {f:141,cInf:5,focus:()=>[0,2,0]}, {f:373,cInf:8,focus:()=>[0,1.8,0]}, {f:478,cInf:7,focus:()=>[0,2,0]}, {f:614,cInf:6,focus:()=>[0,2.2,0]}, {f:804,cInf:5,focus:()=>[0,2.6,0]}, {f:931,cInf:7,focus:()=>[0,2.2,0]}, {f:1090,cInf:0,focus:()=>[0,2.8,0]}, {f:1245,cInf:6,focus:()=>[0,1.8,0]}, {f:1343,cInf:7,focus:()=>[0,2,0]}, {f:1458,cInf:5,focus:()=>[0,2.6,0]}, {f:1591,cInf:6,focus:()=>[0,2,0]}, {f:1694,cInf:6,focus:()=>[0,2,0]}, {f:1750,cInf:6,focus:()=>[0,2,0]}, {f:1872,cInf:6,focus:()=>[0,2.4,0]},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];

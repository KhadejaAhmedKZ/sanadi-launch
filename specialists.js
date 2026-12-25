// The nine specialists: words for the page, and a small animated 3D character for each.
import * as THREE from "three";
import { RoundedBoxGeometry } from "./vendor/RoundedBoxGeometry.js";

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0, ...o });
const glow = (color, k = 0.9) => mat(color, { emissive: color, emissiveIntensity: k });
const WHITE = "#f4fffd", INK = "#0b2530";
const sphere = (r) => (r < 0.2 ? new THREE.SphereGeometry(r, 14, 10) : new THREE.SphereGeometry(r, 32, 22));
const box = (w, h, d, r = 0.1) => new RoundedBoxGeometry(w, h, d, r > 0.12 ? 5 : 2, r);
const cyl = (a, b, h, s = 48) => new THREE.CylinderGeometry(a, b, h, s);

function add(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Two shiny eyes that blink and follow the pointer.
export function face(parent, x, y, z, gap = 0.26, size = 0.1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Group();
    e.position.x = s * gap;
    const ball = add(e, sphere(size), mat(INK, { roughness: 0.1 }));
    ball.scale.set(0.86, 1.2, 0.5);
    add(e, sphere(size * 0.3), new THREE.MeshBasicMaterial({ color: "#ffffff" }), size * 0.26, size * 0.46, size * 0.46);
    g.add(e);
    return e;
  });
  const smile = add(g, new THREE.TorusGeometry(gap * 0.36, size * 0.17, 10, 24, Math.PI), mat(INK, { roughness: 0.2 }), 0, -size * 1.1, 0);
  smile.rotation.z = Math.PI;
  parent.add(g);
  const offset = Math.random() * 5, home = g.position.clone();
  return (t, look) => {
    const b = (t + offset) % 4.3;
    eyes.forEach((e) => { e.scale.y = b < 0.14 ? 0.1 : 1; });
    g.position.x = home.x + look.x * 0.06;
    g.position.y = home.y + look.y * 0.05;
  };
}

function extrude(shape, depth, bevel = 0.12) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 14 });
  g.center();
  return g;
}

export function heartShape(k = 1) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    s[i ? "lineTo" : "moveTo"]((x / 16) * k, (y / 16) * k);
  }
  return s;
}

const builders = {
  // A shield whose light sweeps round it.
  safety(g, c) {
    const s = new THREE.Shape();
    s.moveTo(0, 1.05);
    s.bezierCurveTo(0.35, 0.82, 0.65, 0.74, 0.92, 0.72);
    s.bezierCurveTo(0.96, -0.1, 0.72, -0.72, 0, -1.12);
    s.bezierCurveTo(-0.72, -0.72, -0.96, -0.1, -0.92, 0.72);
    s.bezierCurveTo(-0.65, 0.74, -0.35, 0.82, 0, 1.05);
    add(g, extrude(s, 0.22, 0.13), mat(c));
    const inner = add(g, extrude(s, 0.05, 0.06), mat(WHITE), 0, 0, 0.2);
    inner.scale.set(0.76, 0.76, 1);
    const f = face(g, 0, 0.06, 0.36, 0.25, 0.115);
    const rings = [0, 1].map(() => add(g, new THREE.TorusGeometry(1.5, 0.028, 10, 90), glow(c)));
    return (t, look) => {
      f(t, look);
      rings.forEach((r, i) => { r.rotation.set(1.25 + i * 0.35, Math.sin(t * 0.9 + i * 2) * 0.5, 0); r.scale.setScalar(1 + Math.sin(t * 2 + i) * 0.04); });
    };
  },
  // A capsule that pops open, with tablets orbiting.
  medication(g, c) {
    const cap = new THREE.Group();
    cap.rotation.z = -0.5;
    g.add(cap);
    const half = (color, dir) => {
      const h = new THREE.Group();
      add(h, cyl(0.56, 0.56, 0.72), mat(color), 0, dir * 0.36, 0);
      const end = add(h, new THREE.SphereGeometry(0.56, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), mat(color), 0, dir * 0.72, 0);
      if (dir < 0) end.rotation.x = Math.PI;
      cap.add(h);
      return h;
    };
    const top = half(c, 1), low = half(WHITE, -1);
    const f = face(top, 0, 0.5, 0.55, 0.2, 0.095);
    const beads = Array.from({ length: 9 }, (_, i) => add(cap, sphere(0.1), glow(["#ffd9a8", "#5eead4", c][i % 3], 0.5)));
    const tabs = [0, 1, 2].map((i) => add(g, cyl(0.22, 0.22, 0.13), mat(i ? "#ffd9a8" : WHITE)));
    return (t, look) => {
      f(t, look);
      const open = Math.max(0, Math.sin(t * 0.9)) ** 2 * 0.42;
      top.position.y = open; low.position.y = -open;
      beads.forEach((b, i) => { const a = i * 2.4 + t * 2; b.position.set(Math.cos(a) * 0.3, (i / 8 - 0.5) * open * 1.7, Math.sin(a) * 0.3); b.scale.setScalar(Math.min(1, open * 6) + 0.001); });
      tabs.forEach((p, i) => { const a = t * 0.8 + i * 2.1; p.position.set(Math.cos(a) * 1.55, Math.sin(a * 1.3) * 0.5, Math.sin(a) * 1.1); p.rotation.set(a, a * 0.7, 0); });
    };
  },
  // A flask with rising bubbles.
  clinical(g, c) {
    const pts = [[0, -1], [0.78, -1], [0.92, -0.86], [0.88, -0.62], [0.32, 0.36], [0.3, 0.95], [0.4, 1.02]].map((p) => new THREE.Vector2(...p));
    const curve = new THREE.SplineCurve(pts.slice(1));
    const outline = [pts[0], ...curve.getPoints(40)];
    add(g, new THREE.LatheGeometry(outline, 56), mat("#d9fbff", { transparent: true, opacity: 0.32, side: THREE.DoubleSide, roughness: 0.05, depthWrite: false }));
    const liquid = outline.filter((p) => p.y < -0.12).map((p) => new THREE.Vector2(p.x * 0.9, p.y * 0.94));
    liquid.push(new THREE.Vector2(0, liquid[liquid.length - 1].y));
    add(g, new THREE.LatheGeometry(liquid, 56), glow(c, 0.28));
    add(g, new THREE.TorusGeometry(0.4, 0.07, 14, 48), mat(WHITE), 0, 1.02, 0).rotation.x = Math.PI / 2;
    const f = face(g, 0, -0.56, 0.84, 0.22, 0.1);
    const bub = Array.from({ length: 12 }, (_, i) => add(g, sphere(0.05 + (i % 4) * 0.025), glow(i % 3 ? c : WHITE, 0.7)));
    return (t, look) => {
      f(t, look);
      bub.forEach((b, i) => { const p = (t * 0.28 + i / 12) % 1; const w = p < 0.45 ? 0.4 * (1 - p) : 0.16; b.position.set(Math.sin(i * 2.7 + t) * w, -0.7 + p * 2.7, Math.cos(i * 3.1 + t) * w); b.scale.setScalar(Math.sin(p * Math.PI) + 0.01); });
      g.rotation.z = Math.sin(t * 1.1) * 0.09;
    };
  },
  // A calendar whose days light up one by one.
  operations(g, c) {
    add(g, box(1.9, 1.85, 0.34, 0.16), mat(WHITE), 0, -0.05, 0);
    add(g, box(1.92, 0.62, 0.42, 0.16), mat(c), 0, 0.66, 0);
    [-0.5, 0.5].forEach((x) => add(g, new THREE.TorusGeometry(0.16, 0.05, 12, 30), mat("#d6eef2", { metalness: 0.5 }), x, 1.02, 0.02).rotation.y = Math.PI / 2);
    const f = face(g, 0, 0.68, 0.24, 0.24, 0.095);
    const days = [];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) days.push(add(g, box(0.3, 0.27, 0.1, 0.045), mat("#cfe9ee"), -0.63 + k * 0.42, 0.1 - r * 0.36, 0.2));
    const on = glow(c, 0.45), off = days[0].material;
    return (t, look) => {
      f(t, look);
      const n = Math.floor(t * 2.2) % 12;
      days.forEach((d, i) => { const hit = i === n; d.material = hit ? on : off; d.position.z += ((hit ? 0.36 : 0.2) - d.position.z) * 0.14; });
    };
  },
  // Two speech bubbles, one thinking.
  engagement(g, c) {
    const bubble = (w, h, color, dir) => {
      const b = new THREE.Group();
      add(b, box(w, h, 0.5, 0.24), mat(color));
      const tail = add(b, new THREE.ConeGeometry(0.2, 0.5, 24), mat(color), dir * w * 0.26, -h / 2 - 0.1, 0);
      tail.rotation.z = Math.PI + dir * 0.35;
      g.add(b);
      return b;
    };
    const a = bubble(1.75, 1.2, c, -1), b = bubble(1.05, 0.7, WHITE, 1);
    const f = face(a, 0, 0.08, 0.27, 0.28, 0.115);
    const dots = [-1, 0, 1].map((i) => add(b, sphere(0.085), mat("#0e7490"), i * 0.26, 0, 0.27));
    return (t, look) => {
      f(t, look);
      a.position.set(-0.2, 0.28 + Math.sin(t * 1.5) * 0.06, 0);
      b.position.set(0.72, -0.72 + Math.sin(t * 1.5 + 1.6) * 0.08, 0.42);
      dots.forEach((d, i) => { d.position.y = Math.max(0, Math.sin(t * 5 - i * 0.7)) * 0.13; });
    };
  },
  // Bars that breathe, with a trend ball bouncing over them.
  analytics(g, c) {
    add(g, box(2.2, 0.2, 0.85, 0.09), mat(WHITE), 0, -1, 0);
    const bars = [0.8, 1.25, 1.05, 1.75].map((h, i) => { const b = add(g, box(0.4, 1, 0.42, 0.1), i === 3 ? glow(c, 0.2) : mat(["#a5e9f5", "#6fd3e6", "#a5e9f5"][i]), -0.76 + i * 0.505, 0, 0); b.userData.h = h; return b; });
    const f = face(g, 0.755, 0.35, 0.24, 0.1, 0.062);
    const ball = add(g, sphere(0.15), glow("#ffb877", 0.6));
    return (t, look) => {
      f(t, look);
      const tops = bars.map((b, i) => { const h = b.userData.h * (1 + (i === 3 ? 0.03 : 0.13) * Math.sin(t * 1.7 + i * 1.3)); b.scale.y = h; b.position.y = -0.9 + h / 2; return -0.9 + h; });
      const p = (t * 0.9) % 6, q = p < 3 ? p : 6 - p, i = Math.min(2, Math.floor(q)), k = q - i;
      ball.position.set(-0.76 + q * 0.505, tops[i] + (tops[i + 1] - tops[i]) * k + 0.16 + Math.sin(k * Math.PI) * 0.45, 0);
    };
  },
  // A dumbbell doing its reps.
  rehabilitation(g, c) {
    const d = new THREE.Group();
    g.add(d);
    const lay = (m) => { m.rotation.z = Math.PI / 2; return m; };
    lay(add(d, cyl(0.13, 0.13, 2.1), mat("#d6eef2", { metalness: 0.6 })));
    [-1, 1].forEach((s) => {
      lay(add(d, cyl(0.72, 0.72, 0.3), mat(c), s * 0.66, 0, 0));
      lay(add(d, cyl(0.5, 0.5, 0.24), mat(WHITE), s * 0.94, 0, 0));
    });
    const mid = add(d, sphere(0.46), mat(WHITE));
    const f = face(mid, 0, 0.04, 0.42, 0.15, 0.08);
    const arc = add(g, new THREE.TorusGeometry(1.5, 0.045, 12, 90, Math.PI * 1.3), glow(c, 0.8));
    return (t, look) => {
      f(t, look);
      const rep = Math.sin(t * 1.9);
      d.position.y = rep * 0.36; d.rotation.z = Math.sin(t * 0.95) * 0.14;
      arc.rotation.z = -t * 0.9; arc.rotation.x = 0.25;
    };
  },
  // A big and a little figure, side by side, with a heart between them.
  caregiver(g, c) {
    const person = (k, color, x) => {
      const p = new THREE.Group();
      add(p, new THREE.CapsuleGeometry(0.46, 0.55, 12, 36), mat(color), 0, -0.35, 0);
      const head = add(p, sphere(0.42), mat("#ffe0c4"), 0, 0.72, 0.02);
      p.scale.setScalar(k); p.position.set(x, 0, 0); g.add(p);
      return { p, f: face(head, 0, 0.04, 0.405, 0.15, 0.07) };
    };
    const a = person(1.05, c, -0.5), b = person(0.78, "#5eead4", 0.55);
    const h = add(g, extrude(heartShape(0.24), 0.08, 0.05), glow("#ff7d86", 0.5), 0.1, 1.3, 0.2);
    return (t, look) => {
      a.f(t, look); b.f(t + 1, look);
      a.p.rotation.z = -0.05 + Math.sin(t * 1.4) * 0.06; b.p.rotation.z = 0.06 + Math.sin(t * 1.4 + 0.5) * 0.09;
      b.p.position.y = -0.2 + Math.abs(Math.sin(t * 2.8)) * 0.1;
      h.scale.setScalar(1 + Math.max(0, Math.sin(t * 3.4)) * 0.28); h.position.y = 1.3 + Math.sin(t * 1.2) * 0.07;
    };
  },
  // A speaker sending out rings of sound.
  accessibility(g, c) {
    const s = new THREE.Group();
    g.add(s);
    add(s, box(1.35, 1.85, 0.8, 0.28), mat(c), -0.1, 0, 0);
    const cone = add(s, new THREE.SphereGeometry(0.46, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), mat(WHITE), -0.1, -0.4, 0.33);
    cone.rotation.x = Math.PI / 2; cone.scale.y = 0.5;
    add(s, new THREE.TorusGeometry(0.48, 0.07, 14, 48), mat("#0e7490"), -0.1, -0.4, 0.4);
    const f = face(s, -0.1, 0.5, 0.43, 0.24, 0.11);
    const waves = [0, 1, 2].map(() => add(g, new THREE.TorusGeometry(0.6, 0.035, 10, 60), glow(c, 0.9)));
    waves.forEach((w) => { w.material = w.material.clone(); w.material.transparent = true; });
    return (t, look) => {
      f(t, look);
      cone.scale.setScalar(1 + Math.sin(t * 7) * 0.05); cone.scale.y *= 0.5;
      s.rotation.z = Math.sin(t * 2.2) * 0.05;
      waves.forEach((w, i) => { const p = (t * 0.45 + i / 3) % 1; w.position.set(-0.1, -0.4, 0.45 + p * 1.1); w.scale.setScalar(0.8 + p * 1.5); w.material.opacity = (1 - p) * 0.9; });
    };
  },
};

export const SPECIALISTS = [
  { id: "safety", color: "#ff6f69", name: "Safety", job: "Always reads first", text: "Checks every message for danger signs. In an emergency, it says to call 998 and alerts your carers in the app.", ask: "I have pain in my chest." },
  { id: "medication", color: "#ffa04d", name: "Medicines", job: "Never loses count", text: "Compares this week’s doses with last week’s, and points out any you missed.", ask: "Did I take my evening pills this week?" },
  { id: "clinical", color: "#4fcfff", name: "Clinical", job: "Explains it simply", text: "Explains lab results and health questions in plain words, and shows the source.", ask: "What does my cholesterol result mean?" },
  { id: "operations", color: "#6c9dff", name: "Appointments", job: "Plans the visit", text: "Prepares your next booking. Nothing is booked until you confirm.", ask: "Can I see Dr. Layla next week?" },
  { id: "engagement", color: "#b184ff", name: "Symptoms", job: "Remembers how you felt", text: "Looks back at the pain and symptoms you noted, so you don’t have to.", ask: "My knee hurts more than last week." },
  { id: "analytics", color: "#35c4e6", name: "Trends", job: "Spots small changes", text: "Compares your daily check-ins with what is normal for you.", ask: "Am I getting better?" },
  { id: "rehabilitation", color: "#62d873", name: "Recovery", job: "Cheers you on", text: "Follows your exercises and suggests a gentle next step.", ask: "Which knee exercise should I do today?" },
  { id: "caregiver", color: "#ff7fac", name: "Family", job: "Keeps loved ones close", text: "Checks what you agreed to share before anything goes to your family.", ask: "Can Omar remind me tonight?" },
  { id: "accessibility", color: "#2fdcc3", name: "Accessibility", job: "Speaks your way", text: "Plain words, read aloud, in English, Arabic or Urdu.", ask: "Please read it to me." },
];

export function buildSpecialist(s) {
  const root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  return { root, body, update: builders[s.id](body, s.color) };
}

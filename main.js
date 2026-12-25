import * as THREE from "three";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";
import { SPECIALISTS, buildSpecialist, face, heartShape } from "./specialists.js?v=4";

const $ = (s) => document.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v); };
const lerp = (a, b, k) => a + (b - a) * k;
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const N = SPECIALISTS.length;

/* ---------- page: works even without 3D ---------- */
const steps = [...document.querySelectorAll(".step")];
const picker = $("#picker"), team = $("#specialists"), agent = $("#agent"), pages = $("#team-pages");
let current = -1;

const el = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
SPECIALISTS.forEach((s) => {
  // one full page each
  const page = el("article", "card copy", ""), name = el("h3", "", "");
  page.style.setProperty("--c", s.color);
  name.setAttribute("aria-label", s.name);
  [...s.name].forEach((c, i) => { const ch = el("span", "ch", c); ch.ariaHidden = "true"; ch.style.setProperty("--i", i); name.append(ch); });
  page.append(name, el("p", "job", s.job), el("p", "", s.text), el("p", "ask", `“${s.ask}”`));
  pages.append(page);

  const b = el("button", "", s.name);
  b.type = "button";
  b.style.setProperty("--c", s.color);
  b.addEventListener("click", () => page.scrollIntoView({ behavior: calm ? "auto" : "smooth" }));
  picker.append(b);
});
const cards = [...pages.children];
const fades = [...steps, ...cards];

function showSpecialist(i) {
  if (i === current) return;
  current = i;
  [...picker.children].forEach((b, k) => b.setAttribute("aria-pressed", k === i));
  const b = picker.children[i];
  if (picker.scrollWidth > picker.clientWidth) picker.scrollTo({ left: b.offsetLeft - picker.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" });
}

const at = { y: 0, hero: 0, team: 0, stage: 0, step: 0 };
function readScroll() {
  const vh = innerHeight, y = scrollY, proof = $("#proof"), final = $("#final");
  at.y = y;
  at.hero = clamp(y / vh);
  const mid = y + vh / 2;
  at.team = clamp((mid - team.offsetTop) / (cards[0].offsetHeight * N));
  const into = (el, from) => smooth((y - (el.offsetTop - vh * from)) / (vh * from));
  // 0 hero, 1 specialists, 2 agent, 3 results, 4 goodbye
  at.stage = into(team, 0.9) + into(agent, 0.7) + into(proof, 0.8) + into(final, 1);
  at.step = Math.max(0, steps.findLastIndex((s) => agent.offsetTop + s.offsetTop <= mid));
  steps.forEach((s, i) => { s.classList.toggle("on", i <= at.step); });
  // on phones the 3D sits above the words, so words fade out before they reach it
  const phone = innerWidth <= 860;
  fades.forEach((p) => {
    const top = p.getBoundingClientRect().top;
    if (top < vh && top > -vh) p.style.opacity = phone ? 1 - smooth((-top / vh - 0.04) / 0.18) : 1;
    if (top < vh * 0.7) p.classList.add("seen");
  });
  picker.classList.toggle("in", y > team.offsetTop - vh * 0.35 && y < agent.offsetTop - vh * 0.8);
  showSpecialist(Math.min(N - 1, Math.floor(at.team * N)));
  $("#nav").classList.toggle("solid", y > 40);
  const img = $(".people img");
  if (!calm) { const r = img.parentElement.getBoundingClientRect(); img.style.transform = `scale(${1.22 - 0.2 * clamp(1 - r.top / vh)})`; }
}
addEventListener("scroll", readScroll, { passive: true });
addEventListener("resize", readScroll);
readScroll();

// Sections rise into place, and the results count up, the first time you reach them.
if (!calm) {
  const rise = document.querySelectorAll(".proof .copy>:not(dl),.proof dl>div,.people-head>*,.people figure,.roles article,.people>.fine,.final .copy>*,.foot>*");
  const seenIt = new IntersectionObserver((list) => {
    list.filter((e) => e.isIntersecting).forEach(({ target: el }, i) => {
      seenIt.unobserve(el);
      el.style.setProperty("--d", `${i * 0.09}s`);
      el.classList.add("shown"); el.classList.remove("wait");
      const dd = el.querySelector?.("dd");
      if (!dd) return;
      const node = dd.firstChild, end = parseInt(node.data), tail = node.data.replace(/^\d+/, ""), t0 = performance.now();
      const tick = (t) => { const p = clamp((t - t0) / 1500); node.data = Math.round(end * (1 - (1 - p) ** 4)) + tail; if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
      setTimeout(() => { node.data = end + tail; }, 1900);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  rise.forEach((el) => { el.classList.add("wait"); seenIt.observe(el); });
}

let burst = 0;
$("#yes").onclick = () => { burst = 1; $("#result").textContent = "Done. That’s the whole idea: Sanadi prepares, you decide."; };
$("#no").onclick = () => { $("#result").textContent = "No problem. Nothing was booked and nothing was sent."; };

// The app's free server sleeps when idle. Wake it now, so it is ready by the time someone opens Sanadi.
if (location.hostname !== "localhost") fetch("https://sanadi-ai-three.vercel.app/api/health", { mode: "no-cors", credentials: "omit" }).catch(() => {});

/* ---------- 3D ---------- */
try { start3d(); } catch (e) { console.warn("3D is not available:", e.message); document.body.classList.add("no3d"); }

function start3d() {
  const canvas = $("#scene");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  const key = new THREE.DirectionalLight("#fff1dc", 1.55); key.position.set(4, 6, 8);
  const rim = new THREE.DirectionalLight("#ffffff", 1.6); rim.position.set(-6, 2, -5);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 80);
  const world = new THREE.Group();
  scene.add(world);

  /* the heart: Sanad */
  const heart = new THREE.Group();
  const hg = new THREE.ExtrudeGeometry(heartShape(1), { depth: 0.34, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.26, bevelSegments: 14, curveSegments: 40 });
  hg.center();
  const heartMat = new THREE.MeshPhysicalMaterial({ color: "#3fdcc4", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, emissive: "#17b8a4", emissiveIntensity: 0.28 });
  heart.add(new THREE.Mesh(hg, heartMat));
  const heartFace = face(heart, 0, 0.12, 0.45, 0.34, 0.135);
  world.add(heart);

  /* specialists */
  const crew = SPECIALISTS.map((s) => { const c = buildSpecialist(s); world.add(c.root); return c; });

  /* light threads from the heart to the specialists at work */
  const threads = SPECIALISTS.map((s) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), new THREE.MeshBasicMaterial({ color: s.color, transparent: true, opacity: 0, depthWrite: false }));
    world.add(m);
    return m;
  });

  /* sparkles: heart -> tunnel -> eight-point star */
  const small = innerWidth < 860;
  const COUNT = small ? 5200 : 11000;
  const pHeart = new Float32Array(COUNT * 3), pWide = new Float32Array(COUNT * 3), pStar = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT * 3);
  const f = (r, A, B) => (A * r * r - 1) ** 3 - B * r ** 5;
  for (let i = 0; i < COUNT; i++) {
    const j = i * 3;
    if (i < COUNT * 0.8) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.2832, q = Math.sqrt(1 - u * u);
      const x = q * Math.cos(a), y = q * Math.sin(a), z = u; // z is up in this formula
      const A = x * x + 2.25 * y * y + z * z, B = x * x * z ** 3 + 0.1125 * y * y * z ** 3;
      let lo = 0, hi = 2;
      for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; f(m, A, B) < 0 ? (lo = m) : (hi = m); }
      const r = lo * (1.03 + Math.random() ** 4 * 0.4);
      // keep the face clear: sparkles there sit behind the heart instead
      const front = Math.abs(x * r) < 0.7 && Math.abs(z * r - 0.08) < 0.5;
      pHeart.set([x * r * 1.55, z * r * 1.55, (front ? -Math.abs(y) : y) * r * 1.55], j);
    } else { // a loose halo of dust
      const a = Math.random() * 6.2832, r = 2.2 + Math.random() ** 1.6 * 4.5;
      pHeart.set([Math.cos(a) * r, (Math.random() - 0.5) * 1.2 + Math.sin(a) * r * 0.32, Math.sin(a) * r], j);
    }
    const a = Math.random() * 6.2832, r = 2.6 + Math.random() ** 0.7 * 9;
    pWide.set([Math.cos(a) * r, Math.sin(a) * r * 0.8, -16 + Math.random() * 25], j);
    // khatim star: outline of two crossed squares, repeated at three sizes
    const sq = Math.random() < 0.5 ? 0 : Math.PI / 4, size = [1.5, 2.5, 3.7][i % 3], side = Math.floor(Math.random() * 4), e = Math.random() * 2 - 1;
    const px = [e, 1, -e, -1][side] * size, py = [1, -e, -1, e][side] * size;
    pStar.set([px * Math.cos(sq) - py * Math.sin(sq) + (Math.random() - 0.5) * 0.07, px * Math.sin(sq) + py * Math.cos(sq) + (Math.random() - 0.5) * 0.07, (Math.random() - 0.5) * 0.3], j);
    seed.set([Math.random(), Math.random(), Math.random()], j);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pHeart, 3));
  pg.setAttribute("aWide", new THREE.BufferAttribute(pWide, 3));
  pg.setAttribute("aStar", new THREE.BufferAttribute(pStar, 3));
  pg.setAttribute("aSeed", new THREE.BufferAttribute(seed, 3));
  const U = { uT: { value: 0 }, uWide: { value: 0 }, uStar: { value: 0 }, uBeat: { value: 0 }, uBurst: { value: 0 }, uPx: { value: 1 }, uSide: { value: 1 }, uAlpha: { value: 1 } };
  const sparkles = new THREE.Points(pg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aWide,aStar,aSeed;uniform float uT,uWide,uStar,uBeat,uBurst,uPx,uSide;varying vec3 vC;varying float vA,vS;
      void main(){float d=aSeed.x*.45;float w=smoothstep(d,d+.55,uWide),s=smoothstep(d,d+.55,uStar);
      vec3 h=position*(1.+uBeat*(.05+.09*aSeed.y));
      vec3 wd=aWide;wd.x+=sin(uT*.3+aSeed.y*6.28)*.35;wd.y+=cos(uT*.25+aSeed.z*6.28)*.35;
      float a=uT*.05;vec3 st=vec3(aStar.x*cos(a)-aStar.y*sin(a),aStar.x*sin(a)+aStar.y*cos(a),aStar.z);
      vec3 p=mix(mix(h,wd,w),st,s);
      p+=normalize(position+.001)*uBurst*(1.+3.*aSeed.x);
      p+=.03*vec3(sin(uT+aSeed.x*40.),cos(uT*1.1+aSeed.y*40.),sin(uT*.9+aSeed.z*40.));
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      float tw=pow(.5+.5*sin(uT*(1.2+aSeed.y*3.)+aSeed.z*6.28),6.);
      float big=step(.94,aSeed.y);
      vS=big;gl_PointSize=min(90.,uPx*(1.+2.*aSeed.z+big*(4.+9.*tw))/-mv.z);
      vec2 sc=gl_Position.xy/gl_Position.w;float clear=uSide>.5?smoothstep(-.22,.12,sc.x):smoothstep(-.12,.14,sc.y);
      vA=(.5+.5*tw)*smoothstep(.4,2.5,-mv.z)*mix(.05,1.,clear);
      vC=aSeed.x<.44?vec3(.05,.72,.64):aSeed.x<.62?vec3(.2,.72,.95):aSeed.x<.78?vec3(1.,.62,.2):aSeed.x<.9?vec3(1.,.42,.55):vec3(.62,.45,1.);}`,
    fragmentShader: `uniform float uAlpha;varying vec3 vC;varying float vA,vS;
      void main(){vec2 q=gl_PointCoord-.5;float r=length(q);float dotv=smoothstep(.5,.0,r);
      float ray=max(0.,1.-abs(q.x)*22.)*max(0.,1.-abs(q.y)*2.1)+max(0.,1.-abs(q.y)*22.)*max(0.,1.-abs(q.x)*2.1);
      float v=mix(dotv*dotv,ray+pow(dotv,6.),vS);
      gl_FragColor=vec4(vC,clamp(v*1.35,0.,1.)*vA*uAlpha);}`,
  }));
  sparkles.frustumCulled = false;
  world.add(sparkles);

  /* glassy bubbles: they give the zoom its depth */
  const bubbles = Array.from({ length: small ? 9 : 16 }, (_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({ color: ["#6ff0d2", "#a6ecff", "#ffc3d3", "#c9b8ff"][i % 4], emissive: ["#6ff0d2", "#a6ecff", "#ffc3d3", "#c9b8ff"][i % 4], emissiveIntensity: 0.35, roughness: 0.08, transparent: true, opacity: 0.42, depthWrite: false }));
    const a = i * 2.4;
    m.userData = { x: small ? Math.cos(a) * 1.7 : 0.6 + Math.cos(a) * (2.3 + (i % 3) * 0.4), y: small ? 0.3 + Math.abs(Math.sin(a)) * 1.6 : Math.sin(a) * (2 + (i % 4) * 0.5), z: -9 + ((i * 5) % 16), r: 0.1 + (i % 5) * 0.075, k: i };
    world.add(m);
    return m;
  });

  /* a pop of sparkles when a new specialist jumps in */
  const popN = 90, popDir = new Float32Array(popN * 3);
  for (let i = 0; i < popN; i++) { const a = Math.random() * 6.2832, r = 0.6 + Math.random() * 0.8; popDir.set([Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.3) * 0.9], i * 3); }
  const popG = new THREE.BufferGeometry();
  popG.setAttribute("position", new THREE.BufferAttribute(popDir, 3));
  const popU = { uP: { value: 1 }, uPx: U.uPx, uC: { value: new THREE.Color() } };
  const pop = new THREE.Points(popG, new THREE.ShaderMaterial({
    uniforms: popU, transparent: true, depthWrite: false,
    vertexShader: `uniform float uP,uPx;varying float vA;void main(){float e=1.-pow(1.-uP,3.);vec3 p=position*(1.1+e*2.1);p.y-=uP*uP*.7;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uPx*(3.+9.*fract(position.x*37.))*(1.-uP)/-mv.z;vA=1.-uP*uP;}`,
    fragmentShader: `uniform vec3 uC;varying float vA;void main(){vec2 q=abs(gl_PointCoord-.5);float s=max(0.,1.-(sqrt(q.x)+sqrt(q.y))*1.42);gl_FragColor=vec4(uC,min(1.,s*4.)*vA);}`,
  }));
  pop.frustumCulled = false;
  world.add(pop);

  /* sizes */
  let wide = true, viewW = 12, quality = 1, slow = 0, seen = 0;
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75) * quality);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    wide = w > 860;
    viewW = 2 * 13 * Math.tan((35 * Math.PI) / 360) * camera.aspect;
    U.uSide.value = wide ? 1 : 0;
    U.uPx.value = h * renderer.getPixelRatio() * 0.036;
  }
  addEventListener("resize", resize);
  resize();

  const look = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  addEventListener("pointermove", (e) => { aim.x = (e.clientX / innerWidth) * 2 - 1; aim.y = 1 - (e.clientY / innerHeight) * 2; }, { passive: true });

  // Where specialist i stands in each part of the page: [x, y, z, size, spin]
  const busy = [[], [0], [1, 4, 6], [3, 7]];
  const active = SPECIALISTS.map(() => 0);
  function orbit(i, t, R, size) {
    const a = (i / N) * Math.PI * 2 + t * 0.22;
    return [Math.cos(a) * R, Math.sin(a) * R * 0.42 + Math.sin(a * 2 + t * 0.6) * 0.16, Math.sin(a) * -R * 0.75, size, 0];
  }
  function circle(i, t) {
    const a = (i / N) * Math.PI * 2 + Math.PI / 2, k = active[i], R = wide ? 2.5 : 1.42;
    return [Math.cos(a) * R, Math.sin(a) * R * (wide ? 1 : 1.06) + Math.sin(t + i) * 0.05, k * 0.7, (wide ? 0.4 : 0.22) * (1 + k * 0.55), 0];
  }
  function carousel(i, idx) {
    let d = i - idx;
    d = ((d + N * 1.5) % N) - N / 2;
    const near = smooth(1 - Math.abs(d)), a = d * 0.66;
    const R = wide ? 4.6 : 3.4;
    return [Math.sin(a) * R * (wide && d < 0 ? 0.66 : 1), -Math.abs(d) * 0.12 + near * 0.05, Math.cos(a) * R - R + near * 1.4, (wide ? 0.62 : 0.4) + near * (wide ? 0.82 : 0.42), d * 0.5];
  }
  function drift(i, t) {
    const a = (i / N) * Math.PI * 2 + 0.3;
    const w = a + t * 0.05;
    return wide ? [Math.cos(w) * 1.75, Math.sin(w) * 2.75 + Math.sin(t * 0.7 + i) * 0.1, -1, 0.34, Math.sin(t * 0.5 + i) * 0.5]
      : [Math.cos(w) * viewW * 0.48, Math.sin(w) * 3.4, -3, 0.0001, 0];
  }
  const mix = (A, B, k) => A.map((v, n) => lerp(v, B[n], k));

  const s = { stage: at.stage, hero: 0, idx: 0, agent: 0 };
  const from = new THREE.Vector3(), to = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const clock = new THREE.Clock();
  let T = 0, idle = false, intro = calm ? 9 : 0, front = current;
  const spin = SPECIALISTS.map(() => 1); // 0 to 1: how far through its entrance each one is
  const spring = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2 ** (-9 * p) * Math.sin((p * 8 - 0.75) * 2.0944) * 1);
  let popT = 1;

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), k = 1 - Math.exp(-dt * 6);
    T += calm ? 0 : dt;
    intro += dt;
    popT = Math.min(1, popT + dt / 1.1);
    const covered = $("#people").getBoundingClientRect();
    idle = document.hidden || (covered.top <= 0 && covered.bottom >= innerHeight);
    if (idle) return;

    s.stage = lerp(s.stage, at.stage, calm ? 1 : k);
    // Rest on each specialist, then glide to the next.
    const raw = at.team * N - 0.5, base = Math.floor(raw), fr = raw - base;
    const target = clamp(base + smooth((fr - 0.28) / 0.44), 0, N - 1);
    s.idx = lerp(s.idx, target, calm ? 1 : k);
    look.x = lerp(look.x, aim.x, k * 0.6); look.y = lerp(look.y, aim.y, k * 0.6);
    burst = Math.max(0, burst - dt * 0.55);

    const st = s.stage, seg = Math.min(3, Math.floor(st)), m = st - seg;
    const b = (T * 1.1) % 1, beat = calm ? 0 : Math.exp(-((b - 0.12) ** 2) * 160) + 0.55 * Math.exp(-((b - 0.36) ** 2) * 160);
    const step = at.stage > 1.6 && at.stage < 2.5 ? at.step : 0;
    const fly = Math.sin(clamp(st) * Math.PI); // the zoom through the heart

    // the whole scene sits right of the words on a computer, above them on a phone
    const side = wide ? viewW * 0.235 : 0, lift = wide ? 0 : 1.55;
    const spots = [[side, lift], [side * 0.96, lift + (wide ? 0.15 : -0.05)], [side * 1.02, lift + 0.1], [wide ? viewW * 0.345 : 0, 0], [side, lift]];
    world.position.set(lerp(spots[seg][0], spots[seg + 1][0], m), lerp(spots[seg][1], spots[seg + 1][1], m), 0);

    world.scale.setScalar(wide ? clamp(viewW / 14.4, 0.6, 1) : 1);
    const R0 = wide ? 2.85 : 1.7, S0 = wide ? 0.36 : 0.21;
    if (front !== current) {
      front = current;
      if (!calm && st > 0.6 && st < 1.4) { spin[front] = 0; popT = 0; popU.uC.value.set(SPECIALISTS[front].color); }
    }
    popU.uP.value = popT;
    pop.visible = popT < 1;
    pop.position.set(0, 0, 1);
    pop.scale.setScalar(wide ? 1 : 0.6);
    bubbles.forEach((b) => {
      const u = b.userData, show = 1 - clamp(st - 2.2) + clamp(st - 3);
      b.position.set(u.x + Math.sin(T * 0.4 + u.k) * 0.25, u.y + Math.sin(T * 0.55 + u.k * 2) * 0.35, u.z + clamp(st) * 3 + clamp(st - 1) * 2);
      b.scale.setScalar(Math.max(0.0001, u.r * show * clamp(intro - 0.6)));
    });
    crew.forEach((c, i) => {
      active[i] = lerp(active[i], busy[step].includes(i) ? 1 : 0, k * 0.6);
      const L = [() => orbit(i, T, R0, S0), () => carousel(i, s.idx), () => circle(i, T), () => drift(i, T), () => orbit(i, T, R0, S0)];
      const p = m < 0.001 ? L[seg]() : mix(L[seg](), L[seg + 1](), m);
      c.root.position.set(p[0], p[1], p[2]);
      if (seg === 0) { const q = c.root.position; q.multiplyScalar(1 + fly * 0.9); if (wide && q.x < 0) q.x *= 1 - fly * 0.62; }
      const born = seg === 0 ? spring((intro - 0.35 - i * 0.09) / 1.3) : 1;
      if (born < 1.2 && seg === 0) c.root.position.multiplyScalar(born);
      spin[i] = Math.min(1, spin[i] + dt / 0.95);
      const turn = 1 - (1 - spin[i]) ** 3, jump = Math.sin(spin[i] * Math.PI);
      const hop = calm ? 0 : Math.sin(T * 2.1 + i * 1.3) * 0.022; // soft squash and stretch
      c.root.position.y += jump * 0.42;
      const size = Math.max(0.0001, p[3] * born);
      c.root.scale.set(size * (1 - hop - jump * 0.07), size * (1 + hop + jump * 0.12), size);
      c.root.rotation.set(-look.y * 0.16, p[4] - (1 - turn) * Math.PI * 2 + look.x * 0.28 + Math.sin(T * 0.8 + i) * 0.16, Math.sin(T * 1.3 + i * 2) * 0.05 + jump * 0.12);
      c.update(T + i * 1.7, look);

      const th = threads[i], on = active[i] * (st > 1.7 && st < 2.4 ? 1 : 0);
      th.visible = on > 0.02;
      if (th.visible) {
        to.copy(c.root.position); from.set(0, 0, 0);
        th.position.copy(from).lerp(to, 0.5); th.scale.y = from.distanceTo(to);
        th.quaternion.setFromUnitVectors(up, to.normalize());
        th.material.opacity = on * (0.5 + 0.4 * Math.sin(T * 5 + i));
      }
    });

    const hs = [wide ? 1.12 : 0.72, 0, wide ? 0.85 : 0.46, 0, wide ? 1.12 : 0.72];
    heart.scale.setScalar(Math.max(0.0001, lerp(hs[seg], hs[seg + 1], m) * (1 + beat * 0.07) * spring((intro - 0.1) / 1.4)));
    heart.visible = heart.scale.x > 0.01;
    heart.rotation.set(-look.y * 0.18, look.x * 0.35 + Math.sin(T * 0.6) * 0.14, 0);
    heartFace(T, look);

    const wideMix = [0, 1, 1, 0, 0], starMix = [0, 0, 0, 1, 0], al = [1, 0.6, 0.75, wide ? 0.8 : 0.28, 1];
    U.uT.value = T + 10;
    U.uWide.value = lerp(wideMix[seg], wideMix[seg + 1], m);
    U.uStar.value = lerp(starMix[seg], starMix[seg + 1], m);
    U.uAlpha.value = lerp(al[seg], al[seg + 1], m) * clamp(intro / 1.2);
    U.uBeat.value = beat * (1 - U.uWide.value);
    U.uBurst.value = Math.sin(burst * Math.PI) * 1.2 + 2.4 * (1 - smooth(intro / 1.6));
    const near1 = U.uWide.value < 1 || U.uStar.value > 0;
    sparkles.scale.setScalar(lerp(lerp(1, wide ? 1 : 0.68, near1 ? 1 : 0), wide ? 0.6 : 0.68, U.uStar.value));
    sparkles.rotation.y = seg === 0 && !calm ? Math.sin(T * 0.4) * 0.22 * (1 - m) : 0;

    // travelling between specialists: pull back, swing across, then zoom in on the next one
    const visiting = calm ? 0 : 1 - clamp(Math.abs(st - 1) * 2), way = s.idx - Math.floor(s.idx), travel = Math.sin(way * Math.PI) * visiting;
    const zoom = visiting * (wide ? 0.9 : 0.5) - travel * (wide ? 3.2 : 2.4) + fly * (wide ? 7 : 5.4) - 1.4 * (1 - smooth(intro / 1.8));
    camera.position.set(look.x * 0.35 + world.position.x * fly * 0.55 + Math.sin(way * Math.PI * 2) * visiting * (wide ? 0.7 : 0.35), look.y * 0.22 + world.position.y * fly * 0.5, 13 - zoom);
    camera.rotation.z = fly * 0.12 + Math.sin(way * Math.PI * 2) * visiting * 0.05;
    renderer.render(scene, camera);
    if (seen === 0) document.body.classList.add("ready");
    // On slower computers, draw fewer pixels so the motion stays smooth.
    if (++seen > 30) slow = lerp(slow, dt, 0.05);
    if (slow > 0.024 && quality > 0.65 && seen > 90) { quality = Math.max(0.65, quality - 0.17); seen = 31; slow = 0.016; resize(); }
  }
  frame();
  renderer.setAnimationLoop(frame);
  if (location.hostname === "localhost") window.__s = { s, at, renderer, q: () => quality };
}

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  LineSegments,
  OrthographicCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
} from "three";

/* A request graph: right-angle routes between small service nodes. Requests
   travel the routes as points of light and often hop on from the node they
   reach. Routes near the pointer light up and requests start there more often.
   Coordinates are CSS pixels with y pointing down. */

type Point = [number, number];
type Route = { points: Point[]; marks: number[]; length: number; ends: [number, number] };
type Pulse = { route: Route; reverse: boolean; s: number; speed: number; arrived: boolean };

const TAIL = 72;
const MAX_PULSES = 28;
const COBALT = "vec3(0.36, 0.5, 1.0)";
const LIGHT = "vec3(0.8, 0.86, 1.0)";

const routeVertex = /* glsl */ `
  attribute float aDist;
  attribute float aLength;
  attribute float aDelay;
  uniform float uTime;
  varying float vDist;
  varying float vDrawn;
  varying vec2 vPos;
  void main() {
    float t = clamp((uTime - aDelay) / 0.9, 0.0, 1.0);
    vDrawn = (1.0 - pow(1.0 - t, 3.0)) * aLength;
    vDist = aDist;
    vPos = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const routeFragment = /* glsl */ `
  uniform vec2 uPointer;
  uniform float uPointerStrength;
  uniform float uOpacity;
  varying float vDist;
  varying float vDrawn;
  varying vec2 vPos;
  void main() {
    if (vDist > vDrawn) discard;
    float d = distance(vPos, uPointer);
    float glow = exp(-d * d / 45000.0) * uPointerStrength;
    gl_FragColor = vec4(mix(${COBALT}, ${LIGHT}, glow), (0.2 + glow * 0.45) * uOpacity);
  }
`;
const nodeVertex = /* glsl */ `
  attribute float aDelay;
  attribute float aFlash;
  uniform float uTime;
  uniform float uScale;
  varying float vShown;
  varying float vFlash;
  void main() {
    vShown = clamp((uTime - aDelay) / 0.5, 0.0, 1.0);
    vFlash = aFlash;
    gl_PointSize = (7.0 + aFlash * 3.0) * uScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
// A node is an outlined square that fills with light when a request lands.
const nodeFragment = /* glsl */ `
  uniform float uOpacity;
  varying float vShown;
  varying float vFlash;
  void main() {
    vec2 c = abs(gl_PointCoord - 0.5);
    float edge = step(0.36, max(c.x, c.y));
    float body = max(edge * 0.55, vFlash);
    gl_FragColor = vec4(mix(${COBALT}, ${LIGHT}, vFlash), body * vShown * uOpacity);
  }
`;
const trailVertex = /* glsl */ `
  attribute float aAlpha;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const trailFragment = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    gl_FragColor = vec4(mix(${COBALT}, ${LIGHT}, vAlpha), vAlpha * vAlpha * uOpacity);
  }
`;
const headVertex = /* glsl */ `
  attribute float aAlpha;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    gl_PointSize = 11.0 * uScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const headFragment = /* glsl */ `
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = exp(-d * d * 5.0);
    gl_FragColor = vec4(${LIGHT}, glow * vAlpha * uOpacity);
  }
`;

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

export function buildGraph(width: number, height: number, cell: number) {
  const rand = seeded(11);
  const cols = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;
  const ox = (width - (cols - 1) * cell) / 2;
  const oy = (height - (rows - 1) * cell) / 2;
  const nodes: Point[] = [];
  const taken = new Set<number>();
  const count = Math.round(cols * rows * 0.17);
  while (nodes.length < count) {
    const c = Math.floor(rand() * cols);
    const r = Math.floor(rand() * rows);
    if (taken.has(r * cols + c)) continue;
    taken.add(r * cols + c);
    nodes.push([ox + c * cell, oy + r * cell]);
  }
  const routes: Route[] = [];
  const linked = new Set<string>();
  const degree = nodes.map(() => 0);
  nodes.forEach((a, i) => {
    const near = nodes
      .map((b, j) => ({ j, d: Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) }))
      .filter(({ j, d }) => j !== i && d <= cell * 4)
      .sort((x, y) => x.d - y.d)
      .slice(0, 2);
    for (const { j } of near) {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`;
      if (linked.has(key) || degree[i] > 2 || degree[j] > 2) continue;
      linked.add(key);
      degree[i]++;
      degree[j]++;
      const b = nodes[j];
      const straight = a[0] === b[0] || a[1] === b[1];
      const corner: Point = rand() < 0.5 ? [b[0], a[1]] : [a[0], b[1]];
      const points = straight ? [a, b] : [a, corner, b];
      const marks = [0];
      for (let k = 1; k < points.length; k++)
        marks.push(marks[k - 1] + Math.abs(points[k][0] - points[k - 1][0]) + Math.abs(points[k][1] - points[k - 1][1]));
      routes.push({ points, marks, length: marks[marks.length - 1], ends: [i, j] });
    }
  });
  return { nodes, routes };
}

function pointAt(route: Route, distance: number, reverse: boolean): Point {
  const s = Math.max(0, Math.min(route.length, reverse ? route.length - distance : distance));
  let k = 1;
  while (k < route.marks.length - 1 && route.marks[k] < s) k++;
  const [x0, y0] = route.points[k - 1];
  const [x1, y1] = route.points[k];
  const span = route.marks[k] - route.marks[k - 1] || 1;
  const t = (s - route.marks[k - 1]) / span;
  return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
}

export function startField(canvas: HTMLCanvasElement) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarse = matchMedia("(pointer: coarse)").matches;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setClearColor(0x000000, 0);
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, 1, -1, 1);
  const rand = seeded(29);

  const shared = {
    uTime: { value: still ? 99 : 0 },
    uOpacity: { value: 1 },
    uScale: { value: 1 },
    uPointer: { value: new Vector2(-9999, -9999) },
    uPointerStrength: { value: 0 },
  };
  const material = (vertexShader: string, fragmentShader: string, additive = false) =>
    new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: shared,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      ...(additive ? { blending: AdditiveBlending } : {}),
    });
  const routeMaterial = material(routeVertex, routeFragment);
  const nodeMaterial = material(nodeVertex, nodeFragment);
  const trailMaterial = material(trailVertex, trailFragment, true);
  const headMaterial = material(headVertex, headFragment, true);

  // Pulses write into fixed buffers each frame: 3 segments and 1 head apiece.
  const trailPositions = new Float32Array(MAX_PULSES * 6 * 3);
  const trailAlpha = new Float32Array(MAX_PULSES * 6);
  const headPositions = new Float32Array(MAX_PULSES * 3);
  const headAlpha = new Float32Array(MAX_PULSES);
  const trailShape = new BufferGeometry();
  trailShape.setAttribute("position", new BufferAttribute(trailPositions, 3));
  trailShape.setAttribute("aAlpha", new BufferAttribute(trailAlpha, 1));
  const headShape = new BufferGeometry();
  headShape.setAttribute("position", new BufferAttribute(headPositions, 3));
  headShape.setAttribute("aAlpha", new BufferAttribute(headAlpha, 1));
  const trails = new LineSegments(trailShape, trailMaterial);
  const heads = new Points(headShape, headMaterial);
  trails.frustumCulled = heads.frustumCulled = false;

  let graph = buildGraph(1, 1, 100);
  let adjacency: Route[][] = [];
  let flash = new Float32Array(0);
  let routeMesh: LineSegments | null = null;
  let nodeMesh: Points | null = null;
  let pulses: Pulse[] = [];

  const layout = () => {
    const { innerWidth: w, innerHeight: h } = window;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer.setSize(w, h, false);
    shared.uScale.value = renderer.getPixelRatio();
    camera.right = w;
    camera.bottom = h;
    camera.updateProjectionMatrix();

    graph = buildGraph(w, h, w < 700 ? 72 : 96);
    adjacency = graph.nodes.map(() => []);
    graph.routes.forEach((route) => route.ends.forEach((end) => adjacency[end].push(route)));
    // The graph wakes outward from the introduction on the left.
    const origin: Point = [w * 0.14, h * 0.4];
    const span = Math.max(w, h);
    const delay = ([x, y]: Point) => 0.1 + (Math.hypot(x - origin[0], y - origin[1]) / span) * 1.3;

    const positions: number[] = [];
    const dist: number[] = [];
    const lengths: number[] = [];
    const delays: number[] = [];
    for (const route of graph.routes) {
      const start = delay(route.points[0]);
      for (let k = 1; k < route.points.length; k++) {
        for (const index of [k - 1, k]) {
          positions.push(route.points[index][0], route.points[index][1], 0);
          dist.push(route.marks[index]);
          lengths.push(route.length);
          delays.push(start);
        }
      }
    }
    const routeShape = new BufferGeometry();
    routeShape.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
    routeShape.setAttribute("aDist", new BufferAttribute(new Float32Array(dist), 1));
    routeShape.setAttribute("aLength", new BufferAttribute(new Float32Array(lengths), 1));
    routeShape.setAttribute("aDelay", new BufferAttribute(new Float32Array(delays), 1));

    flash = new Float32Array(graph.nodes.length);
    const nodeShape = new BufferGeometry();
    nodeShape.setAttribute("position", new BufferAttribute(new Float32Array(graph.nodes.flatMap(([x, y]) => [x, y, 0])), 3));
    nodeShape.setAttribute("aDelay", new BufferAttribute(new Float32Array(graph.nodes.map((node) => delay(node) + 0.5)), 1));
    nodeShape.setAttribute("aFlash", new BufferAttribute(flash, 1));

    if (routeMesh) scene.remove(routeMesh), routeMesh.geometry.dispose();
    if (nodeMesh) scene.remove(nodeMesh), nodeMesh.geometry.dispose();
    routeMesh = new LineSegments(routeShape, routeMaterial);
    nodeMesh = new Points(nodeShape, nodeMaterial);
    routeMesh.frustumCulled = nodeMesh.frustumCulled = false;
    scene.add(routeMesh, nodeMesh, trails, heads);
    pulses = [];
  };

  const launch = (route: Route, reverse: boolean) => {
    if (pulses.length >= MAX_PULSES) return;
    pulses.push({ route, reverse, s: 0, speed: 150 + rand() * 110, arrived: false });
  };
  const nearPointer = () => {
    const { x: px, y: py } = shared.uPointer.value;
    let best = -1;
    let bestDistance = 260 * 260;
    graph.nodes.forEach(([x, y], i) => {
      const d = (x - px) ** 2 + (y - py) ** 2;
      if (d < bestDistance && adjacency[i].length) (best = i), (bestDistance = d);
    });
    return best;
  };
  const spawn = () => {
    if (!graph.routes.length) return;
    const node = shared.uPointerStrength.value > 0.5 && rand() < 0.65 ? nearPointer() : -1;
    if (node >= 0) {
      const route = adjacency[node][Math.floor(rand() * adjacency[node].length)];
      launch(route, route.ends[1] === node);
    } else launch(graph.routes[Math.floor(rand() * graph.routes.length)], rand() < 0.5);
  };

  const writePulses = () => {
    trailAlpha.fill(0);
    headAlpha.fill(0);
    pulses.forEach((pulse, i) => {
      const fade = Math.min(1, (pulse.route.length + TAIL - pulse.s) / TAIL);
      for (let k = 0; k < 4; k++) {
        const point = pointAt(pulse.route, pulse.s - (TAIL * k) / 3, pulse.reverse);
        const alpha = (1 - k / 3) * fade;
        // Inner sample points close one segment and open the next.
        const slots = k === 0 ? [0] : k === 3 ? [5] : [2 * k - 1, 2 * k];
        for (const slot of slots) {
          trailPositions.set([point[0], point[1], 0], (i * 6 + slot) * 3);
          trailAlpha[i * 6 + slot] = alpha;
        }
      }
      const head = pointAt(pulse.route, pulse.s, pulse.reverse);
      headPositions.set([head[0], head[1], 0], i * 3);
      headAlpha[i] = pulse.s <= pulse.route.length ? 1 : 0;
    });
    trailShape.attributes.position.needsUpdate = true;
    trailShape.attributes.aAlpha.needsUpdate = true;
    headShape.attributes.position.needsUpdate = true;
    headShape.attributes.aAlpha.needsUpdate = true;
  };

  const aim = new Vector2(-9999, -9999);
  let pointerTarget = 0;
  const pointer = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    if (pointerTarget === 0) shared.uPointer.value.set(event.clientX, event.clientY);
    aim.set(event.clientX, event.clientY);
    pointerTarget = 1;
  };
  const leave = () => (pointerTarget = 0);

  let lastScroll = scrollY;
  let rush = 0;
  let wait = 1.3;
  let frame = 0;
  let last = performance.now();
  let disposed = false;

  const render = () => {
    // Past the first screen the graph steps back behind the reading.
    shared.uOpacity.value = 1 - Math.min(1, scrollY / innerHeight) * 0.45;
    renderer.render(scene, camera);
  };

  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    shared.uTime.value += dt;
    // Scrolling sends a burst of traffic, which settles back down.
    const delta = Math.abs(scrollY - lastScroll);
    lastScroll = scrollY;
    rush += (Math.min(2, delta * 0.03) - rush) * Math.min(1, dt * 3);
    const ease = 1 - Math.exp(-dt * 8);
    shared.uPointer.value.lerp(aim, ease);
    shared.uPointerStrength.value += (pointerTarget - shared.uPointerStrength.value) * ease;

    wait -= dt * (1 + rush * 2);
    if (wait <= 0) {
      spawn();
      wait = (coarse ? 0.55 : 0.28) + rand() * 0.4;
    }
    for (const pulse of pulses) {
      pulse.s += pulse.speed * dt * (1 + rush);
      if (!pulse.arrived && pulse.s >= pulse.route.length) {
        pulse.arrived = true;
        const node = pulse.route.ends[pulse.reverse ? 0 : 1];
        flash[node] = 1;
        // Requests often hop on to the next service.
        const next = adjacency[node].filter((route) => route !== pulse.route);
        if (next.length && rand() < 0.6) {
          const route = next[Math.floor(rand() * next.length)];
          launch(route, route.ends[1] === node);
        }
      }
    }
    pulses = pulses.filter((pulse) => pulse.s - TAIL < pulse.route.length);
    for (let i = 0; i < flash.length; i++) flash[i] *= Math.exp(-dt * 2.5);
    nodeMesh!.geometry.attributes.aFlash.needsUpdate = true;
    writePulses();
    render();
    if (!disposed && !document.hidden) frame = requestAnimationFrame(tick);
  };

  const wake = () => {
    if (document.hidden || frame || disposed || still) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };
  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      layout();
      shared.uTime.value = 99;
      render();
    }, 150);
  };

  layout();
  addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", wake);
  if (still) {
    addEventListener("scroll", render, { passive: true });
    render();
  } else {
    addEventListener("pointermove", pointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    wake();
  }

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    clearTimeout(resizeTimer);
    removeEventListener("resize", onResize);
    removeEventListener("scroll", render);
    removeEventListener("pointermove", pointer);
    document.documentElement.removeEventListener("pointerleave", leave);
    document.removeEventListener("visibilitychange", wake);
    routeMesh?.geometry.dispose();
    nodeMesh?.geometry.dispose();
    trailShape.dispose();
    headShape.dispose();
    [routeMaterial, nodeMaterial, trailMaterial, headMaterial].forEach((item) => item.dispose());
    renderer.dispose();
  };
}

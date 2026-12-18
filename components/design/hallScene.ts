import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Camera, CapsuleGeometry, Color, ExtrudeGeometry, InstancedBufferAttribute,
  InstancedMesh, LatheGeometry, Object3D, Points, Scene, ShaderMaterial, Shape, Vector2, WebGLRenderer,
} from 'three';

/*
 * The seating of the SyndiReel auditorium (same seats, crowd, aisle lights and camera as the home page of the
 * SyndiReel website), seen from the back of the hall. Only the rows are drawn; the page itself is the screen.
 */
const SY = 7.4; // height of the middle of the screen, and of the camera
const CAM_Z = 34;
const ROWS = 12, DX = 1.2, DZ = 1.9;
const TOP = -0.19; // slope of the sight line along the top edge of the canvas, just above the front row
const bend = (x: number) => (x * x) / 120;
const rowZ = (r: number) => 9 + r * DZ;
const rowY = (r: number) => -0.55 + r * 0.2;
// the whole hall glows in a warm, yellowish orange
const GLOW = new Color(1.9, 1.02, 0.3);

export function createHallScene(canvas: HTMLCanvasElement, still: boolean) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  const small = canvas.clientWidth < 820;
  const scene = new Scene();
  const cam = new Camera();
  cam.position.set(0, SY, CAM_Z);
  const uTime = { value: 0 }, uGlow = { value: GLOW }, uCheer = { value: 0 }, uPx = { value: 1 };
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---------- seats ---------- */
  const COLS = small ? 24 : 36;
  const s = new Shape(), w = 0.5, h = 1.12, rr = 0.24;
  s.moveTo(-w, 0);
  s.lineTo(-w * 1.04, h - rr);
  s.quadraticCurveTo(-w * 1.02, h, -w + rr, h);
  s.lineTo(w - rr, h);
  s.quadraticCurveTo(w * 1.02, h, w * 1.04, h - rr);
  s.lineTo(w, 0);
  s.closePath();
  const seatG = new ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.06, bevelSegments: small ? 2 : 4, curveSegments: small ? 6 : 10 });

  const vert = (move: string) => `attribute vec3 aR;varying vec3 vN;varying vec3 vW;varying float vK;uniform float uTime,uCheer;
    void main(){vec3 p=position;vK=aR.y;${move}
    vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
  // matte black, lit and edged by the screen in front
  const frag = (albedo: string, rim: string) => `varying vec3 vN;varying vec3 vW;varying float vK;uniform vec3 uGlow;
    void main(){vec3 N=normalize(vN);vec3 tgt=vec3(clamp(vW.x,-11.,11.)*.7,${SY.toFixed(1)},0.);vec3 L=tgt-vW;float r2=dot(L,L);L=normalize(L);
    float nl=max(dot(N,L)*.75+.25,0.);nl*=nl;vec3 V=normalize(cameraPosition-vW);
    float fr=pow(1.-max(dot(N,V),0.),2.2);vec3 alb=${albedo};
    float far=1./(1.+r2*.0024);vec3 c=alb*uGlow*nl*5.5*far;c+=uGlow*fr*${rim}*far*max(dot(N,L)+.35,0.);
    c+=alb*vec3(.05,.052,.06)*max(N.y*.6+.4,0.);
    gl_FragColor=vec4(c,1.);}`;
  const uniforms = { uGlow, uTime, uCheer };
  const o = new Object3D();
  const rnds = (n: number) => new InstancedBufferAttribute(Float32Array.from({ length: n * 3 }, rnd), 3);
  const add = (g: BufferGeometry, mat: ShaderMaterial, count: number, put: (i: number) => void, seeds = rnds(count)) => {
    g.setAttribute('aR', seeds);
    const m = new InstancedMesh(g, mat, count);
    for (let i = 0; i < count; i++) {
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(1);
      put(i);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.frustumCulled = false;
    scene.add(m);
  };

  const spots: { x: number; y: number; z: number; size: number; lean: number }[] = [];
  add(seatG, new ShaderMaterial({ uniforms, vertexShader: vert(''), fragmentShader: frag('vec3(.06,.056,.056)', '.75') }), COLS * ROWS, (i) => {
    const r = Math.floor(i / COLS), c = i % COLS;
    const x = (c - (COLS - 1) / 2) * DX + (c >= COLS / 2 ? 0.75 : -0.75); // centre aisle
    const y = rowY(r), z = rowZ(r) + bend(x) * 0.5;
    o.position.set(x, y, z);
    o.rotation.set(-0.12, Math.atan2(-x, 60), 0);
    if (r < ROWS - 2 && rnd() < 0.82) spots.push({ x, y, z, size: 0.9 + rnd() * 0.22, lean: (rnd() - 0.5) * 0.16 });
  });

  /* ---------- the crowd ---------- */
  const sway = `float ph=aR.x*6.283;float up=max(sin(uTime*(6.5+aR.y*2.5)+ph),0.);p.y+=uCheer*up*.34+sin(uTime*.7+ph)*.012;p.x+=sin(uTime*.5+ph*2.)*.018;`;
  const crowd = new ShaderMaterial({ uniforms, vertexShader: vert(sway), fragmentShader: frag('mix(vec3(.03,.028,.028),vec3(.09,.07,.06),vK)', '2.') });
  const arms = new ShaderMaterial({ uniforms, vertexShader: vert(`float on=smoothstep(aR.z*.5,aR.z*.5+.3,uCheer);p.y+=(on-1.)*1.5;${sway}p.x+=sin(uTime*7.+ph)*.1*on*p.y;`), fragmentShader: frag('vec3(.06,.05,.045)', '1.') });
  // a head seen from behind: rounded crown, narrower jaw, then the neck
  const profile = [[0.16, -0.17], [0.105, -0.1], [0.098, 0], [0.115, 0.06], [0.155, 0.13], [0.184, 0.22], [0.192, 0.31], [0.178, 0.39], [0.135, 0.455], [0.07, 0.49], [0, 0.5]];
  const headG = new LatheGeometry(profile.map(([x, y]) => new Vector2(x, y)), small ? 12 : 18);
  const bodyG = new CapsuleGeometry(0.2, 0.34, 4, small ? 10 : 14).rotateZ(Math.PI / 2);
  const person = rnds(spots.length); // shared, so head and shoulders move together
  add(headG, crowd, spots.length, (i) => {
    const p = spots[i];
    o.position.set(p.x + p.lean, p.y + 1.2 + (p.size - 1) * 0.6, p.z - 0.3);
    o.rotation.z = -p.lean * 0.7;
    o.scale.set(p.size, p.size, p.size * 1.1);
  }, person);
  add(bodyG, crowd, spots.length, (i) => {
    const p = spots[i];
    o.position.set(p.x + p.lean * 0.6, p.y + 0.94 + (p.size - 1) * 0.6, p.z - 0.3);
    o.scale.setScalar(p.size);
  }, person);
  add(new CapsuleGeometry(0.055, 0.6, 3, 8), arms, spots.length * 2, (i) => {
    const p = spots[i >> 1], side = i % 2 ? 1 : -1;
    o.position.set(p.x + p.lean + side * 0.3, p.y + 1.5, p.z - 0.3);
    o.rotation.set(0.1, 0, -side * (0.15 + rnd() * 0.3));
  });

  /* ---------- warm step lights down the centre aisle ---------- */
  const lights: number[] = [];
  for (let r = 0; r < ROWS; r++) for (const side of [-1, 1]) lights.push(side * 0.62, rowY(r) + 0.12, rowZ(r) + 0.2);
  const stepG = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(lights), 3));
  const steps = new Points(stepG, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uPx },
    vertexShader: `uniform float uPx;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=uPx*max(9.,220./-m.z);}`,
    fragmentShader: `void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.66,.3,.9*smoothstep(.16,.04,d)+.3*pow(max(1.-d,0.),3.));}`,
  }));
  steps.frustumCulled = false;
  scene.add(steps);

  /* ---------- loop ---------- */
  const draw = () => renderer.render(scene, cam);
  const resize = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    uPx.value = dpr;
    // the lens never tilts: the canvas is a slice of the full view, so the rows keep the auditorium's perspective
    const side = W < 820 ? 0.42 : 0.716, near = 0.1;
    const bottom = TOP - (H / W) * side * 2;
    cam.projectionMatrix.makePerspective(-side * near, side * near, TOP * near, bottom * near, near, 120);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    draw();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  let raf = 0, last = 0, t = 0, cheer = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    t += dt;
    uTime.value = t;
    uCheer.value += (cheer - uCheer.value) * (1 - Math.exp(-dt * 5));
    cheer *= Math.exp(-dt * 0.32);
    if (cheer < 0.12) cheer = 0;
    draw();
  };
  return {
    play() {
      if (still || raf) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    },
    stop() {
      cancelAnimationFrame(raf);
      raf = 0;
    },
    cheer() {
      cheer = 1;
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((x) => {
        if (x instanceof InstancedMesh || x instanceof Points) {
          x.geometry.dispose();
          (x.material as ShaderMaterial).dispose();
        }
      });
      renderer.dispose();
    },
  };
}

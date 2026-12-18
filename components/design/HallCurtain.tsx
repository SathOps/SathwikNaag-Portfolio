'use client';
import { useEffect, useRef } from 'react';

/**
 * Velvet for the Reel theme. One canvas draws the pleated strip with gold fringe that always hangs along the top and,
 * in front of the page, the two curtains that part once when the section comes into view. The cloth moves like the
 * curtains on the SyndiReel website: pleats bunch up as it is pulled, the hem trails behind, and it sways a little.
 */
const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;
uniform vec2 uSize;uniform float uDpr,uFoot,uStrip,uOpen,uTime;
vec3 ramp(float f,vec3 a,float p1,vec3 b,float p2,vec3 c,float p3,vec3 d){
  vec3 o=mix(a,b,clamp(f/p1,0.,1.));o=mix(o,c,clamp((f-p1)/(p2-p1),0.,1.));o=mix(o,d,clamp((f-p2)/(p3-p2),0.,1.));
  return mix(o,a,clamp((f-p3)/(1.-p3),0.,1.));
}
// one pleat, f: 0-1 across it
vec3 pleat(float f){return ramp(f,vec3(.165,.012,.024),.27,vec3(.49,.051,.086),.44,vec3(.69,.102,.141),.71,vec3(.42,.039,.071));}
vec3 gold(float f){return mix(vec3(.478,.333,.094),vec3(.941,.78,.4),1.-abs(f*2.-1.));}
void main(){
  vec2 p=vec2(gl_FragCoord.x/uDpr,uSize.y-gl_FragCoord.y/uDpr);
  float mid=uSize.x*.5,px=1./uDpr;vec4 o=vec4(0.);
  if(uOpen<1.){
    float y=p.y/uSize.y,h=clamp(1.-p.y/uFoot,0.,1.),sd=p.x<mid?-1.:1.,x=abs(p.x-mid)/mid;
    // the hem trails behind the top as the cloth is pulled away, and the pleats bunch up
    float inner=mix(-.004,1.08,uOpen)-(1.-h)*.09*sin(3.1416*uOpen),squeeze=mix(1.,.4,smoothstep(0.,.7,uOpen));
    float d=(x-inner)*mid,u=d/squeeze;
    float f=fract((u*sd+sin(uTime*1.1+u*.011+sd)*3.5*(1.-h)+sin(h*2.4+u*.05)*2.5*(1.-h))/48.);
    vec3 c=pleat(f);
    c=mix(c,vec3(.851,.643,.255)*(.45+.55*c.r/.69),step(.94,y)*step(y,.947));
    c*=1.-max(.45*(1.-y/.3),.35*max(y-.3,0.)/.7);
    c*=mix(1.,smoothstep(-.5,.55,sin(f*3.1416)),1.-squeeze)*mix(.5,1.,smoothstep(0.,12.,d));
    float a=smoothstep(-.7,.7,d);
    o=vec4(c*a,mix(.6*exp(min(d,0.)/30.),1.,a));
  }
  {
    // the pleated strip along the top, with its gold cord and fringe (drawn on a 90px high grid)
    float k=uStrip/90.,X=(p.x-mid)/k,Y=p.y/k,e=px/k;
    X+=sin(uTime*1.1+X*.011)*2.2*clamp(Y/90.,0.,1.);
    float f=fract(X/48.),b=3.*pow(sin(3.1416*f),.8);
    vec3 c=ramp(f,vec3(.227,.024,.039),.22,vec3(.486,.063,.098),.48,vec3(.71,.122,.169),.86,vec3(.337,.039,.063));
    c*=1.-mix(mix(.7,.1,clamp(Y/34.,0.,1.)),.25,clamp((Y-34.)/35.,0.,1.));
    float cloth=smoothstep(e,-e,Y-66.-b);
    float thread=smoothstep(1.+e*.5,1.-e*.5,abs(mod(X,3.)-1.))*smoothstep(6.5+e,6.5-e,abs(Y-72.-b));
    float cord=smoothstep(2.5+e,2.5-e,abs(Y-64.-b));
    vec3 g=gold(f),cg=mix(g,vec3(.353,.235,.055),.55*step(mod(X,6.),1.));
    float shade=.55*smoothstep(101.,74.,Y-b);
    vec4 s=vec4(c*cloth,max(cloth,shade));
    s=mix(s,vec4(g,1.),thread);
    s=mix(s,vec4(cg,1.),cord);
    o=s+o*(1.-s.a);
  }
  gl_FragColor=o;
}`;
const DELAY = 150, PART = 2300;

function cloth(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, 'p');
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
  const at = (n: string) => gl.getUniformLocation(prog, n);
  const u = { size: at('uSize'), dpr: at('uDpr'), foot: at('uFoot'), strip: at('uStrip'), open: at('uOpen'), time: at('uTime') };
  return {
    resize(strip: number) {
      const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio || 1, h > 300 ? 1.5 : 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.size, w, h);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.foot, Math.min(innerHeight, h));
      gl.uniform1f(u.strip, strip);
    },
    draw(open: number, time: number) {
      gl.uniform1f(u.open, open);
      gl.uniform1f(u.time, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    free: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}

export default function HallCurtain() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    const folder = el?.closest<HTMLElement>('.folder');
    if (!el || !folder) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = document.createElement('canvas');
    el.append(canvas);
    const c = cloth(canvas);
    let raf = 0, started = 0, show = 0, open = still ? 1 : 0;
    const strip = () => parseFloat(getComputedStyle(el).getPropertyValue('--strip')) || 90;
    const size = () => {
      c?.resize(strip());
      c?.draw(open, performance.now() / 1000);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (started && open < 1) {
        const t = Math.min(1, Math.max(0, (now - started - DELAY) / PART));
        open = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
        if (t === 1) el.dataset.open = ''; // only the strip is left
      }
      c?.draw(open, now / 1000);
    };
    if (still || !c) el.dataset.open = '';
    el.dataset.ready = '';
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    const run = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting && !still && c) raf = requestAnimationFrame(frame);
    });
    run.observe(el);
    const part = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        part.disconnect();
        started = performance.now();
        // tell the folder the stage is visible (Reaction.tsx starts playing on this)
        show = window.setTimeout(() => {
          folder.dataset.show = '1';
          folder.dispatchEvent(new Event('curtainopen'));
        }, 1400);
      },
      { rootMargin: '0px 0px -30% 0px' }
    );
    if (!still) part.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(show);
      ro.disconnect();
      run.disconnect();
      part.disconnect();
      c?.free();
      canvas.remove();
      delete el.dataset.open;
      delete el.dataset.ready;
    };
  }, []);
  return <div ref={ref} aria-hidden className="hall-curtain" />;
}

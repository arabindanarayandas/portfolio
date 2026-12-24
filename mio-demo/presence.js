// Mio: one very long, very fine thread wound into a living sphere. A voice enters at one pole and travels along it.
// Mio's voice runs downwards in blue. The learner's voice runs back up in green, so they can see they are heard.
import { html, useEffect, useRef } from './ui.js?v=10';
const HIST = 48, TURNS = 190, PER = 120, N = TURNS * PER;
const NOISE = `vec3 m3(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 m4(vec4 x){return x-floor(x*(1./289.))*289.;}vec4 pm(vec4 x){return m4(((x*34.)+1.)*x);}
float sn(vec3 v){const vec2 C=vec2(1./6.,1./3.);vec3 i=floor(v+dot(v,C.yyy)),x0=v-i+dot(i,C.xxx),g=step(x0.yzx,x0.xyz),l=1.-g,i1=min(g.xyz,l.zxy),i2=max(g.xyz,l.zxy),x1=x0-i1+C.xxx,x2=x0-i2+C.yyy,x3=x0-.5;i=m3(i);
vec4 p=pm(pm(pm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.)),j=p-49.*floor(p*(1./49.)),x_=floor(j*(1./7.)),y_=floor(j-7.*x_),x=x_*(2./7.)+.5/7.-1.,y=y_*(2./7.)+.5/7.-1.,h=1.-abs(x)-abs(y),b0=vec4(x.xy,y.xy),b1=vec4(x.zw,y.zw),s0=floor(b0)*2.+1.,s1=floor(b1)*2.+1.,sh=-step(h,vec4(0.)),a0=b0.xzyw+s0.xzyw*sh.xxyy,a1=b1.xzyw+s1.xzyw*sh.zzww;
vec3 p0=vec3(a0.xy,h.x),p1=vec3(a0.zw,h.y),p2=vec3(a1.xy,h.z),p3=vec3(a1.zw,h.w);vec4 n=1.79284291400159-.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));p0*=n.x;p1*=n.y;p2*=n.z;p3*=n.w;
vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m*=m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}`;
const VERT = `attribute float u;uniform float h[${HIST}],t,spin,size,dir,think,lv,tint,dim,shell;uniform vec2 asp,tilt;varying vec4 c;${NOISE}
float hist(float x){float i=clamp(x,0.,1.)*float(${HIST - 2});int a=int(floor(i));return mix(h[a],h[a+1],smoothstep(0.,1.,fract(i)));}
void main(){float y0=cos(3.14159265*(.012+.976*u)),r0=sqrt(max(0.,1.-y0*y0)),a=u*${TURNS}.*6.2831853+shell*2.1;vec3 p=vec3(cos(a)*r0,y0,sin(a)*r0);
float n1=sn(p*.72+vec3(0.,t*.17,shell*4.)),n2=sn(p*1.25+vec3(t*.21,shell*7.,0.));float tw=n1*(.5+shell*.55)+spin*(1.-shell*.35);p.xz=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*p.xz;
float v=hist(mix(1.-u,u,dir))*sin(3.14159265*u),sw=think*pow(.5+.5*sin(u*8.-t*5.5),5.);
float r=(1.-shell*.13)*(1.+n1*(.085+.12*shell)+n2*(.03+.06*shell)+v*(.13+.06*n2)*(1.-shell*.3)+sw*.05+lv*.06);p*=r;
float ca=cos(tilt.x),sa=sin(tilt.x),cz=cos(tilt.y),sz=sin(tilt.y);p.yz=mat2(ca,sa,-sa,ca)*p.yz;p.xy=mat2(cz,sz,-sz,cz)*p.xy;
float k=size*(1.+p.z*.12);gl_Position=vec4(p.xy*k*asp,0.,1.);
vec3 deep=mix(vec3(.05,.24,.86),vec3(.02,.42,.40),tint),mid=mix(vec3(.10,.72,1.),vec3(.14,.86,.66),tint),hot=mix(vec3(.80,.97,1.),vec3(.86,1.,.90),tint);
float lift=clamp(.5+.5*n1+.25*p.y,0.,1.),f=smoothstep(-1.1,1.,p.z);vec3 col=mix(deep,mid,lift);col=mix(col,vec3(.42,.36,.98),(1.-tint)*smoothstep(.15,.85,n2)*.55);col=mix(col,hot,clamp(v*.9+sw*.6,0.,1.)*.75);
float al=(.07+.2*f*f+.26*clamp(v,0.,1.)*(.3+.7*f)+.2*sw*f)*(1.+shell*.25)*mix(1.35,.72,smoothstep(0.,1.,abs(p.z)))*dim;c=vec4(col*al,al);}`;
const FRAG = 'precision mediump float;varying vec4 c;void main(){gl_FragColor=c;}';
// size, spin, brightness, tint (0 blue, 1 green)
const MODES = { idle: [.94, .1, 1, 0], speak: [1, .2, 1, 0], listen: [.97, .13, .95, 1], think: [.82, .85, .95, .3], pause: [.86, .02, .42, 0] };
const mix = (a, b, k) => a + (b - a) * k;

// The same thread drawn without a graphics chip, for laptops where 3D graphics are switched off.
const flat = (cv, src, still) => {
  const g = cv.getContext('2d'); if (!g) return; const T = 58, P = 48, M = T * P, B = 7, hist = new Float32Array(HIST), X = new Float32Array(M + 1), Y = new Float32Array(M + 1), Z = new Float32Array(M + 1), K = new Float32Array(M + 1);
  let raf = 0, last = performance.now(), t = 7, spin = 0, m = [...MODES.idle], lv = 0, acc = 0, dir = 1, th = 0, W = 1, H = 1;
  const fit = () => { const b = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); W = Math.max(1, b.width); H = Math.max(1, b.height); cv.width = W * d; cv.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); }, ro = new ResizeObserver(fit); ro.observe(cv); fit();
  const col = (a, b, c, k, q) => [0, 1, 2].map(i => Math.round(255 * mix(mix(a[i], b[i], k), mix(c[0][i], c[1][i], k), q)));
  const frame = now => {
    raf = requestAnimationFrame(frame); if (now - last < 30) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
    const { mode, level } = src.current(), k = 1 - Math.exp(-dt * 4.5), to = MODES[mode] || MODES.idle, pace = still ? .12 : 1; for (let i = 0; i < 4; i++) m[i] = mix(m[i], to[i], k);
    lv = mix(lv, level || 0, 1 - Math.exp(-dt * ((level || 0) > lv ? 13 : 5))); t += dt * pace; spin += dt * m[1] * pace; dir = mix(dir, mode === 'listen' ? 0 : 1, k); th = mix(th, mode === 'think' ? 1 : 0, k);
    for (acc += dt * 38; acc >= 1; acc--) { hist.copyWithin(1, 0); hist[0] = lv; } hist[0] = lv;
    const R = Math.min(W * .355, H * .39) * m[0], ca = Math.cos(.5), sa = Math.sin(.5), cz = Math.cos(-.35), sz = Math.sin(-.35); g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter'; g.lineWidth = .8;
    for (let shell = 0; shell < 2; shell++) {
      for (let i = 0; i <= M; i++) {
        const u = i / M, y0 = Math.cos(Math.PI * (.012 + .976 * u)), r0 = Math.sqrt(1 - y0 * y0), a = u * T * 6.2832, cx = Math.cos(a) * r0, cw = Math.sin(a) * r0;
        const n1 = Math.sin(cx * 1.7 + t * .5 + shell * 4) * Math.cos(y0 * 1.9 - t * .4) * Math.cos(cw * 1.5 + t * .3 + shell), n2 = Math.sin(cx * 2.9 - t * .6) * Math.sin(cw * 2.6 + t * .5 + shell * 3) * Math.cos(y0 * 2.4), w = n1 * (.7 + shell * .7) + spin * (1 - shell * .35), cw1 = Math.cos(w), sw = Math.sin(w);
        const h = Math.min(HIST - 2, mix(1 - u, u, dir) * (HIST - 2)), hi = h | 0, v = mix(hist[hi], hist[hi + 1], h - hi) * Math.sin(Math.PI * u), sweep = th * Math.pow(.5 + .5 * Math.sin(u * 8 - t * 5.5), 5), r = (1 - shell * .13) * (1 + n1 * (.1 + .13 * shell) + n2 * (.04 + .07 * shell) + v * .15 + sweep * .05 + lv * .06);
        const x = (cx * cw1 - cw * sw) * r, z = (cx * sw + cw * cw1) * r, y = y0 * r, y1 = y * ca - z * sa, z1 = y * sa + z * ca, s = R * (1 + z1 * .12); X[i] = W / 2 + (x * cz - y1 * sz) * s; Y[i] = H / 2 - (x * sz + y1 * cz) * s; Z[i] = z1; K[i] = v + sweep * .6;
      }
      const bins = Array.from({ length: B }, () => new Path2D());
      for (let i = 0; i < M; i++) { const z = Z[i], f = Math.max(0, Math.min(1, (z + 1.1) / 2.1)), e = (.22 + .3 * f * f + .45 * K[i] * f) * (1.45 - Math.min(1, Math.abs(z)) * .85), b = bins[Math.max(0, Math.min(B - 1, (e * B) | 0))]; b.moveTo(X[i], Y[i]); b.lineTo(X[i + 1], Y[i + 1]); }
      bins.forEach((b, i) => { const f = (i + .5) / B; g.strokeStyle = `rgba(${col([.05, .28, .9], [.55, .9, 1], [[.02, .45, .42], [.6, 1, .82]], Math.min(1, f * 1.35), m[3])},${(.1 + f * .62) * Math.min(1, m[2])})`; g.stroke(b); });
    }
    g.globalCompositeOperation = 'source-over';
  };
  raf = requestAnimationFrame(frame); return () => { cancelAnimationFrame(raf); ro.disconnect(); };
};

export const Presence = ({ read, label = 'Mio' }) => {
  const ref = useRef(), src = useRef(read); src.current = read;
  useEffect(() => {
    const cv = ref.current, still = matchMedia('(prefers-reduced-motion: reduce)').matches, g = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!g || g.isContextLost()) return flat(cv, src, still);
    const sh = (k, s) => { const o = g.createShader(k); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
    const pr = g.createProgram(); g.attachShader(pr, sh(g.VERTEX_SHADER, VERT)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(pr); g.useProgram(pr);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, Float32Array.from({ length: N + 1 }, (_, i) => i / N), g.STATIC_DRAW); const at = g.getAttribLocation(pr, 'u'); g.enableVertexAttribArray(at); g.vertexAttribPointer(at, 1, g.FLOAT, false, 0, 0);
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.clearColor(0, 0, 0, 0);
    const L = Object.fromEntries(['h', 't', 'spin', 'size', 'dir', 'think', 'lv', 'tint', 'dim', 'shell', 'asp', 'tilt'].map(n => [n, g.getUniformLocation(pr, n)]));
    const hist = new Float32Array(HIST); let W = 1, H = 1, raf = 0, last = performance.now(), t = Math.random() * 40, spin = 0, m = [...MODES.idle], lv = 0, acc = 0, dir = 1, th = 0, tx = 0, ty = 0, mx = 0, my = 0, slow = 0, lean = 0, dens = Math.min(2, devicePixelRatio || 1);
    const fit = () => { const r = cv.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); cv.width = W * dens; cv.height = H * dens; g.viewport(0, 0, cv.width, cv.height); };
    const ro = new ResizeObserver(fit); ro.observe(cv); fit();
    const point = e => { const r = cv.getBoundingClientRect(); mx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / innerWidth * 2)); my = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / innerHeight * 2)); };
    addEventListener('pointermove', point);
    const frame = now => {
      raf = requestAnimationFrame(frame); if (lean > 1 && now - last < 90) return; const raw = (now - last) / 1000, dt = Math.min(.1, raw); last = now;
      // A laptop without a graphics chip gets a lighter picture, so the camera checks always come first.
      slow = mix(slow, raw > .034 ? 1 : 0, .02); if (slow > .7 && lean < 2) { lean++; slow = 0; if (lean === 2 && dens > 1) { dens = 1; fit(); } }
      const { mode, level } = src.current(), M = MODES[mode] || MODES.idle, k = 1 - Math.exp(-dt * 4.5), pace = still ? .12 : 1;
      for (let i = 0; i < 4; i++) m[i] = mix(m[i], M[i], k); lv = mix(lv, level || 0, 1 - Math.exp(-dt * ((level || 0) > lv ? 13 : 5)));
      t += dt * pace * (1 + lv * .6); spin += dt * m[1] * pace; dir = mix(dir, mode === 'listen' ? 0 : 1, k); th = mix(th, mode === 'think' ? 1 : 0, k); tx = mix(tx, mx, k * .5); ty = mix(ty, my, k * .5);
      for (acc += dt * 38; acc >= 1; acc--) { hist.copyWithin(1, 0); hist[0] = lv * (still ? .4 : 1); } hist[0] = lv * (still ? .4 : 1);
      const R = Math.min(W * .355, H * .39) * m[0] * (1 + .012 * Math.sin(t * 1.3));
      g.clear(g.COLOR_BUFFER_BIT); g.uniform1fv(L.h, hist); g.uniform1f(L.t, t); g.uniform1f(L.spin, spin + tx * .6); g.uniform1f(L.size, R); g.uniform1f(L.dir, dir); g.uniform1f(L.think, th); g.uniform1f(L.lv, lv); g.uniform1f(L.tint, m[3]); g.uniform1f(L.dim, m[2] * (dens > 1.4 ? 1.15 : .85)); g.uniform2f(L.asp, 2 / W, 2 / H); g.uniform2f(L.tilt, .5 + ty * .3, -.35 + .1 * Math.sin(t * .2));
      for (let s = 0; s < (lean ? 1 : 2); s++) { g.uniform1f(L.shell, s); g.drawArrays(g.LINE_STRIP, 0, N + 1); }
      cv.style.setProperty('--lv', lv.toFixed(3));
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', point); const x = g.getExtension('WEBGL_lose_context'); x && x.loseContext(); };
  }, []);
  return html`<canvas class="presence" ref=${ref} role="img" aria-label=${label}></canvas>`;
};

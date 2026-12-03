/**
 * Passe finale « optique » (WebGL) appliquée à chaque image du film :
 * aberration chromatique de lentille, flou radial de transition, halo (bloom),
 * vignettage, flash, fondu au noir et grain de film reproductible.
 */
import * as THREE from 'three';
import { W, H } from './lib.js';

const vert = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const frag = /* glsl */ `
  precision highp float;
  uniform sampler2D uTex; uniform sampler2D uBloom;
  uniform vec2 uRes; uniform vec2 uCenter;
  uniform float uCA, uZoom, uBloomAmt, uBloomThr, uVig, uGrain, uFlash, uFade, uFrame, uLift;
  varying vec2 vUv;
  float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
  vec3 lens(vec2 uv){
    vec2 d = uv - 0.5;
    float k = uCA / uRes.y * (0.35 + 1.3 * dot(d, d) * 4.0);
    return vec3(texture2D(uTex, uv + d * k * 2.0).r, texture2D(uTex, uv).g, texture2D(uTex, uv - d * k * 2.0).b);
  }
  void main(){
    vec2 uv = vUv;
    vec3 c;
    if (uZoom > 0.0005) {
      vec3 acc = vec3(0.0);
      for (int i = 0; i < 18; i++) {
        float s = 1.0 - uZoom * float(i) / 17.0;
        acc += lens(uCenter + (uv - uCenter) * s);
      }
      c = acc / 18.0;
    } else {
      c = lens(uv);
    }
    vec3 b = texture2D(uBloom, uv).rgb;
    c += max(b - uBloomThr, 0.0) * uBloomAmt * 1.8 + b * uBloomAmt * 0.06;
    vec2 q = (uv - 0.5) * vec2(1.0, 1.25);
    float v = smoothstep(0.95, 0.25, length(q));
    c *= mix(1.0 - uVig, 1.0, v);
    c = c * (1.0 - uLift) + uLift * 0.06;
    c += uFlash;
    float n = hash(uv * uRes + vec2(uFrame * 17.31, uFrame * 9.7)) - 0.5;
    c += n * uGrain * (0.6 + 0.4 * (1.0 - dot(c, vec3(0.333))));
    c *= 1.0 - uFade;
    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }
`;

export const defaults = () => ({ ca: 1.2, zoom: 0, center: [0.5, 0.5], bloom: 0.18, bloomThr: 0.62, vig: 0.32, grain: 0.045, flash: 0, fade: 0, lift: 0 });

export class Post {
  constructor(source, out) {
    this.source = source;
    this.renderer = new THREE.WebGLRenderer({ canvas: out, antialias: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(W, H, false);
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.tex = new THREE.CanvasTexture(source);
    this.tex.colorSpace = THREE.NoColorSpace;
    this.tex.minFilter = THREE.LinearFilter; this.tex.generateMipmaps = false;
    this.bloomCanvas = document.createElement('canvas');
    this.bloomCanvas.width = W / 4; this.bloomCanvas.height = H / 4;
    this.bg = this.bloomCanvas.getContext('2d');
    this.bloomTex = new THREE.CanvasTexture(this.bloomCanvas);
    this.bloomTex.colorSpace = THREE.NoColorSpace;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: {
        uTex: { value: this.tex }, uBloom: { value: this.bloomTex }, uRes: { value: new THREE.Vector2(W, H) },
        uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uCA: { value: 0 }, uZoom: { value: 0 }, uBloomAmt: { value: 0 },
        uBloomThr: { value: 0.6 }, uVig: { value: 0 }, uGrain: { value: 0 }, uFlash: { value: 0 }, uFade: { value: 0 },
        uFrame: { value: 0 }, uLift: { value: 0 },
      },
      depthTest: false, depthWrite: false,
    });
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  render(p, frame) {
    if (p.bloom > 0) {
      this.bg.filter = 'blur(7px)';
      this.bg.clearRect(0, 0, this.bloomCanvas.width, this.bloomCanvas.height);
      this.bg.drawImage(this.source, 0, 0, this.bloomCanvas.width, this.bloomCanvas.height);
      this.bg.filter = 'none';
      this.bloomTex.needsUpdate = true;
    }
    const u = this.mat.uniforms;
    u.uCA.value = p.ca; u.uZoom.value = p.zoom; u.uCenter.value.set(p.center[0], 1 - p.center[1]);
    u.uBloomAmt.value = p.bloom; u.uBloomThr.value = p.bloomThr; u.uVig.value = p.vig; u.uGrain.value = p.grain;
    u.uFlash.value = p.flash; u.uFade.value = p.fade; u.uFrame.value = frame % 997; u.uLift.value = p.lift;
    this.tex.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }
}

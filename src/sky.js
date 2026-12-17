import * as THREE from 'three';

// 黃昏天空：用 shader 畫一次落 cube map，之後當背景同反射用，唔使每格重算。
const VS = `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
const FS = `
varying vec3 vD; uniform vec3 uSun; uniform float uNight;
float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
void main(){
 vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSun),0.);
 float w=.5+.5*dot(normalize(d.xz+1e-5),normalize(uSun.xz));
 vec3 hor=mix(vec3(.86,.48,.50),vec3(1.5,.74,.30),w), mid=mix(vec3(.44,.40,.62),vec3(.92,.56,.50),w), top=vec3(.20,.27,.52);
 vec3 c=mix(hor,mid,smoothstep(0.,.28,y)); c=mix(c,top,smoothstep(.16,.8,y));
 c+=vec3(1.4,.75,.3)*pow(s,14.)*.5+vec3(3.,2.,1.1)*smoothstep(.9985,.9992,s);
 vec3 p=vec3(d.xz/(y+.16)*.95,0.); float cl=fbm(p.xzy*vec3(1.,1.,2.2)+3.); cl=smoothstep(.46,.80,cl)*smoothstep(.015,.16,d.y);
 float lit=fbm(p.xzy*1.7+9.); vec3 cc=mix(vec3(.50,.36,.50),vec3(1.5,.82,.54),clamp(.25+w*.75-lit*.35,0.,1.)); c=mix(c,cc,cl*.82);
 vec3 nt=mix(vec3(.17,.05,.13),vec3(.012,.016,.07),smoothstep(0.,.42,y)); nt+=vec3(.55,.17,.08)*exp(-y*8.)*.55;
 float st=h(floor(d*190.)); nt+=step(.9975,st)*smoothstep(.12,.5,y)*(.4+.9*fract(st*991.)); nt=mix(nt,vec3(.09,.05,.13),cl*.5);
 c=mix(c,nt,uNight);
 float a=atan(d.x,d.z), hill=.035+.028*n(vec3(a*2.6,1.,4.))+.016*n(vec3(a*8.,2.,1.));
 c=mix(c,mix(vec3(.46,.33,.45),vec3(.035,.02,.06),uNight),(1.-smoothstep(-.004,.004,d.y-hill))*.92);
 gl_FragColor=vec4(c,1.);
}`;

export function makeSky(renderer, sun, night = 0, size = 512) {
  const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 32, 20);
  const m = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: sun.clone().normalize() }, uNight: { value: night } } });
  s.add(new THREE.Mesh(g, m));
  const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  new THREE.CubeCamera(.1, 100, rt).update(renderer, s);
  renderer.toneMapping = tm; g.dispose(); m.dispose();
  return rt.texture;
}

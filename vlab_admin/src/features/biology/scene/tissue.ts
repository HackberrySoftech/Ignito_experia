/**
 * Adds living-tissue behaviour to an organ's own GLB material without replacing it: lesions, discolouration,
 * swelling, nodules, heartbeat, breathing, selection glow and solid-looking section cuts. Textures are kept.
 * All positions are in organ space (largest side = 2, centred).
 */
import * as THREE from 'three'

export const MAX_LESIONS = 6
export type TissueUniforms = ReturnType<typeof createUniforms>
export function createUniforms() {
  return {
    uLesion: { value: Array.from({ length: MAX_LESIONS }, () => new THREE.Vector4(0, 0, 0, 1)) },
    uLesionColor: { value: Array.from({ length: MAX_LESIONS }, () => new THREE.Vector4(1, 0, 0, 0)) }, // rgb, strength
    uLesionShape: { value: Array.from({ length: MAX_LESIONS }, () => new THREE.Vector3(0, 0, 0)) }, // bulge, noise, pulse
    uTint: { value: new THREE.Vector4(1, 1, 1, 0) },
    uMottle: { value: 0 },
    uSwell: { value: 0 },
    uBump: { value: 0 },
    uTime: { value: 0 },
    uBeat: { value: 0 },
    uAtria: { value: 0 },
    uBreath: { value: 0 },
    uFocus: { value: new THREE.Vector4(0, 0, 0, 0) },
    uFocusColor: { value: new THREE.Color('#5eead4') },
  }
}

const HEAD = /* glsl */ `
uniform vec4 uLesion[${MAX_LESIONS}]; uniform vec4 uLesionColor[${MAX_LESIONS}]; uniform vec3 uLesionShape[${MAX_LESIONS}];
uniform float uTime, uSwell, uBump, uMottle, uAlter; uniform vec4 uTint, uFocus; uniform vec3 uFocusColor;
varying vec3 vOrgan;
float bHash(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float bNoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(bHash(i),bHash(i+vec3(1,0,0)),f.x),mix(bHash(i+vec3(0,1,0)),bHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(bHash(i+vec3(0,0,1)),bHash(i+vec3(1,0,1)),f.x),mix(bHash(i+vec3(0,1,1)),bHash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float bFbm(vec3 p){ return .55*bNoise(p)+.3*bNoise(p*2.1)+.15*bNoise(p*4.3); }
float bPulse(float rate){ return rate > 0. ? .55+.45*sin(uTime*rate*1.6) : 1.; }
float bLesion(int i, vec3 p, float n){ float d = distance(p,uLesion[i].xyz)/max(.001,uLesion[i].w); return smoothstep(1.,.45,d+(n-.5)*uLesionShape[i].y*1.6); }
float bHeight(vec3 p){ float h=0.; for(int i=0;i<${MAX_LESIONS};i++){ float d=distance(p,uLesion[i].xyz)/max(.001,uLesion[i].w); h+=uLesionShape[i].x*smoothstep(1.,.1,d); }
  return (h + uBump*(bNoise(p*9.)-.35)*2. + max(uSwell,0.))*uAlter; }
`
const VERTEX_HEAD = /* glsl */ `
uniform mat4 uToOrgan, uFromOrgan; uniform float uBeat, uAtria, uBreath;
${HEAD}
vec3 bMove(vec3 p, vec3 n){
  // Shrinking scales the organ; moving the surface inwards would collapse thin vessels.
  p += n*bHeight(p); p *= 1. + min(uSwell,0.)*1.8*uAlter;
  if(uBeat != 0. || uAtria != 0.){
    float w = smoothstep(.32,-.25,p.y); vec2 axis = vec2(mix(.02,.26,smoothstep(.2,-.95,p.y)), .12);
    p.xz -= (p.xz-axis)*uBeat*.13*w; p.y += uBeat*.07*w*smoothstep(.2,-1.,p.y);
    float a = smoothstep(-.2,.05,p.y)*smoothstep(.5,.25,p.y); p -= n*uAtria*.035*a;
  }
  if(uBreath != 0.){
    float lung = smoothstep(.1,.24,abs(p.x)); float low = smoothstep(.65,-1.,p.y);
    p.x += sign(p.x)*uBreath*.085*lung*(.35+low*.65); p.z += p.z*uBreath*.13*lung; p.y -= uBreath*.13*low*lung;
  }
  return p;
}`

export interface TissueOptions { toOrgan: THREE.Matrix4; altered: boolean; clip: THREE.Plane[] | null; opacity: number; hideBackFaces?: boolean }

export function tissueMaterial(source: THREE.Material, uniforms: TissueUniforms, o: TissueOptions): THREE.MeshStandardMaterial {
  const m = (source as THREE.MeshStandardMaterial).clone()
  const own = { uToOrgan: { value: o.toOrgan }, uFromOrgan: { value: o.toOrgan.clone().invert() }, uAlter: { value: o.altered ? 1 : 0 } }
  m.clippingPlanes = o.clip
  m.side = o.clip ? THREE.DoubleSide : m.side
  const alpha = o.opacity * (source.transparent ? source.opacity : 1)
  m.transparent = alpha < 0.995
  m.opacity = alpha
  m.depthWrite = alpha > 0.6
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, own)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', `vOrgan = (uToOrgan*vec4(position,1.)).xyz;
        vec3 transformed = (uFromOrgan*vec4(bMove(vOrgan, normalize(mat3(uToOrgan)*objectNormal)),1.)).xyz;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float bn = bFbm(vOrgan*7.);
        if(uAlter > 0.){
          float lum = dot(diffuseColor.rgb, vec3(.3,.59,.11));
          float mot = mix(1., smoothstep(.3,.6,bn), uMottle);
          diffuseColor.rgb = mix(diffuseColor.rgb, uTint.rgb*(.55+.9*lum), uTint.a*mot);
          for(int i=0;i<${MAX_LESIONS};i++){ float a = bLesion(i,vOrgan,bn)*uLesionColor[i].a*bPulse(uLesionShape[i].z);
            diffuseColor.rgb = mix(diffuseColor.rgb, uLesionColor[i].rgb*(.7+.6*lum), a); }
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if(uAlter > 0.){ float bh = bHeight(vOrgan); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 r1 = cross(py,normal), r2 = cross(normal,px); float det = dot(px,r1);
          vec3 g = sign(det)*(dFdx(bh)*r1+dFdy(bh)*r2); normal = normalize(abs(det)*normal-g); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if(uAlter > 0.) for(int i=0;i<${MAX_LESIONS};i++) if(uLesionShape[i].z > .5) totalEmissiveRadiance += uLesionColor[i].rgb*bLesion(i,vOrgan,bn)*uLesionColor[i].a*pow(bPulse(uLesionShape[i].z),2.)*.45;
        if(uFocus.w > 0.){ float fd = distance(vOrgan,uFocus.xyz)/uFocus.w; float ring = smoothstep(.14,0.,abs(fd-.85))+.35*smoothstep(.95,.2,fd);
          totalEmissiveRadiance += uFocusColor*ring*(.32+.1*sin(uTime*3.)); }`)
      // A section cut shows the inside of the shell. Drawing it in one flat tissue tone makes the cut look solid.
      .replace('#include <tonemapping_fragment>', `${o.clip ? 'if(!gl_FrontFacing) gl_FragColor.rgb = mix(diffuse*vec3(.62,.3,.3), vec3(.5,.14,.13), .45)*(.72+.45*bFbm(vOrgan*22.));' : ''}
        #include <tonemapping_fragment>`)
  }
  m.customProgramCacheKey = () => `bio-tissue-${o.clip ? 1 : 0}`
  return m
}

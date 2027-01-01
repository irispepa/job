import * as THREE from 'three';
import { surface, blobTexture, type SurfaceName } from './textures';
import { P } from './palette';

/** World surfaces: a texture, a finish and how shiny. Hue comes from vertex colour. */
const WORLD = {
  plaster: { tex: 'plaster', rough: 1.3, metal: 0 }, wood: { tex: 'wood', rough: 0.85, metal: 0 }, tile: { tex: 'tile', rough: 0.5, metal: 0 },
  carpet: { tex: 'carpet', rough: 1.5, metal: 0 }, metal: { tex: 'metal', rough: 0.6, metal: 0.85 }, panel: { tex: 'panel', rough: 0.8, metal: 0.35 },
  brick: { tex: 'brick', rough: 1.4, metal: 0 }, concrete: { tex: 'concrete', rough: 1.35, metal: 0 }, asphalt: { tex: 'asphalt', rough: 1.3, metal: 0 },
  fabric: { tex: 'fabric', rough: 1.5, metal: 0 }, paint: { tex: 'smooth', rough: 0.65, metal: 0 }, glazed: { tex: 'smooth', rough: 0.22, metal: 0 }, gold: { tex: 'metal', rough: 0.42, metal: 1 },
} satisfies Record<string, { tex: SurfaceName; rough: number; metal: number }>;
export type WorldMat = keyof typeof WORLD;

type Shader = THREE.WebGLProgramParametersWithUniforms;
const shared = <T extends THREE.Material>(m: T): T => { m.userData.shared = true; return m; };

/** Coloured edge light, used on everything that moves so it pops off the background. */
const RIM = /* glsl */ `
  { float f = 1.0 - saturate(dot(normal, normalize(vViewPosition))); float up = saturate(normal.y * 0.5 + 0.65);
    totalEmissiveRadiance += uRim * smoothstep(0.55, 1.0, f) * up * (0.35 + 0.65 * diffuseColor.rgb); }`;
export const rimColor = { value: new THREE.Color('#ffd9b8').multiplyScalar(0.28) };

const worldCache = new Map<string, THREE.MeshStandardMaterial>();
/**
 * Static scenery. `baked` reads irradiance from the `bake` vertex attribute instead of ambient light,
 * so rooms get soft shadows, bounce and corner darkening for free. Real lights still add on top.
 */
export function worldMaterial(name: WorldMat, baked = true): THREE.MeshStandardMaterial {
  const key = `${name}|${baked}`; const hit = worldCache.get(key); if (hit) return hit;
  const d = WORLD[name], s = surface(d.tex);
  const m = shared(new THREE.MeshStandardMaterial({ vertexColors: true, map: s.map, normalMap: s.normalMap, roughnessMap: s.roughnessMap, roughness: d.rough, metalness: d.metal, normalScale: new THREE.Vector2(s.bump, s.bump) }));
  m.name = `world-${name}`;
  m.envMapIntensity = d.metal > 0.5 ? 1 : 0.55;
  if (baked) {
    m.onBeforeCompile = (sh: Shader) => {
      sh.vertexShader = `attribute vec3 bake; varying vec3 vBake;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvBake = bake;');
      sh.fragmentShader = `varying vec3 vBake;\n${sh.fragmentShader}`
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
          #if defined( RE_IndirectDiffuse )
            irradiance = vBake * PI;
          #endif
          #if defined( RE_IndirectSpecular )
            radiance *= clamp(dot(vBake, vec3(0.5)), 0.05, 1.3);
          #endif`);
    };
    m.customProgramCacheKey = () => 'baked';
  }
  worldCache.set(key, m); return m;
}

let toy: THREE.MeshStandardMaterial | null = null;
/**
 * The one material for characters, robots, vehicles and loose props.
 * Vertex colour sets hue; the `surf` attribute sets roughness, metalness and glow per vertex. One material, one draw call.
 */
export function toyMaterial(): THREE.MeshStandardMaterial { return (toy ??= shared(makeToy())); }
/** Own copy, for flashing or tinting a single object. */
export const toyMaterialOwn = (): THREE.MeshStandardMaterial => makeToy();

function makeToy(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, emissive: '#000000' });
  m.name = 'toy'; m.envMapIntensity = 0.8;
  m.onBeforeCompile = (sh: Shader) => {
    sh.uniforms.uRim = rimColor;
    sh.vertexShader = `attribute vec3 surf; varying vec3 vSurf;\n${sh.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
    sh.fragmentShader = `varying vec3 vSurf; uniform vec3 uRim;\n${sh.fragmentShader}`
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * vSurf.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vSurf.z;${RIM}`);
  };
  m.customProgramCacheKey = () => 'toy';
  return m;
}

const glows = new Map<string, THREE.MeshBasicMaterial>();
/** Lamps, screens and signs. Power over 1 blooms. */
export function glowMaterial(color: string, power = 2): THREE.MeshBasicMaterial {
  const k = `${color}|${power}`; let m = glows.get(k);
  if (!m) { m = shared(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) })); glows.set(k, m); }
  return m;
}

let glass: THREE.MeshStandardMaterial | null = null;
export function glassMaterial(): THREE.MeshStandardMaterial {
  return (glass ??= shared(new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.2, roughness: 0.06, metalness: 0.1, envMapIntensity: 2.2, depthWrite: false })));
}

let outline: THREE.MeshBasicMaterial | null = null;
/** Ink hull for things you can touch. Outline means "interactive" everywhere in the game. */
export function outlineMaterial(): THREE.MeshBasicMaterial {
  if (outline) return outline;
  const m = shared(new THREE.MeshBasicMaterial({ color: P.cream, side: THREE.BackSide }));
  m.onBeforeCompile = (sh: Shader) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    { vec3 n = normalize(normalMatrix * objectNormal); gl_Position.xy += normalize(n.xy + 1e-5) * vec2(projectionMatrix[0][0] / projectionMatrix[1][1], 1.0) * 0.009 * gl_Position.w; }`).replace('#include <begin_vertex>', 'vec3 objectNormal = normal;\n#include <begin_vertex>'); };
  m.customProgramCacheKey = () => 'outline';
  return (outline = m);
}

let shadow: THREE.MeshBasicMaterial | null = null;
export function contactMaterial(): THREE.MeshBasicMaterial {
  return (shadow ??= shared(new THREE.MeshBasicMaterial({ color: '#1a0c22', alphaMap: null, map: blobTexture(), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
}

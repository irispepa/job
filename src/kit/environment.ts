import * as THREE from 'three';

/** A small painted studio: warm key softbox, pink bounce, cool back wall. Everything shiny reflects this. */
export function createEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(20, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `varying vec3 d; void main(){ float y = normalize(d).y;
        vec3 floorC = vec3(0.22,0.10,0.13), mid = vec3(0.42,0.30,0.42), top = vec3(0.55,0.62,0.85);
        vec3 c = y < 0.0 ? mix(mid, floorC, smoothstep(0.0,-0.5,y)) : mix(mid, top, smoothstep(0.0,0.8,y));
        gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  scene.add(sky);
  const box = (color: string, power: number, w: number, h: number, x: number, y: number, z: number): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
  };
  box('#ffe2b0', 9, 7, 5, 7, 9, 6);
  box('#ffd0e4', 3, 4, 8, -11, 3, 3);
  box('#9fd4ff', 5, 9, 2.5, -3, 6, -11);
  box('#ffffff', 6, 1.2, 9, 11, 2, -5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  return tex;
}

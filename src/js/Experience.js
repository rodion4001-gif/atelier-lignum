import * as THREE from 'three';

function studioEnvironment(renderer, electric) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(electric ? 0x20232e : 0x24201e);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const diffuser = ctx.createRadialGradient(64, 64, 19, 64, 64, 64);
  diffuser.addColorStop(0, '#fff');
  diffuser.addColorStop(.63, '#e9e9e9');
  diffuser.addColorStop(1, '#101010');
  ctx.fillStyle = diffuser;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const panels = [
    { color: electric ? 0xffeee9 : 0xffeee0, strength: 4.4, size: [2.5, 4.4], position: [-3, 2.5, 4.3] },
    { color: 0xd4e2ff, strength: 2.0, size: [3.4, 3.6], position: [3.9, -.2, 3.9] },
    { color: electric ? 0xb9caff : 0xffdbb2, strength: 4.0, size: [1.4, 4.2], position: [2.3, 1.1, -3.8] },
    { color: 0xf0e9e1, strength: 2.2, size: [3.2, 2.6], position: [0, 4.3, -.2] },
  ];
  for (const { color, strength, size, position } of panels) {
    const material = new THREE.MeshBasicMaterial({ map, color, toneMapped: false });
    material.color.multiplyScalar(strength);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
    panel.position.set(...position);
    panel.lookAt(0, -.03, 0);
    studio.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(studio, .035).texture;
  generator.dispose();
  for (const panel of studio.children) {
    panel.geometry.dispose();
    panel.material.dispose();
  }
  map.dispose();
  return environment;
}

export class Experience {
  constructor(canvas, reducedMotion, electric = false) {
    this.reducedMotion = reducedMotion;
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.scene.environmentIntensity = .82;
    this.camera = new THREE.PerspectiveCamera(34, 1, .1, 20);
    this.scene.environment = studioEnvironment(this.renderer, electric);

    const key = this.light(electric ? 0xfff1e9 : 0xffeddc, electric ? 2.65 : 2.1, [-3, 3.6, 5]);
    key.castShadow = true;
    const shadowSize = matchMedia('(pointer:coarse)').matches ? 1024 : 2048;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(key.shadow.camera, { left: -1.23, right: 1.23, top: 1.33, bottom: -1.33, near: 5.3, far: 9 });
    key.shadow.normalBias = .0016;
    key.shadow.bias = -.00010;
    key.shadow.radius = 1.8;
    this.light(0xd3e2ff, electric ? .75 : .59, [4, -.25, 3]);
    this.rim = this.light(electric ? 0xaec4ff : 0xffd4a3, 1.6, [2.2, 2.8, -3]);
    this.rake = this.light(electric ? 0xe9d9ff : 0xffd0a5, 0, [-2, 0, 2]);
    this.fretLight = new THREE.SpotLight(electric ? 0xe9eeff : 0xffefda, 0, 3, .20, .77);
    this.scene.add(this.fretLight, this.fretLight.target);
    this.resize = this.resize.bind(this);
    this.resize();
    addEventListener('resize', this.resize);
    this.dust = this.createDust(electric);
    this.scene.add(this.dust);
  }

  light(color, intensity, position) {
    const light = new THREE.DirectionalLight(color, intensity);
    light.position.set(...position);
    this.scene.add(light);
    return light;
  }

  createDust(electric) {
    const vertices = new Float32Array(150 * 3);
    for (let i = 0; i < vertices.length; i++) vertices[i] = (Math.random() - .5) * (i % 3 === 0 ? 10 : 5);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext('2d');
    const glow = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, '#fff5cc');
    glow.addColorStop(.15, '#fff0b8dd');
    glow.addColorStop(1, '#d4a35900');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 32, 32);
    return new THREE.Points(geometry, new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(canvas), color: electric ? 0xd483a0 : 0xffc16d, size: .025, transparent: true, opacity: electric ? .36 : .55, depthWrite: false,
    }));
  }

  resize() {
    this.width = innerWidth;
    this.height = innerHeight;
    this.mobile = matchMedia('(max-width: 680px)').matches;
    this.camera.aspect = this.width / this.height;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.mobile ? 1.55 : 2));
    this.renderer.setSize(this.width, this.height);
  }

  start(guitar, targetPose) {
    this.scene.add(guitar.rig);
    if (guitar.stage) this.scene.add(guitar.stage);
    const pose = { ...targetPose };
    const channels = Object.keys(pose);
    let previous;
    this.renderer.setAnimationLoop((milliseconds) => {
      const dt = previous === undefined ? 0 : Math.min(.05, (milliseconds - previous) * .001);
      previous = milliseconds;
      for (const key of channels) pose[key] = this.reducedMotion ? targetPose[key] : THREE.MathUtils.damp(pose[key], targetPose[key], 10.5, dt);
      const t = this.reducedMotion ? 0 : milliseconds * .001;
      const distance = pose.distance * (this.mobile ? 2.04 : Math.max(1, 1.23 / this.camera.aspect));
      const centerX = pose.centerX ?? 0;
      this.camera.position.set(centerX + Math.sin(pose.orbit) * distance, pose.focus + .12, Math.cos(pose.orbit) * distance);
      this.camera.lookAt(centerX, pose.focus, 0);
      this.camera.updateProjectionMatrix();
      this.camera.projectionMatrix.elements[8] -= this.mobile ? 0 : pose.x;
      this.camera.projectionMatrix.elements[9] -= this.mobile ? .39 : pose.y;
      this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
      this.rim.intensity = pose.rim * .52;
      this.rake.intensity = pose.glint * .66;
      this.rake.position.x = -2 + pose.sweep * 4;
      const fretHeight = THREE.MathUtils.lerp(-.14, .63, pose.fretPolish);
      this.fretLight.intensity = Math.sin(Math.PI * pose.fretPolish) * 5;
      this.fretLight.position.set(guitar.rig.position.x - .61, fretHeight + .18, 1.14);
      this.fretLight.target.position.set(guitar.rig.position.x + fretHeight * .11, fretHeight, .133);
      this.dust.rotation.z = t * .012;
      this.dust.position.y = Math.sin(t * .17) * .19;
      guitar.update(t, dt, pose);
      this.renderer.render(this.scene, this.camera);
    });
  }
}

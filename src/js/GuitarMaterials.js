import { CanvasTexture, MathUtils, SRGBColorSpace } from 'three';

const finishes = {
  'Spruce soundboard': { seed: 72, roughness: .39, coat: .47, relief: .21, spruce: true },
  Rosewood: { seed: 93, roughness: .42, coat: .40, relief: .35 },
  Ebony: { seed: 12, roughness: .67, coat: .06, relief: .37 },
  Mahogany: { seed: 113, roughness: .49, coat: .28, relief: .38 },
};

function surface(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  return { canvas, ctx };
}

function woodMaps(source, finish) {
  const size = 768;
  const color = surface(size);
  const roughness = surface(size);
  const normal = surface(size);
  color.ctx.drawImage(source.image, 0, 0, size, size);
  const albedo = color.ctx.getImageData(0, 0, size, size);
  const rough = roughness.ctx.createImageData(size, size);
  const normals = normal.ctx.createImageData(size, size);
  const heights = new Float32Array(size * size);
  let seed = finish.seed;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const growth = Array.from({ length: size + 64 }, () => random());
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pixel = y * size + x;
      const i = pixel * 4;
      const across = x + 28 + Math.sin(y * .009 + x * .013) * 2.9 + Math.sin(y * .022 + x * .067) * .67;
      const band = Math.floor(across);
      const fiber = MathUtils.lerp(growth[band], growth[band + 1], across - band);
      const pore = Math.max(0, Math.sin(across * 1.88) * Math.sin(y * .29 + x * 4.8) - .57);
      const broad = Math.sin(x * .085 + Math.sin(y * .006) * 1.9);
      const glint = Math.sin(y * .044 + x * .021) * Math.sin(y * .017 - x * .012);
      const grain = (fiber - .5) * 19 - pore * 20 + broad * 4 + glint * 4;
      const red = albedo.data[i];
      const spruceTone = finish.spruce ? MathUtils.smoothstep(red, 70, 160) : 0;
      albedo.data[i] += spruceTone * 14 + grain * .53;
      albedo.data[i + 1] += spruceTone * 22 + grain * .50;
      albedo.data[i + 2] += spruceTone * 16 + grain * .38;
      albedo.data[i + 3] = 255;
      const r = 160 + fiber * 39 + pore * 62 + glint * 14;
      rough.data[i] = rough.data[i + 1] = rough.data[i + 2] = r;
      rough.data[i + 3] = 255;
      heights[pixel] = fiber * .57 - pore * .54 + broad * .18 + glint * .08;
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const pixel = y * size + x;
      const dx = heights[y * size + Math.max(0, x - 1)] - heights[y * size + Math.min(size - 1, x + 1)];
      const dy = heights[Math.min(size - 1, y + 1) * size + x] - heights[Math.max(0, y - 1) * size + x];
      const k = 127 / Math.hypot(dx, dy, 1);
      const i = pixel * 4;
      normals.data[i] = 128 + dx * k;
      normals.data[i + 1] = 128 + dy * k;
      normals.data[i + 2] = 128 + k;
      normals.data[i + 3] = 255;
    }
  }
  color.ctx.putImageData(albedo, 0, 0);
  roughness.ctx.putImageData(rough, 0, 0);
  normal.ctx.putImageData(normals, 0, 0);

  if (finish.spruce) {
    for (let i = 0; i < 94; i++) {
      const x = size * (.38 + random() * .32);
      const y = size * (.34 + random() * .39);
      const length = 4 + random() ** 2 * 28;
      roughness.ctx.strokeStyle = `rgba(245,245,245,${.10 + random() * .26})`;
      roughness.ctx.lineWidth = .45 + random() * .65;
      roughness.ctx.beginPath();
      roughness.ctx.moveTo(x, y);
      roughness.ctx.quadraticCurveTo(x + length * .35, y - length * .24, x + length, y - length * .66);
      roughness.ctx.stroke();
    }
  }

  return [color, roughness, normal].map(({ canvas }, index) => {
    const map = new CanvasTexture(canvas);
    map.flipY = source.flipY;
    map.wrapS = source.wrapS;
    map.wrapT = source.wrapT;
    map.anisotropy = 8;
    if (index === 0) map.colorSpace = SRGBColorSpace;
    return map;
  });
}

export function finishGuitar(root) {
  const materials = new Set();
  root.traverse((node) => {
    if (node.isMesh) materials.add(node.material);
  });
  for (const material of materials) {
    const name = material.name.split('.')[0];
    const finish = finishes[name];
    if (finish && material.map) {
      const oldMap = material.map;
      [material.map, material.roughnessMap, material.normalMap] = woodMaps(oldMap, finish);
      oldMap.dispose();
      material.normalScale.setScalar(finish.relief);
      material.roughness = finish.roughness;
      if (finish.coat !== undefined) {
        material.clearcoat = finish.coat;
        material.clearcoatRoughness = .35;
      }
    }
    if (name === 'Aged brass') material.roughness = .34;
    if (name === 'Bone') material.roughness = .49;
    material.needsUpdate = true;
  }
}

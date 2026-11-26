import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const forward = new THREE.Vector3(0, 0, 1);
const brass = () => new THREE.MeshStandardMaterial({ color: 0xae8b4d, metalness: .68, roughness: .36 });

function surface(parent, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function box(parent, material, size, at, radius = .008) {
  return surface(parent, new RoundedBoxGeometry(...size, 2, radius), material, ...at);
}

function disk(parent, material, radius, depth, at) {
  const mesh = surface(parent, new THREE.CylinderGeometry(radius, radius, depth, 24), material, ...at);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function texture(draw, width, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function covering(grille) {
  const map = texture((ctx, w, h) => {
    const image = ctx.createImageData(w, h);
    let seed = 47;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const fleck = (seed >>> 27) * .38;
        const weave = grille
          ? (x % 5 < 2 ? 18 : 0) + ((y + (x % 5 < 2 ? 0 : 3)) % 6 < 2 ? 12 : 0)
          : 10 * Math.sin(x * .24 + Math.sin(y * .53)) * Math.cos(y * .42 + Math.sin(x * .31));
        const shade = Math.cos((x / w - .5) * 2.4) * 3 + 13 + weave + fleck;
        const i = (y * w + x) * 4;
        image.data[i] = shade;
        image.data[i + 1] = shade * .96;
        image.data[i + 2] = shade * .89;
        image.data[i + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }, 512);
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: grille ? .003 : .006, roughness: grille ? .96 : .75 });
}

function logo(parent, width, height, y, z) {
  const map = texture((ctx, w, h) => {
    ctx.font = 'italic 600 76px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e7dfca';
    ctx.fillText('Lignum', w / 2, h * .55);
  }, 384, 112);
  const sign = surface(parent, new THREE.PlaneGeometry(width, height), new THREE.MeshStandardMaterial({
    map, transparent: true, depthWrite: false, roughness: .68,
  }), 0, y, z);
  sign.castShadow = false;
}

function plug(parent, rubber, metal) {
  const connector = new THREE.Group();
  parent.add(connector);
  disk(connector, metal, .0036, .014, [0, 0, .001]);
  disk(connector, metal, .010, .008, [0, 0, .012]);
  disk(connector, rubber, .011, .024, [0, 0, .025]);
  for (const z of [.037, .041, .045]) disk(connector, rubber, .008, .003, [0, 0, z]);
  return connector;
}

export class AmplifierRig {
  constructor(guitarSocket) {
    this.stage = new THREE.Group();
    const stack = new THREE.Group();
    stack.position.set(.63, 0, -.046);
    stack.rotation.y = -.10;
    this.stage.add(stack);
    this.guitarSocket = guitarSocket;
    const wrap = covering(false);
    const cloth = covering(true);
    const black = new THREE.MeshStandardMaterial({ color: 0x141419, roughness: .61 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xa39b83, metalness: .16, roughness: .55 });
    const gold = brass();
    const steel = new THREE.MeshStandardMaterial({ color: 0x9497a0, metalness: .83, roughness: .29 });
    const cabinetY = -.57;
    const part = (x, y, z) => {
      const node = new THREE.Group();
      node.position.set(x, y, z);
      stack.add(node);
      return node;
    };

    box(stack, wrap, [.826, .865, .062], [0, cabinetY, -.146]);
    for (const side of [-1, 1]) {
      box(stack, wrap, [.050, .883, .351], [side * .420, cabinetY, .003], .017);
    }
    for (const side of [-1, 1]) {
      const wall = part(0, cabinetY + side * .423, .003);
      box(wall, wrap, [.846, .044, .351], [0, 0, 0], .015);
      if (side < 0) {
        for (const x of [-.31, .31]) for (const z of [-.10, .10]) {
          box(wall, black, [.052, .045, .048], [x, -.036, z], .006);
          const wheel = disk(wall, black, .023, .022, [x, -.067, z]);
          wheel.rotation.y = Math.PI / 2;
        }
      }
    }
    const grille = part(0, cabinetY, .164);
    box(grille, black, [.837, .843, .034], [0, 0, 0], .012);
    box(grille, trim, [.793, .808, .008], [0, 0, .019], .007);
    box(grille, cloth, [.782, .797, .011], [0, 0, .024], .007);
    logo(grille, .339, .099, .076, .0305);
    for (const x of [-.401, .401]) for (const y of [-.407, .407]) {
      box(grille, black, [.034, .034, .022], [x, y, .015], .010);
      disk(grille, steel, .0035, .002, [x, y, .027]);
    }

    const head = part(0, .014, -.004);
    box(head, wrap, [.873, .278, .326], [0, 0, 0], .019);
    box(head, trim, [.807, .165, .008], [0, .037, .165]);
    box(head, cloth, [.792, .153, .007], [0, .037, .170]);
    logo(head, .264, .077, .037, .1745);
    box(head, gold, [.793, .063, .013], [0, -.089, .171], .004);
    for (const x of [-.112, -.046, .020, .086, .152, .218]) {
      disk(head, black, .016, .011, [x, -.090, .180]);
      disk(head, gold, .0125, .009, [x, -.090, .185]);
      box(head, black, [.003, .010, .002], [x, -.086, .191], .0006);
    }
    box(head, black, [.027, .022, .010], [.346, -.090, .181]);
    const indicator = new THREE.MeshStandardMaterial({ color: 0x64201b, emissive: 0xff4230, emissiveIntensity: 2.6 });
    disk(head, indicator, .006, .004, [.300, -.089, .180]);
    this.ampSocket = new THREE.Object3D();
    head.add(this.ampSocket);
    this.ampSocket.position.set(-.309, -.089, .180);
    disk(head, steel, .011, .004, [-.309, -.089, .178]);
    disk(head, black, .006, .003, [-.309, -.089, .181]);

    const shadow = texture((ctx, w, h) => {
      const falloff = ctx.createRadialGradient(w / 2, h / 2, 11, w / 2, h / 2, w / 2);
      falloff.addColorStop(0, '#000b');
      falloff.addColorStop(1, '#0000');
      ctx.fillStyle = falloff;
      ctx.fillRect(0, 0, w, h);
    }, 128);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.48, .87), new THREE.MeshBasicMaterial({
      map: shadow, transparent: true, depthWrite: false,
    }));
    floor.position.set(.63, -1.084, .07);
    floor.rotation.x = -Math.PI / 2;
    this.stage.add(floor);
    this.headPlug = plug(this.stage, black, steel);
    this.guitarPlug = plug(this.stage, black, steel);
    const jacket = new THREE.MeshStandardMaterial({ color: 0x292530, roughness: .57 });
    this.cable = new THREE.Mesh(new THREE.BufferGeometry(), jacket);
    this.cable.castShadow = true;
    this.stage.add(this.cable);
    this.lastHead = new THREE.Vector3(Infinity, Infinity, Infinity);
    this.lastGuitar = this.lastHead.clone();
  }

  update() {
    const head = this.ampSocket.getWorldPosition(this.headPlug.position);
    const jack = this.guitarSocket.getWorldPosition(this.guitarPlug.position);
    const headDir = forward.clone().applyQuaternion(this.ampSocket.getWorldQuaternion(this.headPlug.quaternion));
    const jackDir = forward.clone().applyQuaternion(this.guitarSocket.getWorldQuaternion(this.guitarPlug.quaternion));
    if (head.distanceToSquared(this.lastHead) + jack.distanceToSquared(this.lastGuitar) < 4e-8) return;
    this.lastHead.copy(head);
    this.lastGuitar.copy(jack);
    const headLead = head.clone().addScaledVector(headDir, .050);
    const guitarLead = jack.clone().addScaledVector(jackDir, .050);
    const span = head.x - guitarLead.x;
    const points = [
      headLead, headLead.clone().addScaledVector(headDir, .094),
      new THREE.Vector3(head.x - .035, -.56, .43),
      new THREE.Vector3(head.x - span * .16, -1.024, .53),
      new THREE.Vector3(head.x - span * .53, -1.067, .59),
      new THREE.Vector3(guitarLead.x + span * .12, -1.036, .49),
      guitarLead.clone().addScaledVector(jackDir, .078), guitarLead,
    ];
    this.cable.geometry.dispose();
    this.cable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 60, .0055, 8, false);
  }
}

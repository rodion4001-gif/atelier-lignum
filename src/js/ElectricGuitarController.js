import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { GuitarController } from './GuitarController.js';
import { GuitarStrings } from './GuitarStrings.js';
import { AmplifierRig } from './AmplifierRig.js';

const nutY = .713;
const scaleLength = 1.253;
const fretY = (fret) => nutY - scaleLength * (1 - 2 ** (-fret / 12));
const posts = [[-.034, .990], [-.018, .953], [-.001, .916], [.015, .878], [.033, .839], [.050, .800]];
const tailY = (i) => -.664 + i * .005;
const bridgeY = -.54;
const postsX = [-.076, .076];

function guitarBody() {
  const shape = new THREE.Shape();
  shape.moveTo(-.057, -.128);
  shape.quadraticCurveTo(-.092, -.177, -.186, -.201);
  shape.bezierCurveTo(-.178, -.295, -.139, -.374, -.172, -.466);
  shape.bezierCurveTo(-.219, -.616, -.371, -.964, -.441, -1.117);
  shape.quadraticCurveTo(-.454, -1.146, -.431, -1.126);
  shape.bezierCurveTo(-.247, -.916, -.057, -.725, .024, -.724);
  shape.bezierCurveTo(.108, -.708, .258, -.827, .344, -.893);
  shape.quadraticCurveTo(.357, -.905, .350, -.885);
  shape.bezierCurveTo(.291, -.741, .180, -.507, .167, -.410);
  shape.bezierCurveTo(.159, -.350, .275, -.136, .334, -.012);
  shape.quadraticCurveTo(.364, .046, .334, .022);
  shape.bezierCurveTo(.243, -.058, .140, -.182, .088, -.184);
  shape.quadraticCurveTo(.057, -.190, .047, -.136);
  shape.closePath();
  return shape;
}

function polygon(points) {
  return new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
}

function woodFinish() {
  const canvas = document.createElement('canvas');
  const size = canvas.width = canvas.height = 768;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(size, size);
  const relief = document.createElement('canvas');
  relief.width = relief.height = size;
  const height = relief.getContext('2d');
  const bump = height.createImageData(size, size);
  let seed = 1983;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const fibers = Array.from({ length: size + 48 }, random);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size - .5;
      const along = x + 22 + Math.sin(y * .005 + x * .015) * 7 + Math.sin(y * .015) * 1.8;
      const f = Math.floor(along);
      const fine = THREE.MathUtils.lerp(fibers[f], fibers[f + 1], along - f);
      const fibersDark = Math.max(0, Math.sin(along * 1.65) * Math.sin(y * .14 + x * 2.7) - .48);
      const grain = (fine - .5) * 42 + Math.cos(along * .19) * 9 + Math.sin(along * .071) * 11 - fibersDark * 32;
      const glow = 1 - Math.abs(u) * .40;
      const i = (y * size + x) * 4;
      pixels.data[i] = (169 + grain) * glow;
      pixels.data[i + 1] = (33 + grain * .43) * glow;
      pixels.data[i + 2] = (31 + grain * .47) * glow;
      pixels.data[i + 3] = 255;
      bump.data[i] = bump.data[i + 1] = bump.data[i + 2] = 127 + grain * .67;
      bump.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  height.putImageData(bump, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(relief);
  bumpMap.anisotropy = 8;
  return new THREE.MeshPhysicalMaterial({ map, bumpMap, bumpScale: .0038, roughness: .35, clearcoat: .72, clearcoatRoughness: .23 });
}

function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const part = new THREE.Mesh(geometry, material);
  part.position.set(x, y, z);
  part.castShadow = part.receiveShadow = true;
  parent.add(part);
  return part;
}

function plate(parent, shape, material, z, depth, rim, bevelSize = rim) {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 24, bevelEnabled: true, bevelSegments: 3, bevelThickness: rim, bevelSize, steps: 1,
  });
  return mesh(parent, geometry, material, 0, 0, z);
}

function block(parent, material, size, at, rim = .004) {
  return mesh(parent, new RoundedBoxGeometry(...size, 2, rim), material, ...at);
}

function cylinder(parent, material, radius, height, x, y, z, taper = radius) {
  const part = mesh(parent, new THREE.CylinderGeometry(radius, taper, height, 20), material, x, y, z);
  part.rotation.x = Math.PI / 2;
  return part;
}

function screw(parent, metal, dark, x, y, z) {
  cylinder(parent, metal, .005, .0025, x, y, z);
  block(parent, dark, [.0055, .0012, .0006], [x, y, z + .0016], .0002);
}

function group(parent, name, x = 0, y = 0, z = 0) {
  const result = new THREE.Group();
  result.name = name;
  result.position.set(x, y, z);
  parent.add(result);
  return result;
}

function bridgeAssembly(root, metal, dark) {
  const bridge = group(root, 'Electric bridge', 0, bridgeY, .12);
  const base = polygon([[-.085, -.019], [-.080, -.024], [.080, -.024], [.085, -.019],
    [.085, .021], [.080, .026], [-.080, .026], [-.085, .021]]);
  for (const x of postsX) {
    const opening = new THREE.Path();
    opening.absarc(x, 0, .0060, 0, Math.PI * 2, true);
    base.holes.push(opening);
    cylinder(root, dark, .012, .007, x, bridgeY, .121);
    cylinder(root, metal, .007, .004, x, bridgeY, .125);
  }
  plate(bridge, base, metal, .014, .009, .002, .0014);
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * .022;
    const y = .010 + i * .0019;
    block(bridge, metal, [.018, .021, .013], [x, y, .0345], .003);
    cylinder(root, dark, .0042, .003, x * .88, tailY(i), .121);
  }
  return bridge;
}

function bridgeFasteners(root, dark) {
  const steel = new THREE.MeshStandardMaterial({ color: 0xb0b3b9, metalness: .84, roughness: .31 });
  const blackRubber = new THREE.MeshStandardMaterial({ color: 0x26232a, roughness: .66 });
  const grip = new THREE.MeshStandardMaterial({ color: 0x974c3b, roughness: .46 });
  const helix = new THREE.CatmullRomCurve3(Array.from({ length: 73 }, (_, i) => {
    const theta = i / 72 * 7 * Math.PI * 2;
    return new THREE.Vector3(.0048 * Math.cos(theta), .0048 * Math.sin(theta), -.032 + i / 72 * .028);
  }));
  const thread = new THREE.TubeGeometry(helix, 80, .00087, 6, false);
  const fasteners = postsX.map(() => {
    const stud = group(root, 'Bridge mounting screw');
    cylinder(stud, steel, .0047, .034, 0, 0, -.016);
    mesh(stud, thread, steel);
    cylinder(stud, steel, .0095, .006, 0, 0, .002);
    block(stud, dark, [.013, .0021, .001], [0, 0, .0052], .0003);
    return stud;
  });
  const driver = group(root, 'Flat-head screwdriver');
  block(driver, steel, [.010, .0017, .011], [0, 0, .005], .0007);
  cylinder(driver, steel, .004, .071, 0, 0, .043);
  cylinder(driver, blackRubber, .013, .022, 0, 0, .087);
  cylinder(driver, grip, .022, .072, 0, 0, .129, .019);
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    const rib = block(driver, blackRubber, [.003, .008, .053], [.020 * Math.cos(angle), .020 * Math.sin(angle), .131], .0012);
    rib.rotation.z = angle;
  }
  return { fasteners, driver };
}

function tightenBridge({ fasteners, driver }, progress) {
  const { smoothstep, lerp } = THREE.MathUtils;
  const turns = [
    smoothstep(progress, .12, .43),
    smoothstep(progress, .62, .93),
  ];
  const align = [
    smoothstep(progress, .015, .11),
    smoothstep(progress, .50, .61),
  ];
  for (const [i, stud] of fasteners.entries()) {
    const park = 1 - align[i];
    stud.position.set(postsX[i] + (i ? .058 : -.058) * park, bridgeY - .041 * park,
      .147 + (1 - turns[i]) * .014 + (1 - align[i]) * .048);
    stud.rotation.z = -Math.PI * 8 * turns[i];
  }
  driver.visible = progress > .030 && progress < .998;
  if (!driver.visible) return;
  const transfer = smoothstep(progress, .46, .57);
  const firstLift = (1 - smoothstep(progress, .03, .12)) * .073 + smoothstep(progress, .43, .48) * .079;
  const secondLift = (1 - smoothstep(progress, .55, .62)) * .079 + smoothstep(progress, .94, 1) * .106;
  driver.position.lerpVectors(fasteners[0].position, fasteners[1].position, transfer);
  driver.position.z += .0057 + lerp(firstLift, secondLift, transfer);
  driver.rotation.z = progress < .46 ? fasteners[0].rotation.z : -Math.PI * 8 + fasteners[1].rotation.z;
}

function pickup(root, metal, dark, y) {
  const housing = group(root, 'Pickup housing', 0, y, .12);
  block(housing, dark, [.194, .082, .008], [0, 0, .004], .009);
  block(housing, dark, [.177, .070, .007], [0, 0, .009], .006);
  for (const x of [-.095, .095]) {
    for (const y of [-.035, .035]) screw(housing, metal, dark, x, y, .009);
  }
  const cover = group(housing, 'Pickup cover');
  block(cover, dark, [.170, .064, .019], [0, 0, .013], .008);
  for (let i = 0; i < 6; i++) {
    screw(cover, metal, dark, (i - 2.5) * .021, -.014, .0235);
    cylinder(cover, dark, .0023, .0011, (i - 2.5) * .021, .014, .023);
  }
  return cover;
}

function neckAssembly(root, materials) {
  const { dark, metal, cream, walnut, fret, lacquer } = materials;
  const neck = group(root, 'Electric neck', 0, -.012);
  plate(neck, polygon([[-.064, -.191], [.064, -.191], [.043, .733], [-.043, .733]]), walnut, .050, .077, .005);
  plate(neck, polygon([[-.064, -.190], [.064, -.190], [.043, .711], [-.043, .711]]), dark, .134, .007, .002);
  const head = new THREE.Shape();
  head.moveTo(-.042, .72);
  head.quadraticCurveTo(-.043, .76, -.086, .803);
  head.bezierCurveTo(-.071, .870, -.034, .956, -.077, 1.067);
  head.bezierCurveTo(-.018, 1.037, .026, .958, .046, .889);
  head.quadraticCurveTo(.067, .821, .077, .783);
  head.quadraticCurveTo(.041, .764, .041, .722);
  head.closePath();
  const headstock = plate(neck, head, lacquer, .071, .052, .005);
  const headPoints = headstock.geometry.getAttribute('position');
  const headUV = headstock.geometry.getAttribute('uv');
  for (let i = 0; i < headUV.count; i++) headUV.setXY(i, (headPoints.getX(i) + .091) / .18, (headPoints.getY(i) - .71) / .38);
  block(neck, cream, [.090, .012, .011], [0, .718, .146], .002);
  const inlay = new THREE.MeshStandardMaterial({ color: 0xad2828, roughness: .41 });
  for (let i = 1; i <= 22; i++) {
    const y = fretY(i);
    const width = THREE.MathUtils.mapLinear(y, -.192, .72, .123, .083);
    const crown = mesh(neck, new THREE.CapsuleGeometry(.0036, width - .0072, 4, 8), fret, 0, y, .144);
    crown.rotation.z = Math.PI / 2;
    if (i === 12) {
      const markerY = (y + fretY(i - 1)) / 2;
      for (const x of [-.017, .017]) {
        const marker = mesh(neck, new THREE.RingGeometry(.012, .017, 4), inlay, x, markerY - x * .65, .1432);
        marker.scale.y = .66;
        marker.rotation.z = .39;
      }
    }
  }
  for (const [x, y] of posts) {
    cylinder(neck, dark, .009, .004, x, y, .1304);
    cylinder(neck, metal, .0046, .016, x, y, .140);
    block(neck, dark, [.032, .010, .010], [x + .021, y, .102], .004);
    const key = block(neck, dark, [.017, .025, .015], [x + .041, y, .102], .007);
    key.rotation.z = .24;
  }
  return neck;
}

function stringAnchors(root, bridge, neck) {
  const radii = [.00088, .00076, .00064, .00049, .00038, .00031];
  return radii.map((radius, i) => {
    const x = (i - 2.5) * .022;
    const nutX = (i - 2.5) * .0124;
    const saddleY = .010 + i * .0019;
    const [postX, postY] = posts[i];
    return {
      radius,
      points: [
        [root, new THREE.Vector3(x * .88, tailY(i), .123 + radius)],
        [bridge, new THREE.Vector3(x, -.030, .0427 + radius)],
        [bridge, new THREE.Vector3(x, saddleY + .011, .0412 + radius)],
        [neck, new THREE.Vector3(THREE.MathUtils.lerp(x, nutX, .26), -.191, .1515)],
        [neck, new THREE.Vector3(nutX, .7115, .152 + radius)],
        [neck, new THREE.Vector3(nutX, .7245, .152 + radius)],
        [neck, new THREE.Vector3(postX, postY, .1482 + radius)],
      ],
    };
  });
}

function motion(node, phase, offset, angles, lift) {
  return {
    node, phase, offset: new THREE.Vector3(...offset), lift,
    position: node.position.clone(), rotation: node.quaternion.clone(),
    broken: new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles)),
  };
}

export class ElectricGuitarController extends GuitarController {
  async load(onProgress) {
    const metal = new THREE.MeshStandardMaterial({ color: 0x45474d, metalness: .86, roughness: .32 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x15141a, roughness: .59 });
    const cream = new THREE.MeshStandardMaterial({ color: 0xcfc0a5, roughness: .45 });
    const walnut = new THREE.MeshStandardMaterial({ color: 0x482024, roughness: .54 });
    const fret = new THREE.MeshStandardMaterial({ color: 0xbfc3cf, metalness: .84, roughness: .49 });
    const lacquer = woodFinish();
    const root = group(this.rig, 'Electric guitar');
    const body = plate(root, guitarBody(), lacquer, -.049, .150, .019, .021);
    body.name = 'Solid body';
    toCreasedNormals(body.geometry, Math.PI / 3);
    const position = body.geometry.getAttribute('position');
    const uv = body.geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getX(i) + .49) / .90, (position.getY(i) + 1.17) / 1.23);

    const pickupCovers = [-.238, -.432].map((y) => pickup(root, metal, dark, y));
    const selector = cylinder(root, dark, .013, .004, .218, -.155, .122);
    selector.name = 'Pickup selector';
    const lever = cylinder(root, metal, .003, .017, .218, -.155, .132);
    lever.rotateZ(.21);
    cylinder(root, dark, .005, .008, .220, -.155, .143, .0042);
    for (const [x, y] of [[.149, -.555], [.187, -.664]]) {
      cylinder(root, metal, .028, .002, x, y, .121);
      cylinder(root, dark, .024, .029, x, y, .137, .027);
      cylinder(root, metal, .017, .002, x, y, .152);
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        cylinder(root, dark, .0025, .023, x + Math.cos(angle) * .024, y + Math.sin(angle) * .024, .136);
      }
    }
    const socket = group(root, 'Guitar output', .233, -.758, .127);
    socket.rotation.y = .32;
    cylinder(socket, dark, .014, .008, 0, 0, -.002);
    cylinder(socket, metal, .0085, .003, 0, 0, .003);
    cylinder(socket, dark, .0041, .003, 0, 0, .005);
    const bridge = bridgeAssembly(root, metal, dark);
    this.bridgeFasteners = bridgeFasteners(root, dark);
    const neck = neckAssembly(root, { dark, metal, cream, walnut, fret, lacquer });
    this.fretMaterial = fret;
    this.parts = [
      motion(bridge, 'bridge', [-.026, -.045, .165], [.20, -.20, -.19], .028),
      ...pickupCovers.map((cover, i) => motion(cover, 'pickups', [.207 + i * .028, -.021 * i, .037], [.07, -.10, .20 + i * .11], 0)),
    ];
    this.strings = new GuitarStrings(root, neck, stringAnchors(root, bridge, neck), 0xc2c3ca);
    this.amplifier = new AmplifierRig(socket);
    this.stage = this.amplifier.stage;
    this.rig.position.x = -.62;
    onProgress(98);
  }

  update(time, dt, pose) {
    super.update(time, dt, pose);
    tightenBridge(this.bridgeFasteners, pose.bridgeTighten ?? 0);
    this.amplifier.update();
  }
}

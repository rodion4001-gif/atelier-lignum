import { Euler, FrontSide, Group, MathUtils, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import dracoWasm from 'three/addons/libs/draco/gltf/draco_decoder.wasm?url';
import dracoWrapper from 'three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url';
import modelUrl from '../../assets/models/guitar.glb?url';
import { finishGuitar } from './GuitarMaterials.js';
import { GuitarStrings, acousticStringAnchors } from './GuitarStrings.js';
import { WoodGlue } from './WoodGlue.js';

const damage = [
  { name: 'Neck_Assembly', phase: 'neck', offset: [-.118, .101, .089], rotation: [.09, -.11, .32], lift: .022 },
  { name: 'Bridge_Assembly', phase: 'bridge', offset: [-.058, -.157, .174], rotation: [.31, -.35, -.24], lift: .034 },
];

const saddleLift = .005;
const nutLift = .026;

function sealSoundboard(body, patch, splinters) {
  const surface = body.children.find((node) => node.name.startsWith('Body_Main_surface'));
  const soundboard = surface.children.find((mesh) => mesh.material.name.startsWith('Spruce soundboard'));
  const patchSurface = patch.children.find((node) => node.name.endsWith('surface'));
  patch.updateMatrix();
  const fill = patchSurface.geometry.clone().applyMatrix4(patch.matrix);
  const joined = mergeGeometries([soundboard.geometry, fill]);
  soundboard.geometry.dispose();
  soundboard.geometry = mergeVertices(joined, .00001);
  joined.dispose();
  fill.dispose();
  patch.removeFromParent();
  splinters.removeFromParent();
  for (const node of [...body.children]) {
    if (node.name.includes('torn_wood') || node.name.startsWith('Spruce_fan_brace_')) node.removeFromParent();
  }
}

function shapeDepth(mesh, lift) {
  const geometry = mesh.geometry;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const base = min.z;
  const scale = 1 + lift / (max.z - base);
  geometry.translate(0, 0, -base).scale(1, 1, scale).translate(0, 0, base);
}

export class GuitarController {
  constructor(reducedMotion) {
    this.rig = new Group();
    this.parts = [];
    this.pointer = { x: 0, y: 0 };
    this.tilt = { x: 0, y: 0 };
    if (!reducedMotion && matchMedia('(pointer:fine)').matches) {
      addEventListener('pointermove', ({ clientX, clientY }) => {
        this.pointer.x = clientX / innerWidth - .5;
        this.pointer.y = clientY / innerHeight - .5;
      }, { passive: true });
      document.addEventListener('pointerleave', () => { this.pointer.x = 0; this.pointer.y = 0; });
    }
  }

  async load(onProgress) {
    const draco = new DRACOLoader().setDecoderPath({ wasm: dracoWasm, js: dracoWrapper });
    try {
      const loader = new GLTFLoader().setDRACOLoader(draco);
      const { scene } = await loader.loadAsync(modelUrl, ({ loaded, total }) => {
        if (total) onProgress(Math.min(98, loaded / total * 100));
      });
      const getNode = (name) => {
        const node = scene.getObjectByName(name);
        if (!node) throw new Error('В GLB отсутствует ' + name);
        return node;
      };
      const root = getNode('Guitar_Root');
      const neck = getNode('Neck_Assembly');
      const bridge = getNode('Bridge_Assembly');
      const tuners = getNode('Tuning_Pegs');
      neck.attach(tuners);
      sealSoundboard(getNode('Body_Main'), getNode('Body_Crack_Patch'), getNode('Fracture_Splinters'));

      shapeDepth(getNode('Saddle'), saddleLift);
      shapeDepth(getNode('Nut'), nutLift);
      const board = getNode('Ebony_fingerboard').geometry;
      const boardLength = .7144 + .17525;
      board.translate(0, .17525, 0).scale(1, boardLength / (.72543 + .17525), 1).translate(0, -.17525, 0);
      const frets = getNode('Frets');
      frets.geometry.translate(0, 0, .0197);
      getNode('Inlays').geometry.translate(0, 0, .01824);

      root.traverse((node) => {
        if (node.isMesh) node.castShadow = node.receiveShadow = true;
      });
      getNode('Strings_Assembly').visible = false;
      finishGuitar(root);
      frets.material = frets.material.clone();
      this.fretMaterial = frets.material;
      // The headstock veneer contains two coincident faces with opposite winding.
      const veneer = getNode('Neck_and_headstock').children.find((mesh) => mesh.material.name.startsWith('Rosewood'));
      veneer.material = veneer.material.clone();
      veneer.material.side = FrontSide;
      veneer.material.roughness = .55;
      veneer.material.clearcoat = .23;
      this.parts = damage.map(({ name, phase, offset, rotation, lift }) => {
        const node = getNode(name);
        return {
          node, phase, lift, offset: new Vector3(...offset), position: node.position.clone(), rotation: node.quaternion.clone(),
          broken: node.quaternion.clone().multiply(new Quaternion().setFromEuler(new Euler(...rotation))),
        };
      });
      this.strings = new GuitarStrings(root, neck, acousticStringAnchors(bridge, neck, tuners, saddleLift, nutLift));
      this.glue = new WoodGlue(root, neck, bridge);
      this.rig.add(root);
    } finally {
      draco.dispose();
    }
  }

  update(time, dt, pose) {
    this.tilt.x = MathUtils.damp(this.tilt.x, this.pointer.x, 4.5, dt);
    this.tilt.y = MathUtils.damp(this.tilt.y, this.pointer.y, 4.5, dt);
    this.rig.position.y = Math.sin(time * 1.18) * .011;
    this.rig.rotation.set(-this.tilt.y * .11, pose.turn + this.tilt.x * .16, pose.roll);
    for (const part of this.parts) {
      const damage = 1 - pose[part.phase];
      part.node.position.copy(part.position).addScaledVector(part.offset, damage);
      if (part.phase === 'bridge') {
        // Lift off the soundboard before the bridge drops and tilts.
        part.node.position.y = part.position.y + part.offset.y * MathUtils.smoothstep(damage, .14, 1);
      }
      part.node.position.z += part.lift * Math.sin(Math.PI * damage);
      let turn = damage;
      if (part.phase === 'pickups') {
        part.node.position.z = part.position.z + .006 * MathUtils.smoothstep(damage, 0, .14)
          + part.offset.z * MathUtils.smoothstep(damage, .72, 1);
        turn = MathUtils.smoothstep(damage, .72, 1);
      }
      part.node.quaternion.slerpQuaternions(part.rotation, part.broken, turn);
    }

    this.fretMaterial.roughness = MathUtils.lerp(.49, .20, pose.fretPolish);
    const tension = pose.strings * (.86 + pose.tuning * .14);
    this.strings.update(1 - tension, time);
    this.glue?.update(pose);
  }
}

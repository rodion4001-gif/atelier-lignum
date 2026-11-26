import { BufferAttribute, BufferGeometry, DynamicDrawUsage, MathUtils, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';

const sides = 8;
const segments = [4, 2, 40, 32, 2, 12];
const rings = 1 + segments.reduce((sum, count) => sum + count, 0);

// Measured in the local spaces of the bridge and tuning machines.
const pins = [
  [-.0549, .02402], [-.03315, .02792], [-.0116, .03056],
  [.0095, .03068], [.03305, .02756], [.05458, .02394],
];
const postRows = [[-.0666, .0479], [.009, .03424], [.0794, .02055]];
const boardEndY = -.1753;

export function acousticStringAnchors(bridge, neck, tuners, saddleLift, nutLift) {
  return pins.map(([pinX, pinZ], index) => {
    const radius = [.0009, .00076, .00063, .00047, .00036, .00030][index];
    const nutX = (index - 2.5) * .0132;
    const saddleY = MathUtils.lerp(.01018, .01263, (pinX + .07457) / .15125);
    const saddleZ = .03405 + saddleLift + radius;
    const [postY, postZ] = postRows[Math.min(index, 5 - index)];
    return {
      points: [
        [bridge, new Vector3(pinX, -.00763, pinZ + radius)],
        [bridge, new Vector3(pinX, saddleY - .00035, saddleZ)],
        [bridge, new Vector3(pinX, saddleY + .00826, saddleZ)],
        [neck, new Vector3(MathUtils.lerp(pinX, nutX, .34), boardEndY, .1397)],
        [neck, new Vector3(nutX, .71824, .11463 + nutLift + radius)],
        [neck, new Vector3(nutX, .73086, .11453 + nutLift + radius)],
        [tuners, new Vector3(index < 3 ? -.0366 : .03255, postY, postZ + radius)],
      ],
      radius,
    };
  });
}

export class GuitarStrings {
  constructor(root, neck, anchors, bassColor = 0xb18c60) {
    this.root = root;
    this.neck = neck;
    this.strings = anchors.map((anchor) => ({
      ...anchor,
      centers: Array.from({ length: rings }, () => new Vector3()),
      posed: Array.from({ length: segments.length + 1 }, () => new Vector3()),
    }));
    const geometry = new BufferGeometry();
    const vertices = anchors.length * rings * sides;
    this.positions = new BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(DynamicDrawUsage);
    this.normals = new BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(DynamicDrawUsage);
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('normal', this.normals);
    const indices = [];
    for (let string = 0; string < anchors.length; string++) {
      for (let ring = 0; ring < rings - 1; ring++) {
        for (let side = 0; side < sides; side++) {
          const start = (string * rings + ring) * sides;
          const a = start + side;
          const b = start + (side + 1) % sides;
          indices.push(a, b, a + sides, b, b + sides, a + sides);
        }
      }
    }
    geometry.setIndex(indices);
    geometry.addGroup(0, indices.length / 2, 0);
    geometry.addGroup(indices.length / 2, indices.length / 2, 1);
    this.radial = Array.from({ length: sides }, (_, i) => [Math.cos(i * Math.PI * 2 / sides), Math.sin(i * Math.PI * 2 / sides)]);
    this.inverseRoot = new Matrix4();
    this.inverseNeck = new Matrix4();
    this.bridgeInNeck = new Vector3();
    this.forward = new Vector3(0, 0, 1);
    this.tangent = new Vector3();
    this.u = new Vector3();
    this.v = new Vector3();
    const mesh = new Mesh(geometry, [
      new MeshStandardMaterial({ color: bassColor, metalness: .60, roughness: .33 }),
      new MeshStandardMaterial({ color: 0xd0cdca, metalness: .64, roughness: .31 }),
    ]);
    mesh.name = 'Animated strings';
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    root.add(mesh);
  }

  update(slack, time) {
    this.root.updateWorldMatrix(true, true);
    this.inverseRoot.copy(this.root.matrixWorld).invert();
    this.inverseNeck.copy(this.neck.matrixWorld).invert();
    for (const [index, string] of this.strings.entries()) {
      const { centers, points, posed, radius } = string;
      for (let i = 0; i < points.length; i++) {
        const [node, anchor] = points[i];
        posed[i].copy(anchor).applyMatrix4(node.matrixWorld).applyMatrix4(this.inverseRoot);
      }
      // Keep the loose cable on the playing side of the detached fretboard.
      const heel = points[3][1];
      const nut = points[4][1];
      const bridge = this.bridgeInNeck.copy(points[2][1]).applyMatrix4(points[2][0].matrixWorld).applyMatrix4(this.inverseNeck);
      const t = MathUtils.clamp((heel.y - bridge.y) / (nut.y - bridge.y), 0, 1);
      posed[3].lerpVectors(bridge, nut, t);
      posed[3].x = MathUtils.lerp(posed[3].x, heel.x, slack * .68);
      posed[3].z = Math.max(heel.z + radius, posed[3].z) + slack * (.016 + index * .003);
      posed[3].applyMatrix4(this.neck.matrixWorld).applyMatrix4(this.inverseRoot);

      centers[0].copy(posed[0]);
      let ring = 1;
      for (const [span, count] of segments.entries()) {
        for (let step = 1; step <= count; step++) {
          const t = step / count;
          const center = centers[ring++].lerpVectors(posed[span], posed[span + 1], t);
          if (span === 2 || span === 3) {
            const bow = Math.sin(Math.PI * t) ** 2;
            const sway = Math.sin(time * 2.2 + index * .48);
            center.x += slack * bow * (.012 * (index - 3) + sway * .002);
            center.z += slack * bow * ((span === 2 ? .064 : .032) + index * .003 + sway * .003);
          }
        }
      }
      for (let ring = 0; ring < rings; ring++) {
        this.tangent.subVectors(centers[Math.min(ring + 1, rings - 1)], centers[Math.max(ring - 1, 0)]).normalize();
        this.u.crossVectors(this.tangent, this.forward).normalize();
        this.v.crossVectors(this.tangent, this.u);
        for (const [side, [c, s]] of this.radial.entries()) {
          const offset = (index * rings + ring) * sides + side;
          const x = this.u.x * c + this.v.x * s;
          const y = this.u.y * c + this.v.y * s;
          const z = this.u.z * c + this.v.z * s;
          this.normals.setXYZ(offset, x, y, z);
          this.positions.setXYZ(offset, centers[ring].x + x * radius, centers[ring].y + y * radius, centers[ring].z + z * radius);
        }
      }
    }
    this.positions.needsUpdate = this.normals.needsUpdate = true;
  }
}

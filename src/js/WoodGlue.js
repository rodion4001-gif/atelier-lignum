import {
  CatmullRomCurve3, CylinderGeometry, Group, MathUtils, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3,
} from 'three';

const divisions = 88;
const sides = 8;

function bead(parent, material, points, radius) {
  const curve = new CatmullRomCurve3(points.map((point) => new Vector3(...point)));
  const geometry = new TubeGeometry(curve, divisions, radius, sides, false);
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return { curve, mesh };
}

function applicator(parent) {
  const tool = new Group();
  tool.rotation.set(-.27, -.58, .08);
  parent.add(tool);
  const plastic = new MeshStandardMaterial({ color: 0xe0bd79, roughness: .42 });
  const cap = new MeshStandardMaterial({ color: 0xb77529, roughness: .52 });
  const barrel = (top, bottom, length, z, material) => {
    const mesh = new Mesh(new CylinderGeometry(top, bottom, length, 20), material);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.z = z;
    tool.add(mesh);
  };
  barrel(.009, .0021, .024, .012, cap);
  barrel(.012, .009, .008, .028, cap);
  barrel(.014, .012, .054, .058, plastic);
  return tool;
}

export class WoodGlue {
  constructor(root, neck, bridge) {
    const material = new MeshPhysicalMaterial({
      color: 0xe3bc79, roughness: .30, clearcoat: .84, clearcoatRoughness: .21,
    });
    this.effects = [
      {
        phase: 'bridge',
        path: [[-.133, .019], [-.078, .020], [-.014, .018], [.072, .020], [.133, .017], [.140, -.007],
          [.108, -.011], [.074, -.016], [.046, -.025], [.003, -.027], [-.048, -.024], [-.085, -.016], [-.129, -.011]],
        clips: [[[-.111, .0318], [-.093, .0320], [-.070, .0320]], [[-.040, -.0418], [-.020, -.0421], [.014, -.0420], [.043, -.0402]]],
        at: [0, bridge.position.y, .1107],
        width: .0045,
      },
      {
        phase: 'neck',
        path: [[-.034, -.082], [.025, -.088], [.033, -.105], [-.026, -.111], [-.032, -.132],
          [.028, -.137], [.029, -.151], [-.026, -.158], [-.032, -.172], [.028, -.183]],
        clips: [[[-.056, -.148], [-.056, -.173], [-.052, -.197], [-.033, -.198]]],
        at: [0, 0, .1107],
        width: .0035,
      },
    ].map(({ phase, path, clips, at, width }) => {
      const surface = new Group();
      surface.position.set(...at);
      root.add(surface);
      const onFace = (points) => points.map(([x, y]) => [x, y, .001]);
      const line = bead(surface, material, onFace(path), width);
      const spill = clips.map((points) => bead(surface, material, onFace(points), width * .52).mesh);
      const drop = new Mesh(new SphereGeometry(width, 12, 8), material);
      surface.add(drop);
      return { surface, phase, line, spill, drop, tool: applicator(surface) };
    });

    // The heel has its own contact face in addition to the fingerboard extension.
    this.heel = bead(neck, material, [
      [-.016, -.025, -.092], [-.019, -.024, -.082], [.016, -.025, -.075], [.016, -.025, -.064],
      [-.016, -.024, -.057], [-.014, -.023, -.046], [.015, -.022, -.039],
    ], .0028).mesh;
  }

  update(pose) {
    for (const { surface, phase, line, spill, drop, tool } of this.effects) {
      const progress = pose[phase === 'bridge' ? 'bridgeGlue' : 'neckGlue'] ?? 0;
      const seat = pose[phase];
      const draw = MathUtils.clamp(progress, 0, 1);
      const clean = MathUtils.smoothstep(progress, 1.06, 1.98);
      surface.visible = progress > .002 && clean < .999;
      const compression = MathUtils.smoothstep(seat, .68, 1);
      line.mesh.visible = surface.visible && compression < .996;
      line.mesh.scale.z = 1 - compression * .89;
      line.mesh.geometry.setDrawRange(0, Math.ceil(draw * divisions) * sides * 6);
      tool.visible = draw > .025 && draw < .99 && seat < .055;
      drop.visible = tool.visible;
      if (tool.visible) {
        line.curve.getPointAt(draw, drop.position);
        tool.position.copy(drop.position);
        tool.position.z += .005;
      }
      for (const seam of spill) {
        seam.visible = surface.visible && compression > .10;
        seam.scale.z = compression * (1 - clean);
        seam.geometry.setDrawRange(0, Math.ceil((1 - clean) * divisions) * sides * 6);
      }
    }
    const heelProgress = pose.neckGlue ?? 0;
    this.heel.visible = heelProgress > .18 && heelProgress < 1.2 && pose.neck < .76;
    this.heel.geometry.setDrawRange(0, Math.ceil(MathUtils.smoothstep(heelProgress, .18, 1) * divisions) * sides * 6);
  }
}

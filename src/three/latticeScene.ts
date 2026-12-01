import * as THREE from 'three';
import {
  AXIS_COLORS,
  CenteringType,
  LatticeParams,
  SITE_COLORS,
} from '../crystallography/lattices';
import {
  computeLatticeBasis,
  fracToWorld,
  generatePrimaryCenteringGuides,
  generateSupercellEdges,
  generateSupercellSites,
  LatticeBasis,
} from '../crystallography/geometry';

const UP = new THREE.Vector3(0, 1, 0);
const MAX_CORNERS = 64; // 4^3 for 3x3x3
const MAX_BODY = 27;    // 3^3
const MAX_FACE = 108;   // 3 * 3 * 3 * 4
const MAX_END = 36;     // 3 * 3 * 4
const MAX_EDGES = 144;  // 3 * 3 * 4 * 4

function createMathLabelSprite(
  text: string,
  color: string,
  scale = 0.24,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const size = 256;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    // Subtle soft paper halo so label stays crisp over dark wireframes
    ctx.font = 'italic 600 132px "STIX Two Text", "Times New Roman", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 22;
    ctx.strokeStyle = 'rgba(251, 251, 249, 0.92)';
    ctx.strokeText(text, size / 2, size / 2 + 4);
    ctx.fillStyle = color;
    ctx.fillText(text, size / 2, size / 2 + 4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale, 1);
  sprite.renderOrder = 20;
  return sprite;
}

interface AxisVisual {
  shaft: THREE.Mesh;
  cone: THREE.Mesh;
  label: THREE.Sprite;
}

interface AngleArcVisual {
  line: THREE.Line;
  sector: THREE.Mesh;
  label: THREE.Sprite;
}

export interface LatticeRenderOptions {
  /** Compact thumbnail mode hides angle arcs and axis labels for clean gallery previews */
  compact?: boolean;
}

/**
 * Self-contained Three.js scene controller for rendering any of the 14 Bravais
 * lattices with smooth continuous geometry morphing, supercell tiling, and
 * academic textbook styling.
 */
export class LatticeSceneModel {
  public readonly root = new THREE.Group();

  private readonly compact: boolean;
  private readonly sphereGeo: THREE.SphereGeometry;
  private readonly cylinderGeo: THREE.CylinderGeometry;
  private readonly coneGeo: THREE.ConeGeometry;

  private readonly cornerInst: THREE.InstancedMesh;
  private readonly bodyInst: THREE.InstancedMesh;
  private readonly faceInst: THREE.InstancedMesh;
  private readonly endInst: THREE.InstancedMesh;

  private readonly primaryEdgeInst: THREE.InstancedMesh;
  private readonly outerEdgeInst: THREE.InstancedMesh;

  private readonly cellFacesMesh: THREE.Mesh;
  private readonly cellFacesPosAttr: THREE.BufferAttribute;

  private readonly guideBodyLines: THREE.LineSegments;
  private readonly guideFaceLines: THREE.LineSegments;
  private readonly guideEndLines: THREE.LineSegments;

  private readonly axisA: AxisVisual;
  private readonly axisB: AxisVisual;
  private readonly axisC: AxisVisual;

  private readonly arcAlpha: AngleArcVisual;
  private readonly arcBeta: AngleArcVisual;
  private readonly arcGamma: AngleArcVisual;

  // Reusable scratch objects (zero per-frame GC churn)
  private readonly dummyMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpPos2 = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly tmpMid = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpScale = new THREE.Vector3();

  // Cached structural topology for current supercellSize
  private cachedN = 0;
  private cornerSites: ReturnType<typeof generateSupercellSites> = [];
  private bodySites: ReturnType<typeof generateSupercellSites> = [];
  private faceSites: ReturnType<typeof generateSupercellSites> = [];
  private endSites: ReturnType<typeof generateSupercellSites> = [];
  private edges: ReturnType<typeof generateSupercellEdges> = [];

  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(options: LatticeRenderOptions = {}) {
    this.compact = Boolean(options.compact);

    this.sphereGeo = new THREE.SphereGeometry(1, this.compact ? 22 : 32, this.compact ? 16 : 24);
    this.cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, this.compact ? 8 : 12, 1);
    this.coneGeo = new THREE.ConeGeometry(1, 1, this.compact ? 10 : 16);
    this.disposables.push(this.sphereGeo, this.cylinderGeo, this.coneGeo);

    const makeSiteMesh = (hex: string, maxCount: number) => {
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(hex),
        roughness: 0.3,
        metalness: 0.06,
      });
      this.disposables.push(mat);
      const inst = new THREE.InstancedMesh(this.sphereGeo, mat, maxCount);
      inst.count = 0;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.renderOrder = 5;
      this.root.add(inst);
      return inst;
    };

    // Corners use per-instance tinting so outer supercell corners appear softer
    const cornerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.08,
    });
    this.disposables.push(cornerMat);
    this.cornerInst = new THREE.InstancedMesh(this.sphereGeo, cornerMat, MAX_CORNERS);
    this.cornerInst.count = 0;
    this.cornerInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.cornerInst.renderOrder = 5;
    this.root.add(this.cornerInst);

    this.bodyInst = makeSiteMesh(SITE_COLORS.body, MAX_BODY);
    this.faceInst = makeSiteMesh(SITE_COLORS.face, MAX_FACE);
    this.endInst = makeSiteMesh(SITE_COLORS.end, MAX_END);

    // Primary unit cell edges (crisp charcoal ink cylinders)
    const primaryEdgeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#232832'),
      roughness: 0.55,
      metalness: 0.04,
    });
    this.disposables.push(primaryEdgeMat);
    this.primaryEdgeInst = new THREE.InstancedMesh(this.cylinderGeo, primaryEdgeMat, 12);
    this.primaryEdgeInst.count = 12;
    this.primaryEdgeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.root.add(this.primaryEdgeInst);

    // Neighboring supercell edges (light hairline cylinders)
    const outerEdgeMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#8C94A3'),
      roughness: 0.7,
      metalness: 0.0,
      transparent: true,
      opacity: 0.42,
    });
    this.disposables.push(outerEdgeMat);
    this.outerEdgeInst = new THREE.InstancedMesh(this.cylinderGeo, outerEdgeMat, MAX_EDGES);
    this.outerEdgeInst.count = 0;
    this.outerEdgeInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.root.add(this.outerEdgeInst);

    // Subtle translucent faces on primary unit cell for immediate 3D volume depth
    const faceGeo = new THREE.BufferGeometry();
    const facePositions = new Float32Array(12 * 3 * 3); // 6 faces * 2 tris * 3 verts * 3 coords
    this.cellFacesPosAttr = new THREE.BufferAttribute(facePositions, 3);
    this.cellFacesPosAttr.setUsage(THREE.DynamicDrawUsage);
    faceGeo.setAttribute('position', this.cellFacesPosAttr);
    const faceMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#64748B'),
      transparent: true,
      opacity: this.compact ? 0.055 : 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.disposables.push(faceGeo, faceMat);
    this.cellFacesMesh = new THREE.Mesh(faceGeo, faceMat);
    this.cellFacesMesh.renderOrder = 1;
    this.root.add(this.cellFacesMesh);

    // Delicate centering guide lines inside the primary unit cell
    const makeGuides = (centering: CenteringType, colorHex: string) => {
      const segs = generatePrimaryCenteringGuides(centering);
      const geo = new THREE.BufferGeometry();
      const arr = new Float32Array(segs.length * 2 * 3);
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const mat = new THREE.LineBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      this.disposables.push(geo, mat);
      const ls = new THREE.LineSegments(geo, mat);
      ls.visible = false;
      ls.renderOrder = 2;
      this.root.add(ls);
      return ls;
    };

    this.guideBodyLines = makeGuides('body', SITE_COLORS.body);
    this.guideFaceLines = makeGuides('face', SITE_COLORS.face);
    this.guideEndLines = makeGuides('end', SITE_COLORS.end);

    // Crystallographic basis vectors a, b, c
    const makeAxis = (labelText: string, colorHex: string): AxisVisual => {
      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        roughness: 0.35,
        metalness: 0.05,
      });
      this.disposables.push(mat);
      const shaft = new THREE.Mesh(this.cylinderGeo, mat);
      const cone = new THREE.Mesh(this.coneGeo, mat);
      shaft.renderOrder = 6;
      cone.renderOrder = 6;
      const label = createMathLabelSprite(labelText, colorHex, 0.24);
      this.root.add(shaft, cone);
      if (!this.compact) {
        this.root.add(label);
      }
      this.disposables.push(label.material, label.material.map!);
      return { shaft, cone, label };
    };

    this.axisA = makeAxis('a', AXIS_COLORS.a);
    this.axisB = makeAxis('b', AXIS_COLORS.b);
    this.axisC = makeAxis('c', AXIS_COLORS.c);

    // Angle arcs alpha (b^c), beta (a^c), gamma (a^b)
    const makeArc = (labelText: string, colorHex: string): AngleArcVisual => {
      const segments = 28;
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array((segments + 1) * 3), 3),
      );
      const lineMat = new THREE.LineBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.78,
      });
      const line = new THREE.Line(lineGeo, lineMat);

      const sectorGeo = new THREE.BufferGeometry();
      sectorGeo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array(segments * 3 * 3), 3),
      );
      const sectorMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const sector = new THREE.Mesh(sectorGeo, sectorMat);
      sector.renderOrder = 2;

      const label = createMathLabelSprite(labelText, colorHex, 0.19);
      this.disposables.push(lineGeo, lineMat, sectorGeo, sectorMat, label.material, label.material.map!);

      if (!this.compact) {
        this.root.add(line, sector, label);
      }
      return { line, sector, label };
    };

    // Match each angle to its opposing axis color (classic textbook convention)
    this.arcAlpha = makeArc('α', AXIS_COLORS.a);
    this.arcBeta = makeArc('β', AXIS_COLORS.b);
    this.arcGamma = makeArc('γ', AXIS_COLORS.c);

    this.rebuildTopology(1);
  }

  private rebuildTopology(N: number) {
    if (this.cachedN === N) return;
    this.cachedN = N;
    this.cornerSites = generateSupercellSites('simple', N);
    this.bodySites = generateSupercellSites('body', N).filter((s) => s.role === 'body');
    this.faceSites = generateSupercellSites('face', N).filter((s) => s.role === 'face');
    this.endSites = generateSupercellSites('end', N).filter((s) => s.role === 'end');
    this.edges = generateSupercellEdges(N);
  }

  public update(
    params: LatticeParams,
    supercellSize: number,
    weights: { body: number; face: number; end: number },
  ): LatticeBasis {
    this.rebuildTopology(supercellSize);
    const basis = computeLatticeBasis(params, supercellSize);

    const N = supercellSize;
    const baseCornerRadius = this.compact
      ? 0.095
      : N === 1
        ? 0.09
        : N === 2
          ? 0.078
          : 0.068;

    const primaryColor = new THREE.Color(SITE_COLORS.corner);
    const outerColor = new THREE.Color('#7B8494');

    // 1. Update corner spheres
    this.cornerInst.count = this.cornerSites.length;
    for (let i = 0; i < this.cornerSites.length; i++) {
      const site = this.cornerSites[i];
      fracToWorld(site.frac, basis, this.tmpPos);
      const r = site.inPrimaryCell ? baseCornerRadius : baseCornerRadius * 0.8;
      this.tmpScale.set(r, r, r);
      this.tmpQuat.identity();
      this.dummyMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.cornerInst.setMatrixAt(i, this.dummyMatrix);
      this.cornerInst.setColorAt(
        i,
        site.inPrimaryCell ? primaryColor : outerColor,
      );
    }
    this.cornerInst.instanceMatrix.needsUpdate = true;
    if (this.cornerInst.instanceColor) {
      this.cornerInst.instanceColor.needsUpdate = true;
    }

    // 2. Update centered sites with smooth morph weights
    const updateCentered = (
      inst: THREE.InstancedMesh,
      sites: ReturnType<typeof generateSupercellSites>,
      weight: number,
    ) => {
      if (weight <= 0.004) {
        inst.count = 0;
        inst.visible = false;
        return;
      }
      inst.visible = true;
      inst.count = sites.length;
      // Smooth elastic-free ease for scale-in
      const sFactor = Math.min(1, weight);
      for (let i = 0; i < sites.length; i++) {
        const site = sites[i];
        fracToWorld(site.frac, basis, this.tmpPos);
        const r =
          (site.inPrimaryCell ? baseCornerRadius * 1.07 : baseCornerRadius * 0.85) *
          sFactor;
        this.tmpScale.set(r, r, r);
        this.tmpQuat.identity();
        this.dummyMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        inst.setMatrixAt(i, this.dummyMatrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    };

    updateCentered(this.bodyInst, this.bodySites, weights.body);
    updateCentered(this.faceInst, this.faceSites, weights.face);
    updateCentered(this.endInst, this.endSites, weights.end);

    // 3. Update unit cell & supercell edges
    let pIdx = 0;
    let oIdx = 0;
    const primaryEdgeRadius = this.compact ? 0.017 : N === 1 ? 0.014 : 0.0125;
    const outerEdgeRadius = N === 2 ? 0.0072 : 0.0062;

    for (let i = 0; i < this.edges.length; i++) {
      const e = this.edges[i];
      fracToWorld(e.startFrac, basis, this.tmpPos);
      fracToWorld(e.endFrac, basis, this.tmpPos2);
      this.tmpDir.subVectors(this.tmpPos2, this.tmpPos);
      const len = this.tmpDir.length();
      if (len < 1e-5) continue;

      this.tmpMid.addVectors(this.tmpPos, this.tmpPos2).multiplyScalar(0.5);
      this.tmpDir.divideScalar(len);
      this.tmpQuat.setFromUnitVectors(UP, this.tmpDir);

      if (e.isPrimary) {
        this.tmpScale.set(primaryEdgeRadius, len, primaryEdgeRadius);
        this.dummyMatrix.compose(this.tmpMid, this.tmpQuat, this.tmpScale);
        this.primaryEdgeInst.setMatrixAt(pIdx++, this.dummyMatrix);
      } else {
        this.tmpScale.set(outerEdgeRadius, len, outerEdgeRadius);
        this.dummyMatrix.compose(this.tmpMid, this.tmpQuat, this.tmpScale);
        this.outerEdgeInst.setMatrixAt(oIdx++, this.dummyMatrix);
      }
    }
    this.primaryEdgeInst.count = pIdx;
    this.primaryEdgeInst.instanceMatrix.needsUpdate = true;
    this.outerEdgeInst.count = oIdx;
    this.outerEdgeInst.visible = oIdx > 0;
    this.outerEdgeInst.instanceMatrix.needsUpdate = true;

    // 4. Update translucent primary cell faces (6 quads = 12 triangles)
    const v000 = fracToWorld([0, 0, 0], basis, new THREE.Vector3());
    const v100 = fracToWorld([1, 0, 0], basis, new THREE.Vector3());
    const v010 = fracToWorld([0, 1, 0], basis, new THREE.Vector3());
    const v110 = fracToWorld([1, 1, 0], basis, new THREE.Vector3());
    const v001 = fracToWorld([0, 0, 1], basis, new THREE.Vector3());
    const v101 = fracToWorld([1, 0, 1], basis, new THREE.Vector3());
    const v011 = fracToWorld([0, 1, 1], basis, new THREE.Vector3());
    const v111 = fracToWorld([1, 1, 1], basis, new THREE.Vector3());

    const quads: Array<[THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]> = [
      [v000, v100, v110, v010], // bottom (k=0)
      [v001, v101, v111, v011], // top (k=1)
      [v000, v100, v101, v001], // front-ac (j=0)
      [v010, v110, v111, v011], // back-ac (j=1)
      [v000, v010, v011, v001], // left-bc (i=0)
      [v100, v110, v111, v101], // right-bc (i=1)
    ];
    let ptr = 0;
    const arr = this.cellFacesPosAttr.array as Float32Array;
    for (const [p0, p1, p2, p3] of quads) {
      for (const p of [p0, p1, p2, p0, p2, p3]) {
        arr[ptr++] = p.x;
        arr[ptr++] = p.y;
        arr[ptr++] = p.z;
      }
    }
    this.cellFacesPosAttr.needsUpdate = true;

    // 5. Update centering guide lines inside primary cell
    this.updateGuideLines(this.guideBodyLines, 'body', basis, weights.body);
    this.updateGuideLines(this.guideFaceLines, 'face', basis, weights.face);
    this.updateGuideLines(this.guideEndLines, 'end', basis, weights.end);

    // 6. Update basis vectors a, b, c
    this.updateAxisVisual(this.axisA, v000, basis.aVec, N, basis.bVec, basis.cVec);
    this.updateAxisVisual(this.axisB, v000, basis.bVec, N, basis.aVec, basis.cVec);
    this.updateAxisVisual(this.axisC, v000, basis.cVec, N, basis.aVec, basis.bVec);

    // 7. Update angle arcs alpha (b^c), beta (a^c), gamma (a^b)
    if (!this.compact) {
      const minEdge = Math.min(params.a, params.b, params.c);
      this.updateAngleArc(this.arcAlpha, v000, basis.bVec, basis.cVec, minEdge * 0.30);
      this.updateAngleArc(this.arcBeta, v000, basis.aVec, basis.cVec, minEdge * 0.36);
      this.updateAngleArc(this.arcGamma, v000, basis.aVec, basis.bVec, minEdge * 0.24);
    }

    return basis;
  }

  private updateGuideLines(
    lines: THREE.LineSegments,
    centering: CenteringType,
    basis: LatticeBasis,
    weight: number,
  ) {
    if (weight <= 0.02) {
      lines.visible = false;
      return;
    }
    lines.visible = true;
    const mat = lines.material as THREE.LineBasicMaterial;
    mat.opacity = (centering === 'face' ? 0.16 : 0.28) * weight;

    const segs = generatePrimaryCenteringGuides(centering);
    const pos = lines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = pos.array as Float32Array;
    let ptr = 0;
    for (const [s, e] of segs) {
      fracToWorld(s, basis, this.tmpPos);
      fracToWorld(e, basis, this.tmpPos2);
      arr[ptr++] = this.tmpPos.x;
      arr[ptr++] = this.tmpPos.y;
      arr[ptr++] = this.tmpPos.z;
      arr[ptr++] = this.tmpPos2.x;
      arr[ptr++] = this.tmpPos2.y;
      arr[ptr++] = this.tmpPos2.z;
    }
    pos.needsUpdate = true;
  }

  private updateAxisVisual(
    axis: AxisVisual,
    origin: THREE.Vector3,
    vec: THREE.Vector3,
    N: number,
    other1: THREE.Vector3,
    other2: THREE.Vector3,
  ) {
    const len = vec.length();
    if (len < 1e-5) return;
    const dir = this.tmpDir.copy(vec).divideScalar(len);
    const quat = this.tmpQuat.setFromUnitVectors(UP, dir);

    const shaftRadius = this.compact ? 0.02 : 0.019;
    const coneRadius = this.compact ? 0.046 : 0.044;
    const coneLength = this.compact ? 0.13 : 0.125;

    // For N=1, extend sleek arrow just past the corner sphere for iconic textbook clarity.
    // For N>1, terminate arrow just before the neighboring corner sphere so nothing collides.
    const totalLen = this.compact
      ? len * 1.12
      : N === 1
        ? len + 0.28
        : Math.max(0.25, len - 0.105);

    const shaftLen = Math.max(0.05, totalLen - coneLength);
    axis.shaft.position.copy(origin).addScaledVector(dir, shaftLen * 0.5);
    axis.shaft.quaternion.copy(quat);
    axis.shaft.scale.set(shaftRadius, shaftLen, shaftRadius);

    axis.cone.position.copy(origin).addScaledVector(dir, shaftLen + coneLength * 0.5);
    axis.cone.quaternion.copy(quat);
    axis.cone.scale.set(coneRadius, coneLength, coneRadius);

    if (!this.compact) {
      if (N === 1) {
        axis.label.position.copy(origin).addScaledVector(dir, totalLen + 0.13);
      } else {
        // Offset label slightly outside the supercell from midpoint of primary axis
        const outward = new THREE.Vector3()
          .add(other1)
          .add(other2)
          .normalize()
          .multiplyScalar(-0.18);
        axis.label.position
          .copy(origin)
          .addScaledVector(dir, len * 0.56)
          .add(outward);
      }
    }
  }

  private updateAngleArc(
    arc: AngleArcVisual,
    origin: THREE.Vector3,
    vec1: THREE.Vector3,
    vec2: THREE.Vector3,
    radius: number,
  ) {
    const u = vec1.clone().normalize();
    const v = vec2.clone().normalize();
    const dot = Math.min(1, Math.max(-1, u.dot(v)));
    const angle = Math.acos(dot);

    // Build orthonormal tangent vector w in the plane of u and v
    const w = v.clone().addScaledVector(u, -dot);
    if (w.lengthSq() < 1e-8) return;
    w.normalize();

    const segments = 28;
    const lineAttr = arc.line.geometry.getAttribute('position') as THREE.BufferAttribute;
    const lineArr = lineAttr.array as Float32Array;

    const sectorAttr = arc.sector.geometry.getAttribute('position') as THREE.BufferAttribute;
    const sectorArr = sectorAttr.array as Float32Array;

    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segments; i++) {
      const t = (i / segments) * angle;
      const p = origin
        .clone()
        .addScaledVector(u, Math.cos(t) * radius)
        .addScaledVector(w, Math.sin(t) * radius);
      pts.push(p);
      lineArr[i * 3] = p.x;
      lineArr[i * 3 + 1] = p.y;
      lineArr[i * 3 + 2] = p.z;
    }
    lineAttr.needsUpdate = true;

    let sPtr = 0;
    for (let i = 0; i < segments; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      sectorArr[sPtr++] = origin.x;
      sectorArr[sPtr++] = origin.y;
      sectorArr[sPtr++] = origin.z;
      sectorArr[sPtr++] = p0.x;
      sectorArr[sPtr++] = p0.y;
      sectorArr[sPtr++] = p0.z;
      sectorArr[sPtr++] = p1.x;
      sectorArr[sPtr++] = p1.y;
      sectorArr[sPtr++] = p1.z;
    }
    sectorAttr.needsUpdate = true;

    // Position Greek label smoothly past midpoint of the arc
    const midAngle = angle * 0.5;
    const labelRadius = radius + 0.125;
    arc.label.position
      .copy(origin)
      .addScaledVector(u, Math.cos(midAngle) * labelRadius)
      .addScaledVector(w, Math.sin(midAngle) * labelRadius);
  }

  public dispose() {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}

/**
 * Helper to configure warm-neutral academic studio lights on any Three.js Scene.
 */
export function setupAcademicStudioLights(scene: THREE.Scene) {
  const hemi = new THREE.HemisphereLight('#ffffff', '#e7e2d8', 1.38);
  hemi.position.set(0, 10, 0);
  scene.add(hemi);

  const key = new THREE.DirectionalLight('#fffdf8', 1.3);
  key.position.set(5.5, 8.5, 6.0);
  scene.add(key);

  const fill = new THREE.DirectionalLight('#eef3ff', 0.58);
  fill.position.set(-6.0, 3.0, -5.5);
  scene.add(fill);

  const under = new THREE.DirectionalLight('#f8f5ef', 0.28);
  under.position.set(0, -6, 2);
  scene.add(under);
}

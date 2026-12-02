import * as THREE from 'three';
import {
  DISLOCATION_COLORS,
  DislocationControlsState,
  DislocationId,
} from './types';

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Draws a crisp textbook 3D label sprite using Canvas2D vector graphics.
 * Supports custom-drawn vector accents (over-arrow for b, hat caret for t)
 * so ZERO Unicode combining glyphs (\u20D7) are ever used — guaranteeing
 * crisp rendering on every OS and browser without missing-glyph boxes.
 */
function createVectorSprite(
  kind: 'b' | 'bp' | 't',
  color: string,
  scale = 0.28,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const cx = kind === 'bp' ? 114 : 128;
    const cy = 152;
    const letter = kind === 't' ? 't' : 'b';

    // Halo behind letter
    ctx.font = 'italic 600 124px "STIX Two Text", "Times New Roman", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 22;
    ctx.strokeStyle = 'rgba(251, 251, 249, 0.95)';
    ctx.strokeText(letter, cx, cy);
    ctx.fillStyle = color;
    ctx.fillText(letter, cx, cy);

    // Subscript p for partial Burgers vector b_p
    if (kind === 'bp') {
      ctx.font = 'italic 600 66px "STIX Two Text", "Times New Roman", Georgia, serif';
      ctx.lineWidth = 16;
      ctx.strokeText('p', cx + 52, cy + 36);
      ctx.fillText('p', cx + 52, cy + 36);
    }

    // Draw vector arrow or caret cleanly with paths
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (kind === 't') {
      // Crisp hat caret ^ above t
      const drawHat = (strokeW: number, strokeCol: string) => {
        ctx.beginPath();
        ctx.moveTo(cx - 24, 86);
        ctx.lineTo(cx + 3, 62);
        ctx.lineTo(cx + 30, 86);
        ctx.lineWidth = strokeW;
        ctx.strokeStyle = strokeCol;
        ctx.stroke();
      };
      drawHat(22, 'rgba(251, 251, 249, 0.95)');
      drawHat(9, color);
    } else {
      // Crisp right-pointing arrow → above b
      const yArr = 76;
      const x0 = cx - 32;
      const x1 = cx + 38;
      const drawArrowPath = (strokeW: number, strokeCol: string) => {
        ctx.beginPath();
        ctx.moveTo(x0, yArr);
        ctx.lineTo(x1, yArr);
        ctx.moveTo(x1 - 18, yArr - 14);
        ctx.lineTo(x1, yArr);
        ctx.lineTo(x1 - 18, yArr + 14);
        ctx.lineWidth = strokeW;
        ctx.strokeStyle = strokeCol;
        ctx.stroke();
      };
      drawArrowPath(22, 'rgba(251, 251, 249, 0.95)');
      drawArrowPath(9, color);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(scale, scale, 1);
  sprite.renderOrder = 30;
  return sprite;
}

/**
 * Draws a dynamically sized text label sprite (guaranteed never to clip horizontally).
 */
function createTextSprite(
  text: string,
  color: string,
  heightScale = 0.21,
  italic = false,
): THREE.Sprite {
  const fontSize = 62;
  const font = `${italic ? 'italic ' : ''}600 ${fontSize}px "STIX Two Text", "Times New Roman", Georgia, serif`;

  const measureCanvas = document.createElement('canvas');
  const mCtx = measureCanvas.getContext('2d');
  let textW = text.length * 38;
  if (mCtx) {
    mCtx.font = font;
    textW = mCtx.measureText(text).width;
  }

  const padX = 52;
  const w = Math.max(160, Math.ceil(textW + padX * 2));
  const h = 136;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(251, 251, 249, 0.95)';
    ctx.strokeText(text, w / 2, h / 2 + 2);
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, h / 2 + 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(heightScale * (w / h), heightScale, 1);
  sprite.renderOrder = 30;
  return sprite;
}

function disposeGroup(group: THREE.Group) {
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).geometry) {
      (obj as THREE.Mesh).geometry.dispose();
    }
    const mat = (obj as THREE.Mesh | THREE.Sprite | THREE.Line).material;
    if (mat) {
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        if ((m as THREE.SpriteMaterial).map) {
          (m as THREE.SpriteMaterial).map?.dispose();
        }
        m.dispose();
      }
    }
  });
  group.clear();
}

function addArrow(
  parent: THREE.Group,
  start: THREE.Vector3,
  end: THREE.Vector3,
  color: string,
  shaftRadius = 0.028,
  coneRadius = 0.072,
  coneLength = 0.19,
  renderOrder = 12,
) {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  if (len < 1e-4) return;
  dir.divideScalar(len);
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.32,
    metalness: 0.06,
  });

  const effCone = Math.min(coneLength, len * 0.45);
  const shaftLen = Math.max(0.01, len - effCone);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(shaftRadius, shaftRadius, shaftLen, 12),
    mat,
  );
  shaft.position.copy(start).addScaledVector(dir, shaftLen * 0.5);
  shaft.quaternion.copy(quat);
  shaft.renderOrder = renderOrder;

  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(coneRadius, effCone, 16),
    mat,
  );
  cone.position.copy(start).addScaledVector(dir, shaftLen + effCone * 0.5);
  cone.quaternion.copy(quat);
  cone.renderOrder = renderOrder;

  parent.add(shaft, cone);
}

function addBondCylinders(
  parent: THREE.Group,
  segments: Array<[THREE.Vector3, THREE.Vector3]>,
  color: string,
  radius = 0.016,
  opacity = 0.72,
) {
  if (segments.length === 0) return;
  const geo = new THREE.CylinderGeometry(radius, radius, 1, 8, 1);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.6,
    metalness: 0.04,
    transparent: opacity < 1,
    opacity,
  });
  const inst = new THREE.InstancedMesh(geo, mat, segments.length);
  const mat4 = new THREE.Matrix4();
  const dir = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  for (let i = 0; i < segments.length; i++) {
    const [a, b] = segments[i];
    dir.subVectors(b, a);
    const len = dir.length();
    if (len < 1e-5) {
      scale.set(0, 0, 0);
      mat4.compose(a, quat.identity(), scale);
      inst.setMatrixAt(i, mat4);
      continue;
    }
    mid.addVectors(a, b).multiplyScalar(0.5);
    dir.divideScalar(len);
    quat.setFromUnitVectors(UP, dir);
    scale.set(1, len, 1);
    mat4.compose(mid, quat, scale);
    inst.setMatrixAt(i, mat4);
  }
  inst.instanceMatrix.needsUpdate = true;
  parent.add(inst);
}

function addAtomSpheres(
  parent: THREE.Group,
  positions: THREE.Vector3[],
  color: string,
  radius = 0.115,
  opacity = 1,
) {
  if (positions.length === 0) return;
  const geo = new THREE.SphereGeometry(radius, 24, 18);
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness: 0.28,
    metalness: 0.07,
    transparent: opacity < 1,
    opacity,
  });
  const inst = new THREE.InstancedMesh(geo, mat, positions.length);
  const m = new THREE.Matrix4();
  for (let i = 0; i < positions.length; i++) {
    m.makeTranslation(positions[i].x, positions[i].y, positions[i].z);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.renderOrder = 5;
  parent.add(inst);
}

function addAnimatedCircuit(
  parent: THREE.Group,
  waypoints: THREE.Vector3[],
  progress: number,
  color: string,
) {
  if (waypoints.length < 2 || progress <= 0.001) return;

  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    const l = waypoints[i].distanceTo(waypoints[i + 1]);
    segLens.push(l);
    totalLen += l;
  }

  let remaining = progress * totalLen;
  for (let i = 0; i < segLens.length; i++) {
    if (remaining <= 1e-4) break;
    const segLen = segLens[i];
    const frac = Math.min(1, remaining / segLen);
    const p0 = waypoints[i];
    const p1 = new THREE.Vector3().lerpVectors(waypoints[i], waypoints[i + 1], frac);
    addArrow(parent, p0, p1, color, 0.025, 0.064, 0.16, 15);
    remaining -= segLen;
  }
}

/* ============================================================================
   1. EDGE DISLOCATION (t̂ ⊥ b⃗)
   ============================================================================ */
function buildEdgeDislocation(
  group: THREE.Group,
  controls: DislocationControlsState,
) {
  const s = 0.54;
  const nz = 4;
  const zCoords = [-1.5 * s, -0.5 * s, 0.5 * s, 1.5 * s];
  const yBot = [-2.5 * s, -1.5 * s, -0.5 * s];
  const yTop = [0.5 * s, 1.5 * s, 2.5 * s];

  const g = controls.edgeGlide;
  const coreShift = g * s;

  const botGrid: THREE.Vector3[][][] = [];
  for (let iz = 0; iz < nz; iz++) {
    const plane: THREE.Vector3[][] = [];
    for (let j = 0; j < 3; j++) {
      const row: THREE.Vector3[] = [];
      for (let i = 0; i < 6; i++) {
        const baseX = (i - 2.5) * s;
        const dx = baseX - coreShift;
        const depthFactor = 1 - j * 0.22;
        const flex =
          Math.sign(dx || 1) *
          0.14 *
          s *
          (j === 2 ? 1.0 : j === 1 ? 0.55 : 0.2) *
          Math.exp(-(dx * dx) / (1.8 * s * s));
        const yBow =
          -0.08 * s * (1 - depthFactor * 0.3) * Math.exp(-(dx * dx) / (2.2 * s * s));
        row.push(new THREE.Vector3(baseX + flex, yBot[j] + yBow, zCoords[iz]));
      }
      plane.push(row);
    }
    botGrid.push(plane);
  }

  const topGrid: THREE.Vector3[][][] = [];
  for (let iz = 0; iz < nz; iz++) {
    const plane: THREE.Vector3[][] = [];
    for (let j = 0; j < 3; j++) {
      const row: THREE.Vector3[] = [];
      for (let i = 0; i < 7; i++) {
        const x0 =
          i === 3
            ? 0
            : i < 3
              ? -2.5 * s + i * (0.9 * s)
              : 2.5 * s - (6 - i) * (0.9 * s);
        const x1 =
          i <= 3
            ? (-2.5 + i) * s
            : i === 4
              ? 1.0 * s
              : i === 5
                ? 1.9 * s
                : 2.85 * s;

        const x = x0 + (x1 - x0) * g;
        const dx = x - coreShift;
        const yLift =
          (j === 0 ? 0.11 : j === 1 ? 0.05 : 0.01) *
          s *
          Math.exp(-(dx * dx) / (1.6 * s * s));
        row.push(new THREE.Vector3(x, yTop[j] + yLift, zCoords[iz]));
      }
      plane.push(row);
    }
    topGrid.push(plane);
  }

  const activeExtraCol = g < 0.5 ? 3 : 4;
  const regularAtoms: THREE.Vector3[] = [];
  const extraAtoms: THREE.Vector3[] = [];
  const bonds: Array<[THREE.Vector3, THREE.Vector3]> = [];
  const extraBonds: Array<[THREE.Vector3, THREE.Vector3]> = [];

  for (let iz = 0; iz < nz; iz++) {
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 6; i++) {
        const p = botGrid[iz][j][i];
        regularAtoms.push(p);
        if (i < 5) bonds.push([p, botGrid[iz][j][i + 1]]);
        if (j < 2) bonds.push([p, botGrid[iz][j + 1][i]]);
        if (iz < nz - 1) bonds.push([p, botGrid[iz + 1][j][i]]);
      }
    }

    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 7; i++) {
        const p = topGrid[iz][j][i];
        const isExtra = i === activeExtraCol;
        if (isExtra) extraAtoms.push(p);
        else regularAtoms.push(p);

        if (i < 6) bonds.push([p, topGrid[iz][j][i + 1]]);
        if (j < 2) {
          (isExtra ? extraBonds : bonds).push([p, topGrid[iz][j + 1][i]]);
        }
        if (iz < nz - 1) {
          (isExtra ? extraBonds : bonds).push([p, topGrid[iz + 1][j][i]]);
        }
      }
    }

    if (g < 0.5) {
      for (let i = 0; i < 3; i++) bonds.push([topGrid[iz][0][i], botGrid[iz][2][i]]);
      for (let i = 4; i < 7; i++) bonds.push([topGrid[iz][0][i], botGrid[iz][2][i - 1]]);
    } else {
      for (let i = 0; i < 4; i++) bonds.push([topGrid[iz][0][i], botGrid[iz][2][i]]);
      for (let i = 5; i < 7; i++) bonds.push([topGrid[iz][0][i], botGrid[iz][2][i - 1]]);
    }
  }

  addAtomSpheres(group, regularAtoms, DISLOCATION_COLORS.atomRegular, 0.11);
  addAtomSpheres(group, extraAtoms, DISLOCATION_COLORS.atomExtra, 0.12);
  addBondCylinders(group, bonds, DISLOCATION_COLORS.bond, 0.014, 0.72);
  addBondCylinders(group, extraBonds, DISLOCATION_COLORS.atomExtra, 0.022, 0.85);

  // Subtle magenta sheet highlighting the extra half-plane
  const extraSheetGeo = new THREE.PlaneGeometry(nz * s - 0.6 * s, 2.2 * s);
  const extraSheetMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(DISLOCATION_COLORS.atomExtra),
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const extraSheet = new THREE.Mesh(extraSheetGeo, extraSheetMat);
  extraSheet.rotation.y = Math.PI / 2;
  extraSheet.position.set(topGrid[0][1][activeExtraCol].x, 1.5 * s, 0);
  group.add(extraSheet);

  // Translucent ochre slip plane (y = 0)
  const slipGeo = new THREE.PlaneGeometry(6.3 * s, 4.2 * s);
  const slipMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(DISLOCATION_COLORS.slipPlane),
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const slipMesh = new THREE.Mesh(slipGeo, slipMat);
  slipMesh.rotation.x = -Math.PI / 2;
  slipMesh.position.set(0.15 * g * s, 0, 0);
  group.add(slipMesh);

  const slipBorder = new THREE.LineSegments(
    new THREE.EdgesGeometry(slipGeo),
    new THREE.LineBasicMaterial({
      color: new THREE.Color(DISLOCATION_COLORS.slipPlane),
      transparent: true,
      opacity: 0.45,
    }),
  );
  slipBorder.rotation.x = -Math.PI / 2;
  slipBorder.position.copy(slipMesh.position);
  group.add(slipBorder);

  // Dislocation line t̂ along +z right beneath the extra half-plane
  const coreX = topGrid[0][0][activeExtraCol].x;
  addArrow(
    group,
    new THREE.Vector3(coreX, 0.02, -2.15 * s),
    new THREE.Vector3(coreX, 0.02, 2.38 * s),
    DISLOCATION_COLORS.tangent,
    0.032,
    0.078,
    0.2,
    16,
  );

  const tLabel = createVectorSprite('t', DISLOCATION_COLORS.tangent, 0.34);
  tLabel.position.set(coreX + 0.18, 0.14, 2.58 * s);
  group.add(tLabel);

  const slipLabel = createTextSprite('slip plane', DISLOCATION_COLORS.slipPlane, 0.21);
  slipLabel.position.set(3.25 * s, 0.12, 1.45 * s);
  group.add(slipLabel);

  // Exact 3D Burgers circuit on the front atomic plane
  const frontZ = zCoords[nz - 1] + 0.08;
  const liftZ = (p: THREE.Vector3) => new THREE.Vector3(p.x, p.y, frontZ);

  const startAtom = liftZ(topGrid[nz - 1][2][1]);
  const topRightAtom = liftZ(topGrid[nz - 1][2][5]);
  const botRightAtom = liftZ(botGrid[nz - 1][0][4]);
  const botLeftAtom = liftZ(botGrid[nz - 1][0][0]);
  const endAtom = liftZ(topGrid[nz - 1][2][0]);

  addAnimatedCircuit(
    group,
    [startAtom, topRightAtom, botRightAtom, botLeftAtom, endAtom],
    controls.circuitProgress,
    DISLOCATION_COLORS.circuit,
  );

  if (controls.circuitProgress >= 0.96) {
    addArrow(
      group,
      endAtom,
      startAtom,
      DISLOCATION_COLORS.burgers,
      0.036,
      0.082,
      0.19,
      20,
    );
    const bLabel = createVectorSprite('b', DISLOCATION_COLORS.burgers, 0.34);
    bLabel.position.set((endAtom.x + startAtom.x) * 0.5, startAtom.y + 0.38, frontZ);
    group.add(bLabel);

    const startLbl = createTextSprite('Start', DISLOCATION_COLORS.circuit, 0.19);
    startLbl.position.set(startAtom.x + 0.22, startAtom.y + 0.22, frontZ);
    group.add(startLbl);

    const endLbl = createTextSprite('End', DISLOCATION_COLORS.burgers, 0.19);
    endLbl.position.set(endAtom.x - 0.24, endAtom.y + 0.22, frontZ);
    group.add(endLbl);
  }
}

/* ============================================================================
   2. SCREW DISLOCATION (t̂ ∥ b⃗)
   ============================================================================ */
function buildScrewDislocation(
  group: THREE.Group,
  controls: DislocationControlsState,
) {
  const s = 0.54;
  const bMag = s * controls.screwShear;
  const nx = 4;
  const ny = 4;
  const nz = 4;

  const atomPos = (ix: number, iy: number, iz: number): THREE.Vector3 => {
    const x = (ix - 1.5) * s;
    const y = (iy - 1.5) * s;
    let theta = Math.atan2(y, x);
    if (theta < 0) theta += Math.PI * 2;
    const uz = (bMag / (Math.PI * 2)) * theta;
    const z = (iz - 1.5) * s + uz - bMag * 0.45;
    return new THREE.Vector3(x, y, z);
  };

  const grid: THREE.Vector3[][][] = [];
  const atoms: THREE.Vector3[] = [];
  for (let ix = 0; ix < nx; ix++) {
    grid[ix] = [];
    for (let iy = 0; iy < ny; iy++) {
      grid[ix][iy] = [];
      for (let iz = 0; iz < nz; iz++) {
        const p = atomPos(ix, iy, iz);
        grid[ix][iy][iz] = p;
        atoms.push(p);
      }
    }
  }

  const bonds: Array<[THREE.Vector3, THREE.Vector3]> = [];
  for (let ix = 0; ix < nx; ix++) {
    for (let iy = 0; iy < ny; iy++) {
      for (let iz = 0; iz < nz; iz++) {
        const p = grid[ix][iy][iz];
        if (ix < nx - 1) bonds.push([p, grid[ix + 1][iy][iz]]);
        if (iy < ny - 1) {
          const crossesCut = ix >= 2 && iy === 1;
          if (!crossesCut) {
            bonds.push([p, grid[ix][iy + 1][iz]]);
          } else if (controls.screwShear < 0.05) {
            bonds.push([p, grid[ix][iy + 1][iz]]);
          } else if (iz + 1 < nz) {
            bonds.push([p, grid[ix][iy + 1][iz + 1]]);
          }
        }
        if (iz < nz - 1) bonds.push([p, grid[ix][iy][iz + 1]]);
      }
    }
  }

  addAtomSpheres(group, atoms, DISLOCATION_COLORS.atomRegular, 0.105);
  addBondCylinders(group, bonds, DISLOCATION_COLORS.bond, 0.014, 0.72);

  // Translucent continuous helical ramp ribbon
  if (controls.screwShear > 0.05) {
    const radialSegs = 12;
    const angularSegs = 96;
    const rMin = 0.14;
    const rMax = 1.62 * s;
    const turns = 2.0;
    const positions: number[] = [];
    const indices: number[] = [];

    for (let a = 0; a <= angularSegs; a++) {
      const frac = a / angularSegs;
      const theta = frac * Math.PI * 2 * turns;
      const z = -0.95 * s + (bMag / (Math.PI * 2)) * theta;
      for (let r = 0; r <= radialSegs; r++) {
        const rad = rMin + (r / radialSegs) * (rMax - rMin);
        positions.push(Math.cos(theta) * rad, Math.sin(theta) * rad, z);
      }
    }

    const rowStride = radialSegs + 1;
    for (let a = 0; a < angularSegs; a++) {
      for (let r = 0; r < radialSegs; r++) {
        const i0 = a * rowStride + r;
        const i1 = i0 + 1;
        const i2 = (a + 1) * rowStride + r;
        const i3 = i2 + 1;
        indices.push(i0, i1, i2, i1, i3, i2);
      }
    }

    const rampGeo = new THREE.BufferGeometry();
    rampGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    rampGeo.setIndex(indices);
    rampGeo.computeVertexNormals();

    group.add(
      new THREE.Mesh(
        rampGeo,
        new THREE.MeshStandardMaterial({
          color: new THREE.Color('#0E7490'),
          roughness: 0.5,
          metalness: 0.05,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      ),
    );
  }

  // Slipped half-plane (x > 0, y = 0)
  const cutGeo = new THREE.PlaneGeometry(1.85 * s, 3.5 * s);
  const cutMesh = new THREE.Mesh(
    cutGeo,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(DISLOCATION_COLORS.slipPlane),
      transparent: true,
      opacity: 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  cutMesh.rotation.x = -Math.PI / 2;
  cutMesh.position.set(0.92 * s, 0, 0);
  group.add(cutMesh);

  // Central dislocation line t̂ along +z
  addArrow(
    group,
    new THREE.Vector3(0, 0, -2.15 * s),
    new THREE.Vector3(0, 0, 2.3 * s),
    DISLOCATION_COLORS.tangent,
    0.036,
    0.082,
    0.22,
    16,
  );
  const tLabel = createVectorSprite('t', DISLOCATION_COLORS.tangent, 0.34);
  tLabel.position.set(0.18, 0.18, 2.52 * s);
  group.add(tLabel);

  // 3D Helical Burgers Circuit
  const pStart = grid[3][2][2].clone();
  const c1 = grid[3][3][2].clone();
  const c2 = grid[0][3][2].clone();
  const c3 = grid[0][0][2].clone();
  const c4 = grid[3][0][2].clone();
  const pEnd =
    controls.screwShear > 0.05 ? grid[3][2][3].clone() : grid[3][2][2].clone();

  addAnimatedCircuit(group, [pStart, c1, c2, c3, c4, pEnd], 1, DISLOCATION_COLORS.circuit);

  if (controls.screwShear > 0.08) {
    const bStart = pStart.clone().add(new THREE.Vector3(0.24, 0, 0));
    const bEnd = pEnd.clone().add(new THREE.Vector3(0.24, 0, 0));
    addArrow(group, bStart, bEnd, DISLOCATION_COLORS.burgers, 0.036, 0.082, 0.19, 20);

    const bLabel = createVectorSprite('b', DISLOCATION_COLORS.burgers, 0.34);
    bLabel.position.set(bEnd.x + 0.28, bEnd.y - 0.04, (bStart.z + bEnd.z) * 0.5);
    group.add(bLabel);

    const startLbl = createTextSprite('Start', DISLOCATION_COLORS.circuit, 0.19);
    startLbl.position.set(pStart.x + 0.36, pStart.y + 0.24, pStart.z - 0.16);
    group.add(startLbl);

    const endLbl = createTextSprite('End', DISLOCATION_COLORS.burgers, 0.19);
    endLbl.position.set(pEnd.x + 0.32, pEnd.y + 0.28, pEnd.z + 0.28);
    group.add(endLbl);
  }
}

/* ============================================================================
   3. MIXED DISLOCATION (Curved 90° dislocation line: Edge ↔ Screw)
   ============================================================================ */
function buildMixedDislocation(
  group: THREE.Group,
  controls: DislocationControlsState,
) {
  const L = 2.7;
  const half = L / 2;
  const H = 1.48;
  const bStep = 0.32;

  const botGeo = new THREE.BoxGeometry(L, H / 2, L);
  const botMesh = new THREE.Mesh(
    botGeo,
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#eef2f6'),
      roughness: 0.65,
      metalness: 0.04,
      transparent: true,
      opacity: 0.55,
    }),
  );
  botMesh.position.set(0, -H / 4, 0);
  group.add(botMesh);

  const botWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(botGeo),
    new THREE.LineBasicMaterial({
      color: new THREE.Color('#334155'),
      transparent: true,
      opacity: 0.55,
    }),
  );
  botWire.position.copy(botMesh.position);
  group.add(botWire);

  const R = half;
  const topGeo = new THREE.BoxGeometry(L, H / 2, L, 24, 4, 24);
  const posAttr = topGeo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const distFromCorner = Math.hypot(x - half, z - half);
    const slipWeight = 1 / (1 + Math.exp((distFromCorner - R) * 6.5));
    posAttr.setX(i, x + bStep * slipWeight);
  }
  topGeo.computeVertexNormals();

  const topMesh = new THREE.Mesh(
    topGeo,
    new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e2e8f0'),
      roughness: 0.55,
      metalness: 0.05,
      transparent: true,
      opacity: 0.58,
    }),
  );
  topMesh.position.set(0, H / 4 + 0.015, 0);
  group.add(topMesh);

  // Reference dots on slip plane
  const slippedDots: THREE.Vector3[] = [];
  const unslippedDots: THREE.Vector3[] = [];
  const nGrid = 7;
  for (let ix = 0; ix < nGrid; ix++) {
    for (let iz = 0; iz < nGrid; iz++) {
      const x = -half + 0.2 + (ix / (nGrid - 1)) * (L - 0.4);
      const z = -half + 0.2 + (iz / (nGrid - 1)) * (L - 0.4);
      const d = Math.hypot(x - half, z - half);
      if (d < R - 0.06) {
        slippedDots.push(new THREE.Vector3(x + bStep * 0.55, 0.04, z));
      } else if (d > R + 0.08) {
        unslippedDots.push(new THREE.Vector3(x, 0.04, z));
      }
    }
  }
  addAtomSpheres(group, slippedDots, DISLOCATION_COLORS.slipPlane, 0.038, 0.85);
  addAtomSpheres(group, unslippedDots, '#64748B', 0.032, 0.55);

  // Slipped quarter-disk highlight
  const sectorPts = 48;
  const sectorShape = new THREE.Shape();
  sectorShape.moveTo(half, -half);
  for (let i = 0; i <= sectorPts; i++) {
    const phi = (i / sectorPts) * (Math.PI / 2);
    sectorShape.lineTo(half - R * Math.cos(phi), -(half - R * Math.sin(phi)));
  }
  sectorShape.closePath();

  const slippedMesh = new THREE.Mesh(
    new THREE.ShapeGeometry(sectorShape),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(DISLOCATION_COLORS.slipPlane),
      transparent: true,
      opacity: 0.19,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  slippedMesh.rotation.x = -Math.PI / 2;
  slippedMesh.position.y = 0.01;
  group.add(slippedMesh);

  // Curved 90° Dislocation Line tube
  const curvePoints: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const phi = (i / 48) * (Math.PI / 2);
    curvePoints.push(
      new THREE.Vector3(half - R * Math.cos(phi), 0.03, half - R * Math.sin(phi)),
    );
  }
  const tubeGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(curvePoints),
    48,
    0.04,
    12,
    false,
  );
  group.add(
    new THREE.Mesh(
      tubeGeo,
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(DISLOCATION_COLORS.tangent),
        roughness: 0.3,
        metalness: 0.08,
      }),
    ),
  );

  // Compact endpoint labels kept well inside the frame
  const edgePt = new THREE.Vector3(0, 0.04, half);
  const screwPt = new THREE.Vector3(half + bStep * 0.45, 0.04, 0);

  const edgeLbl = createTextSprite('Pure Edge', DISLOCATION_COLORS.atomExtra, 0.21);
  edgeLbl.position.set(edgePt.x - 0.18, 0.34, edgePt.z + 0.24);
  group.add(edgeLbl);

  const screwLbl = createTextSprite('Pure Screw', DISLOCATION_COLORS.tangent, 0.21);
  screwLbl.position.set(screwPt.x + 0.28, 0.34, screwPt.z - 0.24);
  group.add(screwLbl);

  // Constant Burgers vector arrows at Edge and Screw exits
  addArrow(
    group,
    new THREE.Vector3(edgePt.x, 0.05, edgePt.z + 0.1),
    new THREE.Vector3(edgePt.x + 0.56, 0.05, edgePt.z + 0.1),
    DISLOCATION_COLORS.burgers,
    0.025,
    0.062,
    0.15,
    18,
  );
  addArrow(
    group,
    new THREE.Vector3(screwPt.x + 0.06, 0.05, screwPt.z),
    new THREE.Vector3(screwPt.x + 0.62, 0.05, screwPt.z),
    DISLOCATION_COLORS.burgers,
    0.025,
    0.062,
    0.15,
    18,
  );

  // Interactive probe along curved line
  const phiRad = (controls.mixedAngleDeg * Math.PI) / 180;
  const probePos = new THREE.Vector3(
    half - R * Math.cos(phiRad),
    0.05,
    half - R * Math.sin(phiRad),
  );
  const tDir = new THREE.Vector3(Math.sin(phiRad), 0, -Math.cos(phiRad)).normalize();
  const bDir = new THREE.Vector3(1, 0, 0);

  addAtomSpheres(group, [probePos], '#0F172A', 0.082);

  const vecLen = 0.78;
  const tTip = probePos.clone().addScaledVector(tDir, vecLen);
  const bTip = probePos.clone().addScaledVector(bDir, vecLen);

  addArrow(group, probePos, tTip, DISLOCATION_COLORS.tangent, 0.03, 0.072, 0.17, 22);
  addArrow(group, probePos, bTip, DISLOCATION_COLORS.burgers, 0.03, 0.072, 0.17, 22);

  const probeTLbl = createVectorSprite('t', DISLOCATION_COLORS.tangent, 0.32);
  probeTLbl.position
    .copy(tTip)
    .addScaledVector(tDir, 0.18)
    .add(new THREE.Vector3(0, 0.18, 0));
  group.add(probeTLbl);

  const probeBLbl = createVectorSprite('b', DISLOCATION_COLORS.burgers, 0.32);
  probeBLbl.position
    .copy(bTip)
    .addScaledVector(bDir, 0.18)
    .add(new THREE.Vector3(0, 0.18, 0));
  group.add(probeBLbl);

  const angleBetween = Math.acos(Math.min(1, Math.max(-1, tDir.dot(bDir))));
  if (angleBetween > 0.06) {
    const arcR = 0.38;
    const arcPts: THREE.Vector3[] = [];
    const segs = 24;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * angleBetween;
      arcPts.push(
        new THREE.Vector3(
          probePos.x + Math.cos(a) * arcR,
          probePos.y + 0.018,
          probePos.z - Math.sin(a) * arcR,
        ),
      );
    }
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(arcPts),
        new THREE.LineBasicMaterial({ color: '#0F172A' }),
      ),
    );

    const midA = angleBetween * 0.5;
    const degVal = Math.round((angleBetween * 180) / Math.PI);
    const degLbl = createTextSprite(`${degVal}°`, '#0F172A', 0.19);
    degLbl.position.set(
      probePos.x + Math.cos(midA) * (arcR + 0.17),
      probePos.y + 0.14,
      probePos.z - Math.sin(midA) * (arcR + 0.17),
    );
    group.add(degLbl);
  }
}

/* ============================================================================
   4. PERFECT vs. IMPERFECT (PARTIAL) DISLOCATION
   Clean 3×3×4 FCC {111} close-packed stack + unobstructed front vector stage
   showing full b⃗ vs. shorter Shockley partial b⃗_p (+ dashed b⃗_2).
   ============================================================================ */
function buildPerfectVsPartial(
  group: THREE.Group,
  controls: DislocationControlsState,
) {
  const d = 0.62;
  const h = d * 0.84; // slightly expanded FCC {111} spacing for crisp layer legibility
  const atomR = d * 0.27;

  const e1 = new THREE.Vector3(d, 0, 0);
  const e2 = new THREE.Vector3(d * 0.5, 0, Math.sqrt(3) * 0.5 * d);

  const offsetA = new THREE.Vector3(0, 0, 0);
  const offsetB = new THREE.Vector3(d * 0.5, 0, d / (2 * Math.sqrt(3)));
  const offsetC = new THREE.Vector3(0, 0, d / Math.sqrt(3));

  const fullB = new THREE.Vector3(d, 0, 0);
  const partialB1 = new THREE.Vector3(d * 0.5, 0, d / (2 * Math.sqrt(3)));

  const isPartial = controls.partialMode === 'imperfect';
  const slipVec = (isPartial ? partialB1 : fullB)
    .clone()
    .multiplyScalar(controls.slipProgress);

  const peakBump = !isPartial
    ? Math.sin(controls.slipProgress * Math.PI) * 0.1 * d
    : Math.sin(controls.slipProgress * Math.PI) * 0.025 * d;

  // Center the 3×3 patch neatly in the upper-back half so front vector comparison is 100% open
  const patchCenter = new THREE.Vector3()
    .addScaledVector(e1, 1.0)
    .addScaledVector(e2, 1.0)
    .add(new THREE.Vector3(0, 0, 0.35 * d));

  const buildLayer = (
    offset: THREE.Vector3,
    y: number,
    shift: THREE.Vector3,
  ): THREE.Vector3[] => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const p = new THREE.Vector3()
          .addScaledVector(e1, i)
          .addScaledVector(e2, j)
          .add(offset)
          .sub(patchCenter)
          .add(shift);
        p.y = y;
        pts.push(p);
      }
    }
    return pts;
  };

  const zero = new THREE.Vector3();
  const topShift = new THREE.Vector3(slipVec.x, 0, slipVec.z);

  const layerA1 = buildLayer(offsetA, -1.5 * h, zero);
  const layerB1 = buildLayer(offsetB, -0.5 * h, zero);
  const layerC2 = buildLayer(offsetC, 0.5 * h + peakBump, topShift);
  const layerA2 = buildLayer(offsetA, 1.5 * h + peakBump, topShift);

  const faultFormed = isPartial && controls.slipProgress > 0.65;

  addAtomSpheres(group, layerA1, DISLOCATION_COLORS.atomLayerA, atomR);
  addAtomSpheres(group, layerB1, DISLOCATION_COLORS.atomLayerB, atomR);
  addAtomSpheres(
    group,
    layerC2,
    faultFormed ? DISLOCATION_COLORS.atomLayerA : DISLOCATION_COLORS.atomLayerC,
    atomR,
  );
  addAtomSpheres(
    group,
    layerA2,
    faultFormed ? DISLOCATION_COLORS.atomLayerB : DISLOCATION_COLORS.atomLayerA,
    atomR,
  );

  // Subtle horizontal bonds within each close-packed layer so planes read cleanly
  const addPlaneGrid = (pts: THREE.Vector3[], col: string) => {
    const segs: Array<[THREE.Vector3, THREE.Vector3]> = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) {
        const idx = i * 3 + j;
        if (i < 2) segs.push([pts[idx], pts[(i + 1) * 3 + j]]);
        if (j < 2) segs.push([pts[idx], pts[i * 3 + (j + 1)]]);
      }
    }
    addBondCylinders(group, segs, col, 0.011, 0.35);
  };
  addPlaneGrid(layerA1, DISLOCATION_COLORS.atomLayerA);
  addPlaneGrid(layerB1, DISLOCATION_COLORS.atomLayerB);
  addPlaneGrid(
    layerC2,
    faultFormed ? DISLOCATION_COLORS.atomLayerA : DISLOCATION_COLORS.atomLayerC,
  );
  addPlaneGrid(
    layerA2,
    faultFormed ? DISLOCATION_COLORS.atomLayerB : DISLOCATION_COLORS.atomLayerA,
  );

  // Slip plane / crimson Stacking Fault ribbon
  const planeGeo = new THREE.PlaneGeometry(3.4 * d, 3.0 * d);
  const planeColor = faultFormed
    ? DISLOCATION_COLORS.faultPlane
    : DISLOCATION_COLORS.slipPlane;
  const planeMesh = new THREE.Mesh(
    planeGeo,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(planeColor),
      transparent: true,
      opacity: faultFormed ? 0.22 : 0.11,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  planeMesh.rotation.x = -Math.PI / 2;
  planeMesh.position.set(0.2 * d, 0, -0.1 * d);
  group.add(planeMesh);

  const planeBorder = new THREE.LineSegments(
    new THREE.EdgesGeometry(planeGeo),
    new THREE.LineBasicMaterial({
      color: new THREE.Color(planeColor),
      transparent: true,
      opacity: faultFormed ? 0.68 : 0.42,
    }),
  );
  planeBorder.rotation.x = -Math.PI / 2;
  planeBorder.position.copy(planeMesh.position);
  group.add(planeBorder);

  // Unobstructed front vector comparison stage (clear in front of all spheres!)
  const vecOrigin = new THREE.Vector3(-0.62 * d, 0.04, 1.48 * d);
  const fullTip = vecOrigin.clone().add(fullB.clone().multiplyScalar(1.35));
  const partialTip = vecOrigin.clone().add(partialB1.clone().multiplyScalar(1.35));

  // Full Burgers vector b⃗
  addArrow(
    group,
    vecOrigin,
    fullTip,
    DISLOCATION_COLORS.burgers,
    isPartial ? 0.022 : 0.036,
    isPartial ? 0.056 : 0.084,
    isPartial ? 0.15 : 0.2,
    18,
  );

  // Shockley Partial Burgers vector b⃗_p
  addArrow(
    group,
    vecOrigin,
    partialTip,
    DISLOCATION_COLORS.partialBurgers,
    isPartial ? 0.036 : 0.022,
    isPartial ? 0.084 : 0.056,
    isPartial ? 0.2 : 0.15,
    20,
  );

  // Dashed completing second partial b⃗_2 (b⃗_1 + b⃗_2 = b⃗)
  const b2Line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([partialTip, fullTip]),
    new THREE.LineDashedMaterial({
      color: new THREE.Color(DISLOCATION_COLORS.partialBurgers),
      dashSize: 0.07,
      gapSize: 0.05,
      transparent: true,
      opacity: 0.8,
    }),
  );
  b2Line.computeLineDistances();
  group.add(b2Line);

  const fullLbl = createVectorSprite('b', DISLOCATION_COLORS.burgers, 0.34);
  fullLbl.position.set(
    (vecOrigin.x + fullTip.x) * 0.5 + 0.1,
    0.26,
    vecOrigin.z - 0.14,
  );
  group.add(fullLbl);

  const partLbl = createVectorSprite('bp', DISLOCATION_COLORS.partialBurgers, 0.34);
  partLbl.position.set(
    (vecOrigin.x + partialTip.x) * 0.5 - 0.12,
    0.22,
    partialTip.z + 0.18,
  );
  group.add(partLbl);

  // Crisp left-margin layer labels (well clear of both spheres & HUD)
  const labelX = -1.78 * d;
  const labelZ = -0.1 * d;
  const addLayerTag = (txt: string, y: number, col: string) => {
    const sp = createTextSprite(txt, col, 0.22);
    sp.position.set(labelX, y, labelZ);
    group.add(sp);
  };
  addLayerTag('A', -1.5 * h, DISLOCATION_COLORS.atomLayerA);
  addLayerTag('B', -0.5 * h, DISLOCATION_COLORS.atomLayerB);
  addLayerTag(
    faultFormed ? 'A (fault)' : 'C',
    0.5 * h + peakBump,
    faultFormed ? DISLOCATION_COLORS.faultPlane : DISLOCATION_COLORS.atomLayerC,
  );
  addLayerTag(
    faultFormed ? 'B (fault)' : 'A',
    1.5 * h + peakBump,
    faultFormed ? DISLOCATION_COLORS.faultPlane : DISLOCATION_COLORS.atomLayerA,
  );

  // Concise right-side plane badge (zero occlusion, zero clipping)
  const badgeText = faultFormed
    ? 'Stacking Fault'
    : !isPartial && controls.slipProgress > 0.85
      ? 'Clean Step'
      : '{111} Slip Plane';
  const badge = createTextSprite(badgeText, planeColor, 0.22);
  badge.position.set(2.15 * d, 0.12, 0.05 * d);
  group.add(badge);
}

/**
 * Rebuilds the active 3D dislocation scene inside `root`.
 */
export class DislocationSceneController {
  public readonly root = new THREE.Group();

  public update(id: DislocationId, controls: DislocationControlsState) {
    disposeGroup(this.root);

    if (id === 'edge') {
      buildEdgeDislocation(this.root, controls);
    } else if (id === 'screw') {
      buildScrewDislocation(this.root, controls);
    } else if (id === 'mixed') {
      buildMixedDislocation(this.root, controls);
    } else {
      buildPerfectVsPartial(this.root, controls);
    }
  }

  public dispose() {
    disposeGroup(this.root);
  }
}

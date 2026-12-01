import * as THREE from 'three';
import {
  CenteringType,
  CrystalSystemId,
  LatticeParams,
  SYSTEM_BY_ID,
} from './lattices';

export type SiteRole = 'corner' | 'body' | 'face' | 'end';

export interface LatticeBasis {
  aVec: THREE.Vector3;
  bVec: THREE.Vector3;
  cVec: THREE.Vector3;
  /** Offset applied so the supercell is centered at world origin (0,0,0) */
  originOffset: THREE.Vector3;
}

export interface LatticeSite {
  key: string;
  frac: [number, number, number];
  role: SiteRole;
  /** Whether this site belongs to the primary (0,0,0) unit cell */
  inPrimaryCell: boolean;
}

export interface EdgePair {
  startFrac: [number, number, number];
  endFrac: [number, number, number];
  isPrimary: boolean;
}

const DEG2RAD = Math.PI / 180;

/**
 * Computes metric tensor determinant normalized by (a*b*c)^2:
 * detG = 1 - cos^2(a) - cos^2(b) - cos^2(g) + 2 cos(a) cos(b) cos(g)
 * A non-degenerate 3D parallelepiped requires detG > 0.
 */
export function computeAngleMetricDet(
  alphaDeg: number,
  betaDeg: number,
  gammaDeg: number,
): number {
  const ca = Math.cos(alphaDeg * DEG2RAD);
  const cb = Math.cos(betaDeg * DEG2RAD);
  const cg = Math.cos(gammaDeg * DEG2RAD);
  return 1 - ca * ca - cb * cb - cg * cg + 2 * ca * cb * cg;
}

export function isValidAngles(
  alphaDeg: number,
  betaDeg: number,
  gammaDeg: number,
): boolean {
  if (
    alphaDeg < 35 ||
    alphaDeg > 145 ||
    betaDeg < 35 ||
    betaDeg > 145 ||
    gammaDeg < 35 ||
    gammaDeg > 145
  ) {
    return false;
  }
  return computeAngleMetricDet(alphaDeg, betaDeg, gammaDeg) > 0.08;
}

/**
 * Applies exact crystal-system constraints when a single parameter changes.
 * Returns the updated valid LatticeParams (or previous params if the move
 * would collapse the cell volume in triclinic/rhombohedral).
 */
export function applySystemConstraint(
  systemId: CrystalSystemId,
  current: LatticeParams,
  key: keyof LatticeParams,
  rawValue: number,
): LatticeParams {
  const spec = SYSTEM_BY_ID[systemId];
  const next: LatticeParams = { ...current };

  if (key === 'a' || key === 'b' || key === 'c') {
    const v = Math.min(2.0, Math.max(0.6, rawValue));
    if (spec.constraints.lengthMode === 'all-equal') {
      next.a = v;
      next.b = v;
      next.c = v;
    } else if (spec.constraints.lengthMode === 'a-eq-b') {
      if (key === 'a' || key === 'b') {
        next.a = v;
        next.b = v;
      } else {
        next.c = v;
      }
    } else {
      next[key] = v;
    }
    return next;
  }

  // Angle updates
  if (spec.constraints.angleMode === 'all-90') {
    next.alpha = 90;
    next.beta = 90;
    next.gamma = 90;
    return next;
  }

  if (spec.constraints.angleMode === 'hexagonal') {
    next.alpha = 90;
    next.beta = 90;
    next.gamma = 120;
    return next;
  }

  if (spec.constraints.angleMode === 'all-equal-not-90') {
    // Rhombohedral: 0 < alpha < 120; keep inside comfortable visual bounds [48, 112]
    const v = Math.min(112, Math.max(48, rawValue));
    if (!isValidAngles(v, v, v)) return current;
    next.alpha = v;
    next.beta = v;
    next.gamma = v;
    return next;
  }

  if (spec.constraints.angleMode === 'beta-only') {
    if (key !== 'beta') return current;
    const v = Math.min(135, Math.max(50, rawValue));
    if (!isValidAngles(90, v, 90)) return current;
    next.alpha = 90;
    next.beta = v;
    next.gamma = 90;
    return next;
  }

  // Triclinic: all three angles free, guard against degenerate spherical triangle
  const v = Math.min(135, Math.max(50, rawValue));
  const candidate = { ...next, [key]: v };
  if (!isValidAngles(candidate.alpha, candidate.beta, candidate.gamma)) {
    return current;
  }
  return candidate;
}

/**
 * Right-handed textbook crystallographic frame mapped into Three.js (Y-up):
 * - a points forward-left along +Z:       (0, 0, a)
 * - b lies in XZ plane at angle gamma:    (b sin(gamma), 0, b cos(gamma))
 * - c rises upward (+Y) satisfying alpha (b^c) and beta (a^c)
 *
 * Verified: a × b = (0, +ab sin(gamma), 0) along +Y (right-handed).
 */
export function computeLatticeBasis(
  params: LatticeParams,
  supercellSize: number,
): LatticeBasis {
  const { a, b, c, alpha, beta, gamma } = params;
  const ca = Math.cos(alpha * DEG2RAD);
  const cb = Math.cos(beta * DEG2RAD);
  const cg = Math.cos(gamma * DEG2RAD);
  const sg = Math.max(1e-5, Math.sin(gamma * DEG2RAD));

  const aVec = new THREE.Vector3(0, 0, a);
  const bVec = new THREE.Vector3(b * sg, 0, b * cg);

  const cz = c * cb;
  const cx = (c * (ca - cb * cg)) / sg;
  const cySq = Math.max(1e-6, c * c - cx * cx - cz * cz);
  const cy = Math.sqrt(cySq);
  const cVec = new THREE.Vector3(cx, cy, cz);

  // Center the entire N×N×N supercell at the world origin (0,0,0)
  const originOffset = new THREE.Vector3()
    .addScaledVector(aVec, -supercellSize * 0.5)
    .addScaledVector(bVec, -supercellSize * 0.5)
    .addScaledVector(cVec, -supercellSize * 0.5);

  return { aVec, bVec, cVec, originOffset };
}

export function fracToWorld(
  frac: [number, number, number],
  basis: LatticeBasis,
  target = new THREE.Vector3(),
): THREE.Vector3 {
  return target
    .copy(basis.originOffset)
    .addScaledVector(basis.aVec, frac[0])
    .addScaledVector(basis.bVec, frac[1])
    .addScaledVector(basis.cVec, frac[2]);
}

/**
 * Generates deduplicated lattice sites for an N×N×N supercell.
 * Uses integer half-grid coordinates (2u, 2v, 2w) for exact deduplication.
 *
 * Note on End-centred centering:
 * Uses standard crystallographic C-centering on the ab faces: (0.5, 0.5, k).
 * For Orthorhombic this centers the top/bottom rectangular ab faces; for
 * unique-axis-b Monoclinic (alpha = gamma = 90 != beta) this is the genuine
 * distinct C-centred (mS) Bravais lattice (whereas B-centering on the ac face
 * would reduce to a smaller primitive monoclinic cell).
 */
export function generateSupercellSites(
  centering: CenteringType,
  N: number,
): LatticeSite[] {
  const map = new Map<string, LatticeSite>();

  const addSite = (u2: number, v2: number, w2: number, role: SiteRole) => {
    const key = `${u2},${v2},${w2}`;
    if (map.has(key)) return;
    const inPrimaryCell =
      u2 >= 0 && u2 <= 2 && v2 >= 0 && v2 <= 2 && w2 >= 0 && w2 <= 2;
    map.set(key, {
      key,
      frac: [u2 / 2, v2 / 2, w2 / 2],
      role,
      inPrimaryCell,
    });
  };

  // Corners: all integer grid points 0..N
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      for (let k = 0; k <= N; k++) {
        addSite(i * 2, j * 2, k * 2, 'corner');
      }
    }
  }

  if (centering === 'body') {
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        for (let k = 0; k < N; k++) {
          addSite(i * 2 + 1, j * 2 + 1, k * 2 + 1, 'body');
        }
      }
    }
  } else if (centering === 'face') {
    // ab faces (k = 0..N)
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        for (let k = 0; k <= N; k++) {
          addSite(i * 2 + 1, j * 2 + 1, k * 2, 'face');
        }
      }
    }
    // ac faces (j = 0..N)
    for (let i = 0; i < N; i++) {
      for (let j = 0; j <= N; j++) {
        for (let k = 0; k < N; k++) {
          addSite(i * 2 + 1, j * 2, k * 2 + 1, 'face');
        }
      }
    }
    // bc faces (i = 0..N)
    for (let i = 0; i <= N; i++) {
      for (let j = 0; j < N; j++) {
        for (let k = 0; k < N; k++) {
          addSite(i * 2, j * 2 + 1, k * 2 + 1, 'face');
        }
      }
    }
  } else if (centering === 'end') {
    // C-centred on the ab end faces (k = 0..N)
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        for (let k = 0; k <= N; k++) {
          addSite(i * 2 + 1, j * 2 + 1, k * 2, 'end');
        }
      }
    }
  }

  return Array.from(map.values());
}

/**
 * Generates deduplicated unit-cell wireframe edges for an N×N×N supercell,
 * tagging edges of the primary (0,0,0) unit cell so they can be emphasized.
 */
export function generateSupercellEdges(N: number): EdgePair[] {
  const edges: EdgePair[] = [];

  // Edges parallel to a (varying u from i to i+1)
  for (let i = 0; i < N; i++) {
    for (let j = 0; j <= N; j++) {
      for (let k = 0; k <= N; k++) {
        edges.push({
          startFrac: [i, j, k],
          endFrac: [i + 1, j, k],
          isPrimary: i === 0 && j <= 1 && k <= 1,
        });
      }
    }
  }

  // Edges parallel to b (varying v from j to j+1)
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j < N; j++) {
      for (let k = 0; k <= N; k++) {
        edges.push({
          startFrac: [i, j, k],
          endFrac: [i, j + 1, k],
          isPrimary: i <= 1 && j === 0 && k <= 1,
        });
      }
    }
  }

  // Edges parallel to c (varying w from k to k+1)
  for (let i = 0; i <= N; i++) {
    for (let j = 0; j <= N; j++) {
      for (let k = 0; k < N; k++) {
        edges.push({
          startFrac: [i, j, k],
          endFrac: [i, j, k + 1],
          isPrimary: i <= 1 && j <= 1 && k === 0,
        });
      }
    }
  }

  return edges;
}

/**
 * Generates subtle interior centering guide segments inside the primary unit cell
 * to make 3D depth of body / face / end centered positions immediately legible.
 */
export function generatePrimaryCenteringGuides(
  centering: CenteringType,
): Array<[[number, number, number], [number, number, number]]> {
  if (centering === 'body') {
    // 4 space diagonals passing through (0.5, 0.5, 0.5)
    return [
      [
        [0, 0, 0],
        [1, 1, 1],
      ],
      [
        [1, 0, 0],
        [0, 1, 1],
      ],
      [
        [0, 1, 0],
        [1, 0, 1],
      ],
      [
        [0, 0, 1],
        [1, 1, 0],
      ],
    ];
  }

  if (centering === 'end') {
    // Diagonals on the two C-centred ab faces (k=0 and k=1)
    return [
      [
        [0, 0, 0],
        [1, 1, 0],
      ],
      [
        [1, 0, 0],
        [0, 1, 0],
      ],
      [
        [0, 0, 1],
        [1, 1, 1],
      ],
      [
        [1, 0, 1],
        [0, 1, 1],
      ],
    ];
  }

  if (centering === 'face') {
    // Subtle cross-diagonals on all 6 faces
    return [
      // k = 0, k = 1
      [[0, 0, 0], [1, 1, 0]],
      [[1, 0, 0], [0, 1, 0]],
      [[0, 0, 1], [1, 1, 1]],
      [[1, 0, 1], [0, 1, 1]],
      // j = 0, j = 1
      [[0, 0, 0], [1, 0, 1]],
      [[1, 0, 0], [0, 0, 1]],
      [[0, 1, 0], [1, 1, 1]],
      [[1, 1, 0], [0, 1, 1]],
      // i = 0, i = 1
      [[0, 0, 0], [0, 1, 1]],
      [[0, 1, 0], [0, 0, 1]],
      [[1, 0, 0], [1, 1, 1]],
      [[1, 1, 0], [1, 0, 1]],
    ];
  }

  return [];
}

/**
 * Computes unit-cell bounding radius for smart camera framing across all
 * parameter values and supercell sizes.
 */
export function computeBoundingRadius(
  basis: LatticeBasis,
  supercellSize: number,
): number {
  let maxDistSq = 0;
  const tmp = new THREE.Vector3();
  const N = supercellSize;
  for (const i of [0, N]) {
    for (const j of [0, N]) {
      for (const k of [0, N]) {
        fracToWorld([i, j, k], basis, tmp);
        maxDistSq = Math.max(maxDistSq, tmp.lengthSq());
      }
    }
  }
  return Math.sqrt(maxDistSq);
}

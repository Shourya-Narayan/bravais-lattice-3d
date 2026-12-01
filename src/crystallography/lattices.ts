export type CrystalSystemId =
  | 'cubic'
  | 'tetragonal'
  | 'orthorhombic'
  | 'rhombohedral'
  | 'hexagonal'
  | 'monoclinic'
  | 'triclinic';

export type CenteringType = 'simple' | 'body' | 'face' | 'end';

export interface LatticeParams {
  a: number;
  b: number;
  c: number;
  alpha: number; // degrees, angle between b and c
  beta: number;  // degrees, angle between a and c
  gamma: number; // degrees, angle between a and b
}

export interface CrystalSystemSpec {
  id: CrystalSystemId;
  systemIndex: number; // 1..7 matching table
  name: string;
  axesRuleText: string;   // Plain formatted rule matching table
  anglesRuleText: string; // Plain formatted rule matching table
  count: number;
  defaultParams: LatticeParams;
  /** Which parameters are independently adjustable vs coupled or fixed */
  constraints: {
    lengthMode: 'all-equal' | 'a-eq-b' | 'all-free';
    angleMode: 'all-90' | 'all-equal-not-90' | 'hexagonal' | 'beta-only' | 'all-free';
  };
}

export interface BravaisLattice {
  index: number; // 1..14 matching table exactly
  id: string;
  systemId: CrystalSystemId;
  shortLabel: string;  // Exact label from table: "SC", "BCC", "FCC", "End-centred", "Simple"
  fullTitle: string;   // e.g. "Cubic — SC" or "Orthorhombic — End-centred"
  centering: CenteringType;
  centeringLabel: string;
}

export const CRYSTAL_SYSTEMS: CrystalSystemSpec[] = [
  {
    id: 'cubic',
    systemIndex: 1,
    name: 'Cubic',
    axesRuleText: 'a = b = c',
    anglesRuleText: 'α = β = γ = 90°',
    count: 3,
    defaultParams: { a: 1.2, b: 1.2, c: 1.2, alpha: 90, beta: 90, gamma: 90 },
    constraints: { lengthMode: 'all-equal', angleMode: 'all-90' },
  },
  {
    id: 'tetragonal',
    systemIndex: 2,
    name: 'Tetragonal',
    axesRuleText: 'a = b ≠ c',
    anglesRuleText: 'α = β = γ = 90°',
    count: 2,
    defaultParams: { a: 1.05, b: 1.05, c: 1.58, alpha: 90, beta: 90, gamma: 90 },
    constraints: { lengthMode: 'a-eq-b', angleMode: 'all-90' },
  },
  {
    id: 'orthorhombic',
    systemIndex: 3,
    name: 'Orthorhombic',
    axesRuleText: 'a ≠ b ≠ c',
    anglesRuleText: 'α = β = γ = 90°',
    count: 4,
    defaultParams: { a: 0.92, b: 1.28, c: 1.62, alpha: 90, beta: 90, gamma: 90 },
    constraints: { lengthMode: 'all-free', angleMode: 'all-90' },
  },
  {
    id: 'rhombohedral',
    systemIndex: 4,
    name: 'Rhombohedral',
    axesRuleText: 'a = b = c',
    anglesRuleText: 'α = β = γ ≠ 90°',
    count: 1,
    defaultParams: { a: 1.24, b: 1.24, c: 1.24, alpha: 72, beta: 72, gamma: 72 },
    constraints: { lengthMode: 'all-equal', angleMode: 'all-equal-not-90' },
  },
  {
    id: 'hexagonal',
    systemIndex: 5,
    name: 'Hexagonal',
    axesRuleText: 'a = b ≠ c',
    anglesRuleText: 'α = β = 90°, γ = 120°',
    count: 1,
    defaultParams: { a: 1.08, b: 1.08, c: 1.62, alpha: 90, beta: 90, gamma: 120 },
    constraints: { lengthMode: 'a-eq-b', angleMode: 'hexagonal' },
  },
  {
    id: 'monoclinic',
    systemIndex: 6,
    name: 'Monoclinic',
    axesRuleText: 'a ≠ b ≠ c',
    anglesRuleText: 'α = γ = 90° ≠ β',
    count: 2,
    defaultParams: { a: 1.02, b: 1.32, c: 1.52, alpha: 90, beta: 112, gamma: 90 },
    constraints: { lengthMode: 'all-free', angleMode: 'beta-only' },
  },
  {
    id: 'triclinic',
    systemIndex: 7,
    name: 'Triclinic',
    axesRuleText: 'a ≠ b ≠ c',
    anglesRuleText: 'α ≠ β ≠ γ ≠ 90°',
    count: 1,
    defaultParams: { a: 1.06, b: 1.36, c: 1.54, alpha: 76, beta: 106, gamma: 114 },
    constraints: { lengthMode: 'all-free', angleMode: 'all-free' },
  },
];

export const BRAVAIS_LATTICES: BravaisLattice[] = [
  // 1. Cubic (3)
  {
    index: 1,
    id: 'cubic-sc',
    systemId: 'cubic',
    shortLabel: 'SC',
    fullTitle: 'Cubic — SC',
    centering: 'simple',
    centeringLabel: 'Simple (Primitive)',
  },
  {
    index: 2,
    id: 'cubic-bcc',
    systemId: 'cubic',
    shortLabel: 'BCC',
    fullTitle: 'Cubic — BCC',
    centering: 'body',
    centeringLabel: 'Body-Centred',
  },
  {
    index: 3,
    id: 'cubic-fcc',
    systemId: 'cubic',
    shortLabel: 'FCC',
    fullTitle: 'Cubic — FCC',
    centering: 'face',
    centeringLabel: 'Face-Centred',
  },

  // 2. Tetragonal (2)
  {
    index: 4,
    id: 'tetragonal-sc',
    systemId: 'tetragonal',
    shortLabel: 'SC',
    fullTitle: 'Tetragonal — SC',
    centering: 'simple',
    centeringLabel: 'Simple (Primitive)',
  },
  {
    index: 5,
    id: 'tetragonal-bcc',
    systemId: 'tetragonal',
    shortLabel: 'BCC',
    fullTitle: 'Tetragonal — BCC',
    centering: 'body',
    centeringLabel: 'Body-Centred',
  },

  // 3. Orthorhombic (4)
  {
    index: 6,
    id: 'orthorhombic-sc',
    systemId: 'orthorhombic',
    shortLabel: 'SC',
    fullTitle: 'Orthorhombic — SC',
    centering: 'simple',
    centeringLabel: 'Simple (Primitive)',
  },
  {
    index: 7,
    id: 'orthorhombic-bcc',
    systemId: 'orthorhombic',
    shortLabel: 'BCC',
    fullTitle: 'Orthorhombic — BCC',
    centering: 'body',
    centeringLabel: 'Body-Centred',
  },
  {
    index: 8,
    id: 'orthorhombic-fcc',
    systemId: 'orthorhombic',
    shortLabel: 'FCC',
    fullTitle: 'Orthorhombic — FCC',
    centering: 'face',
    centeringLabel: 'Face-Centred',
  },
  {
    index: 9,
    id: 'orthorhombic-end',
    systemId: 'orthorhombic',
    shortLabel: 'End-centred',
    fullTitle: 'Orthorhombic — End-centred',
    centering: 'end',
    centeringLabel: 'End-Centred (C-centred)',
  },

  // 4. Rhombohedral (1)
  {
    index: 10,
    id: 'rhombohedral-simple',
    systemId: 'rhombohedral',
    shortLabel: 'Simple',
    fullTitle: 'Rhombohedral — Simple',
    centering: 'simple',
    centeringLabel: 'Simple (Primitive)',
  },

  // 5. Hexagonal (1)
  {
    index: 11,
    id: 'hexagonal-simple',
    systemId: 'hexagonal',
    shortLabel: 'Simple',
    fullTitle: 'Hexagonal — Simple',
    centering: 'simple',
    centeringLabel: 'Simple (Primitive)',
  },

  // 6. Monoclinic (2)
  {
    index: 12,
    id: 'monoclinic-simple',
    systemId: 'monoclinic',
    shortLabel: 'Simple',
    fullTitle: 'Monoclinic — Simple',
    centering: 'simple',
    centeringLabel: 'Simple (Primitive)',
  },
  {
    index: 13,
    id: 'monoclinic-end',
    systemId: 'monoclinic',
    shortLabel: 'End-centred',
    fullTitle: 'Monoclinic — End-centred',
    centering: 'end',
    centeringLabel: 'End-Centred (C-centred)',
  },

  // 7. Triclinic (1)
  {
    index: 14,
    id: 'triclinic-simple',
    systemId: 'triclinic',
    shortLabel: 'Simple',
    fullTitle: 'Triclinic — Simple',
    centering: 'simple',
    centeringLabel: 'Simple (Primitive)',
  },
];

export const SYSTEM_BY_ID: Record<CrystalSystemId, CrystalSystemSpec> =
  CRYSTAL_SYSTEMS.reduce(
    (acc, sys) => {
      acc[sys.id] = sys;
      return acc;
    },
    {} as Record<CrystalSystemId, CrystalSystemSpec>,
  );

export function getLatticesBySystem(systemId: CrystalSystemId): BravaisLattice[] {
  return BRAVAIS_LATTICES.filter((l) => l.systemId === systemId);
}

/** Site visual palette — clean academic textbook colors */
export const SITE_COLORS = {
  corner: '#1E293B', // Deep carbon-slate
  body: '#C93B2B',   // Academic vermilion
  face: '#2563EB',   // Cobalt blue
  end: '#0F8B6C',    // Forest emerald
} as const;

export const AXIS_COLORS = {
  a: '#B91C1C', // Burgundy red
  b: '#15803D', // Botanical green
  c: '#1D4ED8', // Royal blue
} as const;

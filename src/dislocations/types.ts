export type DislocationId = 'edge' | 'screw' | 'mixed' | 'perfect-vs-partial';

export interface DislocationSpec {
  id: DislocationId;
  index: number; // 1..4
  shortLabel: string;
  title: string;
  summary: string;
  legendItems: Array<{
    key: string;
    label: string;
    vecKind?: 't' | 'b' | 'bp';
    color: string;
  }>;
}

export interface DislocationControlsState {
  /** Edge: Burgers circuit animation progress 0..1 */
  circuitProgress: number;
  /** Edge: animate Burgers circuit automatically */
  playCircuit: boolean;
  /** Edge: dislocation glide step 0..1 */
  edgeGlide: number;
  /** Screw: shear amplitude 0..1 (0 = perfect crystal, 1 = full screw) */
  screwShear: number;
  /** Mixed: probe angle along curved dislocation line (0° = Edge, 90° = Screw) */
  mixedAngleDeg: number;
  /** Perfect vs Imperfect mode */
  partialMode: 'perfect' | 'imperfect';
  /** Perfect vs Imperfect slip progress 0..1 */
  slipProgress: number;
}

export const DEFAULT_DISLOCATION_CONTROLS: DislocationControlsState = {
  circuitProgress: 1,
  playCircuit: false,
  edgeGlide: 0,
  screwShear: 1,
  mixedAngleDeg: 45,
  partialMode: 'imperfect',
  slipProgress: 1,
};

export const DISLOCATION_COLORS = {
  atomRegular: '#2B5B84',   // Academic steel-blue
  atomExtra: '#C2185B',     // Magenta extra half-plane (matches notes)
  atomLayerA: '#1E293B',    // Deep slate (Layer A)
  atomLayerB: '#0F8B6C',    // Emerald (Layer B)
  atomLayerC: '#D97706',    // Amber-gold (Layer C)
  tangent: '#0E7490',       // Teal dislocation line t̂
  burgers: '#C93B2B',       // Vermilion/crimson Burgers vector b⃗
  partialBurgers: '#7C3AED',// Violet partial Burgers vector b⃗_p
  circuit: '#15803D',       // Forest green Burgers circuit
  slipPlane: '#B45309',     // Warm ochre slip plane
  faultPlane: '#DC2626',    // Crimson stacking fault band
  bond: '#94A3B8',          // Light slate bonds
} as const;

export const DISLOCATION_SPECS: DislocationSpec[] = [
  {
    id: 'edge',
    index: 1,
    shortLabel: 'Edge',
    title: 'Edge Dislocation',
    summary: 'Extra half-plane of atoms inserted above the slip plane.',
    legendItems: [
      { key: 'atoms', label: 'Lattice', color: DISLOCATION_COLORS.atomRegular },
      { key: 'extra', label: 'Extra half-plane', color: DISLOCATION_COLORS.atomExtra },
      { key: 't', label: 'Line', vecKind: 't', color: DISLOCATION_COLORS.tangent },
      { key: 'b', label: 'Burgers', vecKind: 'b', color: DISLOCATION_COLORS.burgers },
      { key: 'circuit', label: 'Circuit', color: DISLOCATION_COLORS.circuit },
    ],
  },
  {
    id: 'screw',
    index: 2,
    shortLabel: 'Screw',
    title: 'Screw Dislocation',
    summary: 'Helical shear distortion parallel to the dislocation line.',
    legendItems: [
      { key: 'atoms', label: 'Helical lattice', color: DISLOCATION_COLORS.atomRegular },
      { key: 't', label: 'Line', vecKind: 't', color: DISLOCATION_COLORS.tangent },
      { key: 'b', label: 'Burgers', vecKind: 'b', color: DISLOCATION_COLORS.burgers },
      { key: 'circuit', label: 'Circuit', color: DISLOCATION_COLORS.circuit },
    ],
  },
  {
    id: 'mixed',
    index: 3,
    shortLabel: 'Mixed',
    title: 'Mixed Dislocation',
    summary: 'Curved dislocation line transitioning continuously between edge and screw segments.',
    legendItems: [
      { key: 't', label: 'Curved line', vecKind: 't', color: DISLOCATION_COLORS.tangent },
      { key: 'b', label: 'Constant', vecKind: 'b', color: DISLOCATION_COLORS.burgers },
      { key: 'slip', label: 'Slipped zone', color: DISLOCATION_COLORS.slipPlane },
    ],
  },
  {
    id: 'perfect-vs-partial',
    index: 4,
    shortLabel: 'Perfect vs. Partial',
    title: 'Perfect vs. Imperfect',
    summary: 'Full translation restores crystal periodicity; partial translation leaves a stacking fault.',
    legendItems: [
      { key: 'A', label: 'Layer A', color: DISLOCATION_COLORS.atomLayerA },
      { key: 'B', label: 'Layer B', color: DISLOCATION_COLORS.atomLayerB },
      { key: 'C', label: 'Layer C', color: DISLOCATION_COLORS.atomLayerC },
      { key: 'b', label: 'Full', vecKind: 'b', color: DISLOCATION_COLORS.burgers },
      { key: 'bp', label: 'Partial', vecKind: 'bp', color: DISLOCATION_COLORS.partialBurgers },
    ],
  },
];

export const DISLOCATION_BY_ID: Record<DislocationId, DislocationSpec> =
  DISLOCATION_SPECS.reduce(
    (acc, spec) => {
      acc[spec.id] = spec;
      return acc;
    },
    {} as Record<DislocationId, DislocationSpec>,
  );

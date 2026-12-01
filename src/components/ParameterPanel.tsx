import React from 'react';
import { RotateCcw, Lock } from 'lucide-react';
import {
  CrystalSystemId,
  LatticeParams,
  SYSTEM_BY_ID,
} from '../crystallography/lattices';
import { MathRule } from './MathRule';

interface ParameterPanelProps {
  systemId: CrystalSystemId;
  params: LatticeParams;
  supercellSize: 1 | 2 | 3;
  isModified: boolean;
  onChangeParam: (key: keyof LatticeParams, value: number) => void;
  onResetParams: () => void;
  onChangeSupercell: (size: 1 | 2 | 3) => void;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (value: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}) => (
  <label className="param-slider-row">
    <div className="param-slider-meta">
      <MathRule text={label} className="param-slider-label" />
      <span className="param-slider-readout">
        {unit === '°' ? `${value.toFixed(0)}°` : value.toFixed(2)}
      </span>
    </div>
    <input
      type="range"
      className="academic-slider"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
    />
  </label>
);

export const ParameterPanel: React.FC<ParameterPanelProps> = ({
  systemId,
  params,
  supercellSize,
  isModified,
  onChangeParam,
  onResetParams,
  onChangeSupercell,
}) => {
  const sys = SYSTEM_BY_ID[systemId];
  const { lengthMode, angleMode } = sys.constraints;

  return (
    <aside className="parameter-panel" aria-label="Lattice parameters and supercell">
      {/* Supercell tiling */}
      <div className="panel-section">
        <div className="panel-section-head">
          <span className="panel-label">Supercell Tiling</span>
        </div>
        <div className="supercell-segmented" role="group" aria-label="Supercell tiling">
          {([1, 2, 3] as const).map((n) => (
            <button
              key={n}
              type="button"
              className={`seg-btn${supercellSize === n ? ' is-active' : ''}`}
              onClick={() => onChangeSupercell(n)}
            >
              {n}×{n}×{n}
            </button>
          ))}
        </div>
      </div>

      <div className="panel-divider" />

      {/* Constrained unit-cell lengths */}
      <div className="panel-section">
        <div className="panel-section-head">
          <span className="panel-label">Cell Lengths</span>
          <button
            type="button"
            className="reset-params-btn"
            onClick={onResetParams}
            disabled={!isModified}
            title="Reset parameters to canonical textbook values"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        </div>

        <div className="sliders-stack">
          {lengthMode === 'all-equal' && (
            <SliderRow
              label="a = b = c"
              value={params.a}
              min={0.75}
              max={1.75}
              step={0.01}
              onChange={(v) => onChangeParam('a', v)}
            />
          )}

          {lengthMode === 'a-eq-b' && (
            <>
              <SliderRow
                label="a = b"
                value={params.a}
                min={0.70}
                max={1.75}
                step={0.01}
                onChange={(v) => onChangeParam('a', v)}
              />
              <SliderRow
                label="c"
                value={params.c}
                min={0.70}
                max={1.95}
                step={0.01}
                onChange={(v) => onChangeParam('c', v)}
              />
            </>
          )}

          {lengthMode === 'all-free' && (
            <>
              <SliderRow
                label="a"
                value={params.a}
                min={0.65}
                max={1.85}
                step={0.01}
                onChange={(v) => onChangeParam('a', v)}
              />
              <SliderRow
                label="b"
                value={params.b}
                min={0.65}
                max={1.85}
                step={0.01}
                onChange={(v) => onChangeParam('b', v)}
              />
              <SliderRow
                label="c"
                value={params.c}
                min={0.65}
                max={1.95}
                step={0.01}
                onChange={(v) => onChangeParam('c', v)}
              />
            </>
          )}
        </div>
      </div>

      <div className="panel-divider" />

      {/* Constrained interaxial angles */}
      <div className="panel-section">
        <div className="panel-section-head">
          <span className="panel-label">Interaxial Angles</span>
        </div>

        {angleMode === 'all-90' && (
          <div className="locked-angles-chip">
            <Lock size={12} />
            <MathRule text="α = β = γ = 90°" />
          </div>
        )}

        {angleMode === 'hexagonal' && (
          <div className="locked-angles-chip">
            <Lock size={12} />
            <MathRule text="α = β = 90°, γ = 120°" />
          </div>
        )}

        {angleMode === 'all-equal-not-90' && (
          <div className="sliders-stack">
            <SliderRow
              label="α = β = γ"
              value={params.alpha}
              min={50}
              max={112}
              step={1}
              unit="°"
              onChange={(v) => onChangeParam('alpha', v)}
            />
            {Math.abs(params.alpha - 90) < 0.5 && (
              <div className="constraint-note">
                At 90°, reduces to Cubic symmetry.
              </div>
            )}
          </div>
        )}

        {angleMode === 'beta-only' && (
          <div className="sliders-stack">
            <div className="locked-angles-chip">
              <Lock size={12} />
              <MathRule text="α = γ = 90°" />
            </div>
            <SliderRow
              label="β"
              value={params.beta}
              min={55}
              max={132}
              step={1}
              unit="°"
              onChange={(v) => onChangeParam('beta', v)}
            />
            {Math.abs(params.beta - 90) < 0.5 && (
              <div className="constraint-note">
                At 90°, reduces to Orthorhombic symmetry.
              </div>
            )}
          </div>
        )}

        {angleMode === 'all-free' && (
          <div className="sliders-stack">
            <SliderRow
              label="α"
              value={params.alpha}
              min={55}
              max={130}
              step={1}
              unit="°"
              onChange={(v) => onChangeParam('alpha', v)}
            />
            <SliderRow
              label="β"
              value={params.beta}
              min={55}
              max={130}
              step={1}
              unit="°"
              onChange={(v) => onChangeParam('beta', v)}
            />
            <SliderRow
              label="γ"
              value={params.gamma}
              min={55}
              max={130}
              step={1}
              unit="°"
              onChange={(v) => onChangeParam('gamma', v)}
            />
          </div>
        )}
      </div>
    </aside>
  );
};

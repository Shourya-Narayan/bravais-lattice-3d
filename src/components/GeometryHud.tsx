import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  AXIS_COLORS,
  BravaisLattice,
  LatticeParams,
  SITE_COLORS,
  SYSTEM_BY_ID,
} from '../crystallography/lattices';
import { MathRule } from './MathRule';

interface GeometryHudProps {
  lattice: BravaisLattice;
  params: LatticeParams;
  onStep: (delta: -1 | 1) => void;
}

export const GeometryHud: React.FC<GeometryHudProps> = ({
  lattice,
  params,
  onStep,
}) => {
  const sys = SYSTEM_BY_ID[lattice.systemId];

  const activeCenteringLegend =
    lattice.centering === 'body'
      ? { label: 'Body-centred', color: SITE_COLORS.body }
      : lattice.centering === 'face'
        ? { label: 'Face-centred', color: SITE_COLORS.face }
        : lattice.centering === 'end'
          ? { label: 'End-centred', color: SITE_COLORS.end }
          : null;

  return (
    <>
      <section className="geometry-hud" aria-label="Active lattice geometry">
        <div className="hud-top-row">
          <div className="hud-title-block">
            <span className="hud-index-tag">
              #{String(lattice.index).padStart(2, '0')} / 14
            </span>
            <h2 className="hud-lattice-title">{lattice.fullTitle}</h2>
          </div>

          <div className="hud-step-controls">
            <button
              type="button"
              className="hud-step-btn"
              onClick={() => onStep(-1)}
              title="Previous Bravais lattice (←)"
              aria-label="Previous Bravais lattice"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="hud-step-btn"
              onClick={() => onStep(1)}
              title="Next Bravais lattice (→)"
              aria-label="Next Bravais lattice"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div className="hud-rule-bar" />

        <div className="hud-constraints-grid">
          <div className="hud-rule-item">
            <span className="hud-rule-label">Axes</span>
            <MathRule text={sys.axesRuleText} className="hud-rule-formula" />
          </div>
          <div className="hud-rule-item">
            <span className="hud-rule-label">Angles</span>
            <MathRule text={sys.anglesRuleText} className="hud-rule-formula" />
          </div>
        </div>

        <div className="hud-live-values">
          <div className="hud-value-row">
            <span className="hud-val">
              <var className="math-var" style={{ color: AXIS_COLORS.a }}>a</var>
              <span className="val-eq">=</span>
              <span className="val-num">{params.a.toFixed(2)}</span>
            </span>
            <span className="hud-val">
              <var className="math-var" style={{ color: AXIS_COLORS.b }}>b</var>
              <span className="val-eq">=</span>
              <span className="val-num">{params.b.toFixed(2)}</span>
            </span>
            <span className="hud-val">
              <var className="math-var" style={{ color: AXIS_COLORS.c }}>c</var>
              <span className="val-eq">=</span>
              <span className="val-num">{params.c.toFixed(2)}</span>
            </span>
          </div>
          <div className="hud-value-row">
            <span className="hud-val">
              <var className="math-var" style={{ color: AXIS_COLORS.a }}>α</var>
              <span className="val-eq">=</span>
              <span className="val-num">{params.alpha.toFixed(0)}°</span>
            </span>
            <span className="hud-val">
              <var className="math-var" style={{ color: AXIS_COLORS.b }}>β</var>
              <span className="val-eq">=</span>
              <span className="val-num">{params.beta.toFixed(0)}°</span>
            </span>
            <span className="hud-val">
              <var className="math-var" style={{ color: AXIS_COLORS.c }}>γ</var>
              <span className="val-eq">=</span>
              <span className="val-num">{params.gamma.toFixed(0)}°</span>
            </span>
          </div>
        </div>
      </section>

      <div className="site-legend-pill" aria-label="Lattice point legend">
        <span className="legend-entry">
          <span className="legend-swatch" style={{ background: SITE_COLORS.corner }} />
          <span>Corner</span>
        </span>
        {activeCenteringLegend && (
          <span className="legend-entry">
            <span
              className="legend-swatch"
              style={{ background: activeCenteringLegend.color }}
            />
            <span>{activeCenteringLegend.label}</span>
          </span>
        )}
      </div>
    </>
  );
};

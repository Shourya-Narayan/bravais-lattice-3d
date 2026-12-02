import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  DISLOCATION_BY_ID,
  DislocationControlsState,
  DislocationId,
} from '../dislocations/types';
import { HatT, VecB } from './MathVec';

interface DislocationHudProps {
  dislocationId: DislocationId;
  controls: DislocationControlsState;
  onStep: (delta: -1 | 1) => void;
}

export const DislocationRelationFormula: React.FC<{ id: DislocationId }> = ({
  id,
}) => {
  if (id === 'edge') {
    return (
      <span className="math-serif">
        <HatT /> ⊥ <VecB />
      </span>
    );
  }
  if (id === 'screw') {
    return (
      <span className="math-serif">
        <HatT /> ∥ <VecB />
      </span>
    );
  }
  if (id === 'mixed') {
    return (
      <span className="math-serif">
        <VecB /> ⊥ <HatT /> ↔ <VecB /> ∥ <HatT />
      </span>
    );
  }
  return (
    <span className="math-serif">
      |<VecB sub="p" />| &lt; |<VecB />|
    </span>
  );
};

export const DislocationHud: React.FC<DislocationHudProps> = ({
  dislocationId,
  controls,
  onStep,
}) => {
  const spec = DISLOCATION_BY_ID[dislocationId];

  const mixedTheta = 90 - controls.mixedAngleDeg;
  const edgePct = Math.round(Math.sin((mixedTheta * Math.PI) / 180) * 100);
  const screwPct = Math.round(Math.cos((mixedTheta * Math.PI) / 180) * 100);

  const isFault =
    controls.partialMode === 'imperfect' && controls.slipProgress > 0.65;

  return (
    <section
      className="geometry-hud dislocation-hud"
      aria-label="Active dislocation summary"
    >
      <div className="hud-top-row">
        <div className="hud-title-block">
          <span className="hud-index-tag">
            #{String(spec.index).padStart(2, '0')} / 04 · 1-D Defect
          </span>
          <h2 className="hud-lattice-title">{spec.title}</h2>
        </div>

        <div className="hud-step-controls">
          <button
            type="button"
            className="hud-step-btn"
            onClick={() => onStep(-1)}
            title="Previous dislocation (←)"
            aria-label="Previous dislocation"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            className="hud-step-btn"
            onClick={() => onStep(1)}
            title="Next dislocation (→)"
            aria-label="Next dislocation"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="hud-rule-bar" />

      <div className="hud-constraints-grid">
        <div className="hud-rule-item">
          <span className="hud-rule-label">Relation</span>
          <span className="hud-rule-formula">
            <DislocationRelationFormula id={dislocationId} />
          </span>
        </div>
      </div>

      <p className="disloc-hud-summary">{spec.summary}</p>

      {dislocationId === 'mixed' && (
        <div className="disloc-live-strip">
          <div className="disloc-kv">
            <span>
              Angle (<HatT />, <VecB />)
            </span>
            <strong>{mixedTheta.toFixed(0)}°</strong>
          </div>
          <div className="disloc-kv">
            <span>Edge / Screw</span>
            <strong>
              {edgePct}% / {screwPct}%
            </strong>
          </div>
        </div>
      )}

      {dislocationId === 'perfect-vs-partial' && (
        <div className="disloc-live-strip">
          <div className="disloc-kv">
            <span>Stacking</span>
            <strong className={isFault ? 'is-fault-text' : ''}>
              {isFault ? 'A B | A B (Fault)' : 'A B | C A (FCC)'}
            </strong>
          </div>
          <div className="disloc-kv">
            <span>Vector length</span>
            <strong>
              {controls.partialMode === 'imperfect' ? '0.58' : '1.00'} |<VecB />|
            </strong>
          </div>
        </div>
      )}

      <div className="hud-inline-legend" aria-label="Dislocation color legend">
        {spec.legendItems.map((item) => (
          <span key={item.key} className="legend-entry">
            <span className="legend-swatch" style={{ background: item.color }} />
            <span>
              {item.label}
              {item.vecKind === 't' && (
                <>
                  {' '}
                  <HatT />
                </>
              )}
              {item.vecKind === 'b' && (
                <>
                  {' '}
                  <VecB />
                </>
              )}
              {item.vecKind === 'bp' && (
                <>
                  {' '}
                  <VecB sub="p" />
                </>
              )}
            </span>
          </span>
        ))}
      </div>
    </section>
  );
};

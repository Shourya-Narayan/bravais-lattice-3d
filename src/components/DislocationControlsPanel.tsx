import React from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';
import {
  DislocationControlsState,
  DislocationId,
} from '../dislocations/types';
import { HatT, VecB } from './MathVec';

interface DislocationControlsPanelProps {
  dislocationId: DislocationId;
  controls: DislocationControlsState;
  onUpdate: (patch: Partial<DislocationControlsState>) => void;
  onReset: () => void;
}

export const DislocationControlsPanel: React.FC<DislocationControlsPanelProps> = ({
  dislocationId,
  controls,
  onUpdate,
  onReset,
}) => {
  return (
    <aside className="parameter-panel" aria-label="Dislocation interactive controls">
      <div className="panel-section">
        <div className="panel-section-head">
          <span className="panel-label">Interactive Controls</span>
          <button
            type="button"
            className="reset-params-btn"
            onClick={onReset}
            title="Reset controls to default"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        </div>

        {dislocationId === 'edge' && (
          <div className="sliders-stack">
            <label className="param-slider-row">
              <div className="param-slider-meta">
                <span className="param-slider-label">Burgers Circuit</span>
                <span className="param-slider-readout">
                  {Math.round(controls.circuitProgress * 100)}%
                </span>
              </div>
              <input
                type="range"
                className="academic-slider"
                min={0}
                max={1}
                step={0.01}
                value={controls.circuitProgress}
                onChange={(e) =>
                  onUpdate({
                    circuitProgress: parseFloat(e.target.value),
                    playCircuit: false,
                  })
                }
              />
            </label>

            <button
              type="button"
              className={`action-pill-btn${controls.playCircuit ? ' is-active' : ''}`}
              onClick={() =>
                onUpdate({
                  playCircuit: !controls.playCircuit,
                  circuitProgress:
                    !controls.playCircuit && controls.circuitProgress >= 0.99
                      ? 0
                      : controls.circuitProgress,
                })
              }
            >
              {controls.playCircuit ? <Pause size={13} /> : <Play size={13} />}
              <span>
                {controls.playCircuit ? 'Pause Circuit' : 'Trace Burgers Circuit'}
              </span>
            </button>

            <div className="panel-divider" />

            <label className="param-slider-row">
              <div className="param-slider-meta">
                <span className="param-slider-label">Slip / Glide Step</span>
                <span className="param-slider-readout">
                  {(controls.edgeGlide * 100).toFixed(0)}%
                </span>
              </div>
              <input
                type="range"
                className="academic-slider"
                min={0}
                max={1}
                step={0.01}
                value={controls.edgeGlide}
                onChange={(e) =>
                  onUpdate({ edgeGlide: parseFloat(e.target.value) })
                }
              />
            </label>
          </div>
        )}

        {dislocationId === 'screw' && (
          <div className="sliders-stack">
            <label className="param-slider-row">
              <div className="param-slider-meta">
                <span className="param-slider-label">
                  Helical Shear (<VecB />)
                </span>
                <span className="param-slider-readout">
                  {controls.screwShear.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                className="academic-slider"
                min={0}
                max={1}
                step={0.01}
                value={controls.screwShear}
                onChange={(e) =>
                  onUpdate({ screwShear: parseFloat(e.target.value) })
                }
              />
            </label>
            <p className="constraint-note">
              Slide from 0 (perfect crystal) to 1 to watch the atomic planes twist into a continuous helical ramp parallel to <HatT />.
            </p>
          </div>
        )}

        {dislocationId === 'mixed' && (
          <div className="sliders-stack">
            <label className="param-slider-row">
              <div className="param-slider-meta">
                <span className="param-slider-label">Position Along Line</span>
                <span className="param-slider-readout">
                  {controls.mixedAngleDeg.toFixed(0)}°
                </span>
              </div>
              <input
                type="range"
                className="academic-slider"
                min={0}
                max={90}
                step={1}
                value={controls.mixedAngleDeg}
                onChange={(e) =>
                  onUpdate({ mixedAngleDeg: parseFloat(e.target.value) })
                }
              />
            </label>

            <div className="supercell-segmented">
              <button
                type="button"
                className={`seg-btn${controls.mixedAngleDeg <= 5 ? ' is-active' : ''}`}
                onClick={() => onUpdate({ mixedAngleDeg: 0 })}
              >
                Edge
              </button>
              <button
                type="button"
                className={`seg-btn${controls.mixedAngleDeg > 5 && controls.mixedAngleDeg < 85 ? ' is-active' : ''}`}
                onClick={() => onUpdate({ mixedAngleDeg: 45 })}
              >
                Mixed
              </button>
              <button
                type="button"
                className={`seg-btn${controls.mixedAngleDeg >= 85 ? ' is-active' : ''}`}
                onClick={() => onUpdate({ mixedAngleDeg: 90 })}
              >
                Screw
              </button>
            </div>

            <p className="constraint-note">
              Notice <VecB /> stays constant along the curved line while <HatT /> rotates from perpendicular (Edge) to parallel (Screw).
            </p>
          </div>
        )}

        {dislocationId === 'perfect-vs-partial' && (
          <div className="sliders-stack">
            <div className="supercell-segmented two-col">
              <button
                type="button"
                className={`seg-btn${controls.partialMode === 'perfect' ? ' is-active' : ''}`}
                onClick={() => onUpdate({ partialMode: 'perfect', slipProgress: 1 })}
              >
                Perfect (<VecB />)
              </button>
              <button
                type="button"
                className={`seg-btn${controls.partialMode === 'imperfect' ? ' is-active' : ''}`}
                onClick={() => onUpdate({ partialMode: 'imperfect', slipProgress: 1 })}
              >
                Partial (<VecB sub="p" />)
              </button>
            </div>

            <label className="param-slider-row">
              <div className="param-slider-meta">
                <span className="param-slider-label">Upper Layer Slip</span>
                <span className="param-slider-readout">
                  {Math.round(controls.slipProgress * 100)}%
                </span>
              </div>
              <input
                type="range"
                className="academic-slider"
                min={0}
                max={1}
                step={0.01}
                value={controls.slipProgress}
                onChange={(e) =>
                  onUpdate({ slipProgress: parseFloat(e.target.value) })
                }
              />
            </label>

            <p className="constraint-note">
              {controls.partialMode === 'perfect' ? (
                <>
                  Full vector <VecB /> translates C → C, restoring FCC A B | C A periodicity with a clean surface step.
                </>
              ) : (
                <>
                  Shorter partial <VecB sub="p" /> drops top atoms into the A-valley, leaving an A B | A B stacking fault.
                </>
              )}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};

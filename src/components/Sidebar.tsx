import React from 'react';
import { LayoutGrid, Box } from 'lucide-react';
import {
  BRAVAIS_LATTICES,
  BravaisLattice,
  CRYSTAL_SYSTEMS,
} from '../crystallography/lattices';
import { MathRule } from './MathRule';

interface SidebarProps {
  activeLattice: BravaisLattice;
  viewMode: 'studio' | 'gallery';
  onSelectLattice: (lattice: BravaisLattice) => void;
  onToggleViewMode: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeLattice,
  viewMode,
  onSelectLattice,
  onToggleViewMode,
}) => {
  return (
    <aside className="sidebar" aria-label="Crystal systems and Bravais lattices">
      <header className="sidebar-header">
        <div className="brand-block">
          <div className="brand-kicker">3D Crystallography</div>
          <h1 className="brand-title">Bravais Lattices</h1>
          <p className="brand-sub">7 Crystal Systems · 14 Cases</p>
        </div>

        <button
          type="button"
          className={`gallery-toggle-btn${viewMode === 'gallery' ? ' is-active' : ''}`}
          onClick={onToggleViewMode}
        >
          {viewMode === 'gallery' ? (
            <>
              <Box size={15} strokeWidth={1.85} />
              <span>Studio View</span>
            </>
          ) : (
            <>
              <LayoutGrid size={15} strokeWidth={1.85} />
              <span>All 14 Overview</span>
            </>
          )}
        </button>
      </header>

      <nav className="systems-nav">
        {CRYSTAL_SYSTEMS.map((sys) => {
          const items = BRAVAIS_LATTICES.filter((l) => l.systemId === sys.id);
          const isSystemActive = activeLattice.systemId === sys.id;
          return (
            <div
              key={sys.id}
              className={`system-section${isSystemActive ? ' is-current-system' : ''}`}
            >
              <div className="system-row-head">
                <div className="system-name-wrap">
                  <span className="system-num">{sys.systemIndex}</span>
                  <span className="system-name">{sys.name}</span>
                </div>
                <span className="system-count" title={`${sys.count} Bravais lattices`}>
                  {sys.count}
                </span>
              </div>

              <div className="system-mini-rules">
                <MathRule text={sys.axesRuleText} />
                <span className="mini-dot">·</span>
                <MathRule text={sys.anglesRuleText} />
              </div>

              <div className="lattice-pill-list">
                {items.map((lat) => {
                  const isActive = lat.id === activeLattice.id;
                  return (
                    <button
                      key={lat.id}
                      type="button"
                      className={`lattice-item${isActive ? ' is-active' : ''}`}
                      onClick={() => onSelectLattice(lat)}
                      aria-current={isActive ? 'page' : undefined}
                    >
                      <span className="lattice-idx">{lat.index}.</span>
                      <span className="lattice-label">{lat.shortLabel}</span>
                      <span
                        className={`site-dot site-dot-${lat.centering}`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <footer className="sidebar-footer">
        <span className="kbd-hint">
          <kbd>←</kbd> <kbd>→</kbd> step 1–14
        </span>
        <span className="kbd-hint">
          <kbd>G</kbd> gallery
        </span>
      </footer>
    </aside>
  );
};

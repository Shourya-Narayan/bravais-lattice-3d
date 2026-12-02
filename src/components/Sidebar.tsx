import React from 'react';
import { LayoutGrid, Box } from 'lucide-react';
import {
  BRAVAIS_LATTICES,
  BravaisLattice,
  CRYSTAL_SYSTEMS,
} from '../crystallography/lattices';
import {
  DISLOCATION_SPECS,
  DislocationId,
} from '../dislocations/types';
import { MathRule } from './MathRule';
import { DislocationRelationFormula } from './DislocationHud';

export type AppSection = 'bravais' | 'dislocations';

interface SidebarProps {
  section: AppSection;
  onChangeSection: (section: AppSection) => void;
  activeLattice: BravaisLattice;
  viewMode: 'studio' | 'gallery';
  onSelectLattice: (lattice: BravaisLattice) => void;
  onToggleViewMode: () => void;
  activeDislocationId: DislocationId;
  onSelectDislocation: (id: DislocationId) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  section,
  onChangeSection,
  activeLattice,
  viewMode,
  onSelectLattice,
  onToggleViewMode,
  activeDislocationId,
  onSelectDislocation,
}) => {
  return (
    <aside className="sidebar" aria-label="Crystallography navigation">
      <header className="sidebar-header">
        <div className="brand-block">
          <div className="brand-kicker">3D Crystallography</div>
          <h1 className="brand-title">
            {section === 'bravais' ? 'Bravais Lattices' : 'Line Defects'}
          </h1>
          <p className="brand-sub">
            {section === 'bravais'
              ? '7 Crystal Systems · 14 Cases'
              : 'Dislocations & Burgers Vector'}
          </p>
        </div>

        <div className="section-switcher" role="tablist" aria-label="Study topic">
          <button
            type="button"
            role="tab"
            aria-selected={section === 'bravais'}
            className={`section-tab${section === 'bravais' ? ' is-active' : ''}`}
            onClick={() => onChangeSection('bravais')}
          >
            Bravais (14)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'dislocations'}
            className={`section-tab${section === 'dislocations' ? ' is-active' : ''}`}
            onClick={() => onChangeSection('dislocations')}
          >
            Dislocations (4)
          </button>
        </div>

        {section === 'bravais' && (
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
        )}
      </header>

      {section === 'bravais' ? (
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
      ) : (
        <nav className="systems-nav dislocations-nav">
          {DISLOCATION_SPECS.map((spec) => {
            const isActive = spec.id === activeDislocationId;
            return (
              <button
                key={spec.id}
                type="button"
                className={`disloc-nav-card${isActive ? ' is-active' : ''}`}
                onClick={() => onSelectDislocation(spec.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <div className="disloc-nav-top">
                  <span className="disloc-nav-title">
                    {spec.index}. {spec.title}
                  </span>
                  <span className="disloc-nav-rel">
                    <DislocationRelationFormula id={spec.id} />
                  </span>
                </div>
                <p className="disloc-nav-desc">{spec.summary}</p>
              </button>
            );
          })}
        </nav>
      )}

      <footer className="sidebar-footer">
        <span className="kbd-hint">
          <kbd>←</kbd> <kbd>→</kbd> step {section === 'bravais' ? '1–14' : '1–4'}
        </span>
        {section === 'bravais' ? (
          <span className="kbd-hint">
            <kbd>G</kbd> gallery
          </span>
        ) : (
          <span className="kbd-hint">Drag to orbit 3D</span>
        )}
      </footer>
    </aside>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BRAVAIS_LATTICES,
  BravaisLattice,
  CRYSTAL_SYSTEMS,
  CrystalSystemId,
  LatticeParams,
  SYSTEM_BY_ID,
} from './crystallography/lattices';
import { applySystemConstraint } from './crystallography/geometry';
import { CameraCommand, CameraPreset, StudioViewport } from './three/StudioViewport';
import { Sidebar } from './components/Sidebar';
import { GeometryHud } from './components/GeometryHud';
import { ParameterPanel } from './components/ParameterPanel';
import { ViewportToolbar } from './components/ViewportToolbar';
import { OverviewGallery } from './components/OverviewGallery';

function createInitialParamsMap(): Record<CrystalSystemId, LatticeParams> {
  return CRYSTAL_SYSTEMS.reduce(
    (acc, sys) => {
      acc[sys.id] = { ...sys.defaultParams };
      return acc;
    },
    {} as Record<CrystalSystemId, LatticeParams>,
  );
}

function paramsEqual(a: LatticeParams, b: LatticeParams): boolean {
  return (
    Math.abs(a.a - b.a) < 1e-4 &&
    Math.abs(a.b - b.b) < 1e-4 &&
    Math.abs(a.c - b.c) < 1e-4 &&
    Math.abs(a.alpha - b.alpha) < 1e-4 &&
    Math.abs(a.beta - b.beta) < 1e-4 &&
    Math.abs(a.gamma - b.gamma) < 1e-4
  );
}

export const App: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState<number>(0); // 0..13 -> #1..#14
  const [viewMode, setViewMode] = useState<'studio' | 'gallery'>('studio');
  const [paramsBySystem, setParamsBySystem] = useState<
    Record<CrystalSystemId, LatticeParams>
  >(createInitialParamsMap);
  const [supercellSize, setSupercellSize] = useState<1 | 2 | 3>(1);
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [cameraCommand, setCameraCommand] = useState<CameraCommand>({
    preset: 'isometric',
    seq: 0,
  });

  const activeLattice = BRAVAIS_LATTICES[activeIndex];
  const activeSystem = SYSTEM_BY_ID[activeLattice.systemId];
  const activeParams = paramsBySystem[activeLattice.systemId];

  const isModified = useMemo(
    () => !paramsEqual(activeParams, activeSystem.defaultParams),
    [activeParams, activeSystem.defaultParams],
  );

  const handleSelectLattice = useCallback((lattice: BravaisLattice) => {
    const idx = BRAVAIS_LATTICES.findIndex((l) => l.id === lattice.id);
    if (idx !== -1) {
      setActiveIndex(idx);
      setViewMode('studio');
    }
  }, []);

  const handleStep = useCallback((delta: -1 | 1) => {
    setActiveIndex(
      (prev) => (prev + delta + BRAVAIS_LATTICES.length) % BRAVAIS_LATTICES.length,
    );
  }, []);

  const handleChangeParam = useCallback(
    (key: keyof LatticeParams, value: number) => {
      const sysId = activeLattice.systemId;
      setParamsBySystem((prev) => ({
        ...prev,
        [sysId]: applySystemConstraint(sysId, prev[sysId], key, value),
      }));
    },
    [activeLattice.systemId],
  );

  const handleResetParams = useCallback(() => {
    const sysId = activeLattice.systemId;
    setParamsBySystem((prev) => ({
      ...prev,
      [sysId]: { ...SYSTEM_BY_ID[sysId].defaultParams },
    }));
  }, [activeLattice.systemId]);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraCommand((prev) => ({ preset, seq: prev.seq + 1 }));
  }, []);

  // Keyboard shortcuts: Left/Right step 1-14, G toggles gallery, Esc returns to studio
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStep(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStep(-1);
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setViewMode((prev) => (prev === 'studio' ? 'gallery' : 'studio'));
      } else if (e.key === 'Escape' && viewMode === 'gallery') {
        e.preventDefault();
        setViewMode('studio');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStep, viewMode]);

  return (
    <div className="app-shell">
      <Sidebar
        activeLattice={activeLattice}
        viewMode={viewMode}
        onSelectLattice={handleSelectLattice}
        onToggleViewMode={() =>
          setViewMode((prev) => (prev === 'studio' ? 'gallery' : 'studio'))
        }
      />

      <main className="main-stage">
        {/* Keep StudioViewport mounted when switching to gallery for instant zero-flicker return */}
        <div
          className={`studio-stage${viewMode === 'gallery' ? ' is-hidden' : ''}`}
          aria-hidden={viewMode === 'gallery'}
        >
          <StudioViewport
            params={activeParams}
            centering={activeLattice.centering}
            supercellSize={supercellSize}
            autoRotate={autoRotate}
            cameraCommand={cameraCommand}
          />

          <GeometryHud
            lattice={activeLattice}
            params={activeParams}
            onStep={handleStep}
          />

          <ParameterPanel
            systemId={activeLattice.systemId}
            params={activeParams}
            supercellSize={supercellSize}
            isModified={isModified}
            onChangeParam={handleChangeParam}
            onResetParams={handleResetParams}
            onChangeSupercell={setSupercellSize}
          />

          <ViewportToolbar
            autoRotate={autoRotate}
            onCameraPreset={handleCameraPreset}
            onToggleAutoRotate={() => setAutoRotate((prev) => !prev)}
          />
        </div>

        {viewMode === 'gallery' && (
          <OverviewGallery
            activeLatticeId={activeLattice.id}
            onSelectLattice={handleSelectLattice}
            onClose={() => setViewMode('studio')}
          />
        )}
      </main>
    </div>
  );
};

export default App;

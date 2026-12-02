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
import {
  DEFAULT_DISLOCATION_CONTROLS,
  DISLOCATION_SPECS,
  DislocationControlsState,
  DislocationId,
} from './dislocations/types';
import { DislocationViewport } from './dislocations/DislocationViewport';
import { CameraCommand, CameraPreset, StudioViewport } from './three/StudioViewport';
import { AppSection, Sidebar } from './components/Sidebar';
import { GeometryHud } from './components/GeometryHud';
import { ParameterPanel } from './components/ParameterPanel';
import { ViewportToolbar } from './components/ViewportToolbar';
import { OverviewGallery } from './components/OverviewGallery';
import { DislocationHud } from './components/DislocationHud';
import { DislocationControlsPanel } from './components/DislocationControlsPanel';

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
  const [section, setSection] = useState<AppSection>('bravais');

  // Bravais Lattices state
  const [activeIndex, setActiveIndex] = useState<number>(0); // 0..13 -> #1..#14
  const [viewMode, setViewMode] = useState<'studio' | 'gallery'>('studio');
  const [paramsBySystem, setParamsBySystem] = useState<
    Record<CrystalSystemId, LatticeParams>
  >(createInitialParamsMap);
  const [supercellSize, setSupercellSize] = useState<1 | 2 | 3>(1);

  // Dislocations state
  const [activeDislocationId, setActiveDislocationId] =
    useState<DislocationId>('edge');
  const [dislocControls, setDislocControls] = useState<DislocationControlsState>(
    DEFAULT_DISLOCATION_CONTROLS,
  );

  // Shared viewport toolbar state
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

  // Smooth animated Burgers circuit playback when active in Edge Dislocation mode
  useEffect(() => {
    if (section !== 'dislocations' || activeDislocationId !== 'edge' || !dislocControls.playCircuit) {
      return;
    }
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setDislocControls((prev) => {
        if (!prev.playCircuit) return prev;
        const next = prev.circuitProgress + dt * 0.36;
        if (next >= 1) {
          return { ...prev, circuitProgress: 1, playCircuit: false };
        }
        return { ...prev, circuitProgress: next };
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [section, activeDislocationId, dislocControls.playCircuit]);

  const handleSelectLattice = useCallback((lattice: BravaisLattice) => {
    const idx = BRAVAIS_LATTICES.findIndex((l) => l.id === lattice.id);
    if (idx !== -1) {
      setActiveIndex(idx);
      setSection('bravais');
      setViewMode('studio');
    }
  }, []);

  const handleStepLattice = useCallback((delta: -1 | 1) => {
    setActiveIndex(
      (prev) => (prev + delta + BRAVAIS_LATTICES.length) % BRAVAIS_LATTICES.length,
    );
  }, []);

  const handleStepDislocation = useCallback((delta: -1 | 1) => {
    setActiveDislocationId((prev) => {
      const idx = DISLOCATION_SPECS.findIndex((s) => s.id === prev);
      const next = (idx + delta + DISLOCATION_SPECS.length) % DISLOCATION_SPECS.length;
      return DISLOCATION_SPECS[next].id;
    });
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

  const handleUpdateDislocControls = useCallback(
    (patch: Partial<DislocationControlsState>) => {
      setDislocControls((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const handleResetDislocControls = useCallback(() => {
    setDislocControls({ ...DEFAULT_DISLOCATION_CONTROLS });
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraCommand((prev) => ({ preset, seq: prev.seq + 1 }));
  }, []);

  // Keyboard shortcuts: Left/Right steps active module, G toggles Bravais gallery
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (section === 'bravais') handleStepLattice(1);
        else handleStepDislocation(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (section === 'bravais') handleStepLattice(-1);
        else handleStepDislocation(-1);
      } else if ((e.key === 'g' || e.key === 'G') && section === 'bravais') {
        e.preventDefault();
        setViewMode((prev) => (prev === 'studio' ? 'gallery' : 'studio'));
      } else if (e.key === 'Escape' && section === 'bravais' && viewMode === 'gallery') {
        e.preventDefault();
        setViewMode('studio');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStepLattice, handleStepDislocation, section, viewMode]);

  return (
    <div className="app-shell">
      <Sidebar
        section={section}
        onChangeSection={setSection}
        activeLattice={activeLattice}
        viewMode={viewMode}
        onSelectLattice={handleSelectLattice}
        onToggleViewMode={() =>
          setViewMode((prev) => (prev === 'studio' ? 'gallery' : 'studio'))
        }
        activeDislocationId={activeDislocationId}
        onSelectDislocation={setActiveDislocationId}
      />

      <main className="main-stage">
        {section === 'bravais' ? (
          <>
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
                onStep={handleStepLattice}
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
          </>
        ) : (
          <div className="studio-stage">
            <DislocationViewport
              dislocationId={activeDislocationId}
              controlsState={dislocControls}
              autoRotate={autoRotate}
              cameraCommand={cameraCommand}
            />

            <DislocationHud
              dislocationId={activeDislocationId}
              controls={dislocControls}
              onStep={handleStepDislocation}
            />

            <DislocationControlsPanel
              dislocationId={activeDislocationId}
              controls={dislocControls}
              onUpdate={handleUpdateDislocControls}
              onReset={handleResetDislocControls}
            />

            <ViewportToolbar
              autoRotate={autoRotate}
              onCameraPreset={handleCameraPreset}
              onToggleAutoRotate={() => setAutoRotate((prev) => !prev)}
            />
          </div>
        )}
      </main>
    </div>
  );
};

export default App;

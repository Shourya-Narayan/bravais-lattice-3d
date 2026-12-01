import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BRAVAIS_LATTICES,
  BravaisLattice,
  CRYSTAL_SYSTEMS,
  SYSTEM_BY_ID,
} from '../crystallography/lattices';
import { computeBoundingRadius, computeLatticeBasis } from '../crystallography/geometry';
import { LatticeSceneModel, setupAcademicStudioLights } from './latticeScene';
import { MathRule } from '../components/MathRule';

interface GalleryPreviewProps {
  activeLatticeId: string;
  onSelectLattice: (lattice: BravaisLattice) => void;
}

const THUMB_W = 360;
const THUMB_H = 260;
const BASE_AZIMUTH = Math.atan2(1.18, 1.24);
const BASE_ELEVATION = Math.atan2(0.76, Math.hypot(1.18, 1.24));

/**
 * Renders all 14 Bravais lattices in crisp 3D using ONE shared offscreen
 * WebGLRenderer (zero WebGL context limit issues, zero scroll jank),
 * with smooth live 3D rotation when hovering any card.
 */
export const GalleryPreview: React.FC<GalleryPreviewProps> = ({
  activeLatticeId,
  onSelectLattice,
}) => {
  const canvasMapRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const hoveredIdRef = useRef<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const scene = new THREE.Scene();
    setupAcademicStudioLights(scene);

    const camera = new THREE.PerspectiveCamera(34, THUMB_W / THUMB_H, 0.1, 50);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(THUMB_W, THUMB_H);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;

    const model = new LatticeSceneModel({ compact: true });
    scene.add(model.root);

    const renderLatticeToCard = (lattice: BravaisLattice, azimuth: number) => {
      const targetCanvas = canvasMapRef.current.get(lattice.id);
      if (!targetCanvas) return;

      const sys = SYSTEM_BY_ID[lattice.systemId];
      const params = sys.defaultParams;
      model.update(params, 1, {
        body: lattice.centering === 'body' ? 1 : 0,
        face: lattice.centering === 'face' ? 1 : 0,
        end: lattice.centering === 'end' ? 1 : 0,
      });

      const basis = computeLatticeBasis(params, 1);
      const radius = computeBoundingRadius(basis, 1);
      const dist = Math.max(3.85, radius * 3.45 + 0.45);

      const horiz = Math.cos(BASE_ELEVATION) * dist;
      camera.position.set(
        Math.sin(azimuth) * horiz,
        Math.sin(BASE_ELEVATION) * dist,
        Math.cos(azimuth) * horiz,
      );
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);

      const ctx = targetCanvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
        ctx.drawImage(
          renderer.domElement,
          0,
          0,
          targetCanvas.width,
          targetCanvas.height,
        );
      }
    };

    // Initial crisp 3D snapshot of all 14 lattices
    for (const lattice of BRAVAIS_LATTICES) {
      renderLatticeToCard(lattice, BASE_AZIMUTH);
    }

    // Live 60fps spin on whichever card is hovered
    let rafId = 0;
    let lastTime = performance.now();
    const azimuthById = new Map<string, number>();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const hId = hoveredIdRef.current;
      if (!hId) return;
      const lattice = BRAVAIS_LATTICES.find((l) => l.id === hId);
      if (!lattice) return;

      const nextAz = (azimuthById.get(hId) ?? BASE_AZIMUTH) + dt * 0.85;
      azimuthById.set(hId, nextAz);
      renderLatticeToCard(lattice, nextAz);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      model.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="gallery-systems">
      {CRYSTAL_SYSTEMS.map((sys) => {
        const lattices = BRAVAIS_LATTICES.filter((l) => l.systemId === sys.id);
        return (
          <section key={sys.id} className="gallery-system-group">
            <header className="gallery-system-header">
              <div className="gallery-system-title-row">
                <span className="system-ordinal">{sys.systemIndex}.</span>
                <h3 className="gallery-system-name">{sys.name}</h3>
                <span className="gallery-system-count">
                  {sys.count} {sys.count === 1 ? 'lattice' : 'lattices'}
                </span>
              </div>
              <div className="gallery-system-rules">
                <MathRule text={sys.axesRuleText} />
                <span className="rule-sep">·</span>
                <MathRule text={sys.anglesRuleText} />
              </div>
            </header>

            <div className="gallery-cards-grid">
              {lattices.map((lattice) => {
                const isActive = lattice.id === activeLatticeId;
                const isHovered = lattice.id === hoveredId;
                return (
                  <button
                    key={lattice.id}
                    type="button"
                    className={`gallery-card${isActive ? ' is-active' : ''}${isHovered ? ' is-hovered' : ''}`}
                    onClick={() => onSelectLattice(lattice)}
                    onMouseEnter={() => {
                      hoveredIdRef.current = lattice.id;
                      setHoveredId(lattice.id);
                    }}
                    onMouseLeave={() => {
                      if (hoveredIdRef.current === lattice.id) {
                        hoveredIdRef.current = null;
                      }
                      setHoveredId((prev) => (prev === lattice.id ? null : prev));
                    }}
                  >
                    <div className="gallery-card-canvas-wrap">
                      <canvas
                        width={THUMB_W}
                        height={THUMB_H}
                        className="gallery-card-canvas"
                        ref={(el) => {
                          if (el) {
                            canvasMapRef.current.set(lattice.id, el);
                          } else {
                            canvasMapRef.current.delete(lattice.id);
                          }
                        }}
                      />
                      <span className="gallery-card-num">#{lattice.index}</span>
                    </div>
                    <div className="gallery-card-footer">
                      <span className="gallery-card-label">
                        {lattice.index}. {lattice.shortLabel}
                      </span>
                      <span className={`centering-pill centering-${lattice.centering}`}>
                        {lattice.centering === 'simple'
                          ? 'P'
                          : lattice.centering === 'body'
                            ? 'I'
                            : lattice.centering === 'face'
                              ? 'F'
                              : 'C'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
};

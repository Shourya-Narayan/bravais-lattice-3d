import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CenteringType, LatticeParams } from '../crystallography/lattices';
import { computeBoundingRadius, computeLatticeBasis } from '../crystallography/geometry';
import { LatticeSceneModel, setupAcademicStudioLights } from './latticeScene';

export type CameraPreset = 'isometric' | 'front' | 'side' | 'top' | 'reset';

export interface CameraCommand {
  preset: CameraPreset;
  seq: number;
}

interface StudioViewportProps {
  params: LatticeParams;
  centering: CenteringType;
  supercellSize: 1 | 2 | 3;
  autoRotate: boolean;
  cameraCommand: CameraCommand;
}

const PRESET_DIRS: Record<CameraPreset, THREE.Vector3> = {
  isometric: new THREE.Vector3(1.18, 0.78, 1.24).normalize(),
  reset: new THREE.Vector3(1.18, 0.78, 1.24).normalize(),
  front: new THREE.Vector3(0.0, 0.08, 1.0).normalize(),
  side: new THREE.Vector3(1.0, 0.08, 0.0).normalize(),
  top: new THREE.Vector3(0.0, 1.0, 0.015).normalize(),
};

function idealCameraDistance(params: LatticeParams, supercellSize: number): number {
  const basis = computeLatticeBasis(params, supercellSize);
  const radius = computeBoundingRadius(basis, supercellSize);
  // Generous academic margin so the full cell + axis labels float cleanly clear of HUD cards
  return Math.max(4.9, radius * 3.9 + (supercellSize === 1 ? 0.95 : 0.65));
}

export const StudioViewport: React.FC<StudioViewportProps> = ({
  params,
  centering,
  supercellSize,
  autoRotate,
  cameraCommand,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Live reactive targets read by the 60fps animation loop without recreating WebGL
  const targetParamsRef = useRef<LatticeParams>({ ...params });
  const targetCenteringRef = useRef<CenteringType>(centering);
  const supercellRef = useRef<1 | 2 | 3>(supercellSize);
  const autoRotateRef = useRef<boolean>(autoRotate);

  // Camera transition state
  const camAnimRef = useRef<{
    active: boolean;
    startDir: THREE.Vector3;
    endDir: THREE.Vector3;
    startDist: number;
    endDist: number;
    startTarget: THREE.Vector3;
    progress: number;
  }>({
    active: false,
    startDir: PRESET_DIRS.isometric.clone(),
    endDir: PRESET_DIRS.isometric.clone(),
    startDist: 4.4,
    endDist: 4.4,
    startTarget: new THREE.Vector3(),
    progress: 1,
  });

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const prevIdealDistRef = useRef<number>(idealCameraDistance(params, supercellSize));

  useEffect(() => {
    targetParamsRef.current = { ...params };
    // Smoothly re-frame distance if switching to a noticeably larger/smaller cell
    const nextIdeal = idealCameraDistance(params, supercellRef.current);
    if (
      Math.abs(nextIdeal - prevIdealDistRef.current) > 0.35 &&
      cameraRef.current &&
      controlsRef.current
    ) {
      prevIdealDistRef.current = nextIdeal;
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      const offset = cam.position.clone().sub(ctrl.target);
      const curDist = offset.length() || nextIdeal;
      const dir = offset.normalize();
      camAnimRef.current = {
        active: true,
        startDir: dir.clone(),
        endDir: dir.clone(),
        startDist: curDist,
        endDist: nextIdeal,
        startTarget: ctrl.target.clone(),
        progress: 0,
      };
    }
  }, [params]);

  useEffect(() => {
    targetCenteringRef.current = centering;
  }, [centering]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  // Smoothly adjust distance when supercell size changes
  useEffect(() => {
    const prev = supercellRef.current;
    supercellRef.current = supercellSize;
    if (prev !== supercellSize && cameraRef.current && controlsRef.current) {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      const offset = cam.position.clone().sub(ctrl.target);
      const curDist = offset.length() || 4.2;
      const dir = offset.normalize();
      camAnimRef.current = {
        active: true,
        startDir: dir.clone(),
        endDir: dir.clone(),
        startDist: curDist,
        endDist: idealCameraDistance(targetParamsRef.current, supercellSize),
        startTarget: ctrl.target.clone(),
        progress: 0,
      };
    }
  }, [supercellSize]);

  // Trigger camera preset animation
  useEffect(() => {
    if (cameraCommand.seq === 0) return;
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;

    const offset = cam.position.clone().sub(ctrl.target);
    const curDist = offset.length() || 4.2;
    const curDir = offset.normalize();

    camAnimRef.current = {
      active: true,
      startDir: curDir,
      endDir: PRESET_DIRS[cameraCommand.preset].clone(),
      startDist: curDist,
      endDist: idealCameraDistance(targetParamsRef.current, supercellRef.current),
      startTarget: ctrl.target.clone(),
      progress: 0,
    };
  }, [cameraCommand]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    setupAcademicStudioLights(scene);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    const initDist = idealCameraDistance(targetParamsRef.current, supercellRef.current);
    camera.position.copy(PRESET_DIRS.isometric).multiplyScalar(initDist);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = true;
    controls.minDistance = 1.8;
    controls.maxDistance = 18;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.35;
    controlsRef.current = controls;

    // Cancel camera preset animation if user manually interacts
    const onControlStart = () => {
      camAnimRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    const model = new LatticeSceneModel({ compact: false });
    scene.add(model.root);

    // Current animated state for smooth morphing
    const curParams: LatticeParams = { ...targetParamsRef.current };
    const weights = {
      body: targetCenteringRef.current === 'body' ? 1 : 0,
      face: targetCenteringRef.current === 'face' ? 1 : 0,
      end: targetCenteringRef.current === 'end' ? 1 : 0,
    };

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let prevTime = performance.now();
    const qStart = new THREE.Quaternion();
    const qEnd = new THREE.Quaternion();
    const qCurr = new THREE.Quaternion();
    const forwardRef = new THREE.Vector3(0, 0, 1);
    const animDir = new THREE.Vector3();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      // 1. Smoothly morph lattice parameters
      const morphLerp = 1 - Math.exp(-10.5 * dt);
      const tp = targetParamsRef.current;
      curParams.a += (tp.a - curParams.a) * morphLerp;
      curParams.b += (tp.b - curParams.b) * morphLerp;
      curParams.c += (tp.c - curParams.c) * morphLerp;
      curParams.alpha += (tp.alpha - curParams.alpha) * morphLerp;
      curParams.beta += (tp.beta - curParams.beta) * morphLerp;
      curParams.gamma += (tp.gamma - curParams.gamma) * morphLerp;

      // 2. Smoothly scale-morph centering sites
      const weightLerp = 1 - Math.exp(-13 * dt);
      const tc = targetCenteringRef.current;
      weights.body += ((tc === 'body' ? 1 : 0) - weights.body) * weightLerp;
      weights.face += ((tc === 'face' ? 1 : 0) - weights.face) * weightLerp;
      weights.end += ((tc === 'end' ? 1 : 0) - weights.end) * weightLerp;

      model.update(curParams, supercellRef.current, weights);

      // 3. Smooth camera preset animation
      const anim = camAnimRef.current;
      if (anim.active) {
        anim.progress = Math.min(1, anim.progress + dt * 2.5);
        // Smoothstep cubic ease-out
        const ease = 1 - Math.pow(1 - anim.progress, 3);
        qStart.setFromUnitVectors(forwardRef, anim.startDir);
        qEnd.setFromUnitVectors(forwardRef, anim.endDir);
        qCurr.copy(qStart).slerp(qEnd, ease);
        animDir.copy(forwardRef).applyQuaternion(qCurr).normalize();

        const dist = anim.startDist + (anim.endDist - anim.startDist) * ease;
        controls.target.lerpVectors(anim.startTarget, new THREE.Vector3(0, 0, 0), ease);
        camera.position.copy(controls.target).addScaledVector(animDir, dist);
        camera.lookAt(controls.target);
        if (anim.progress >= 1) {
          anim.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      model.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="studio-canvas-host"
      aria-label="Interactive 3D Bravais lattice viewport"
    />
  );
};

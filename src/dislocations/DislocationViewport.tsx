import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { setupAcademicStudioLights } from '../three/latticeScene';
import { CameraCommand, CameraPreset } from '../three/StudioViewport';
import { DislocationControlsState, DislocationId } from './types';
import { DislocationSceneController } from './dislocationScene';

interface DislocationViewportProps {
  dislocationId: DislocationId;
  controlsState: DislocationControlsState;
  autoRotate: boolean;
  cameraCommand: CameraCommand;
}

const DEFAULT_CAMERA_BY_MODE: Record<
  DislocationId,
  { dir: THREE.Vector3; dist: number }
> = {
  edge: { dir: new THREE.Vector3(0.36, 0.32, 1.32).normalize(), dist: 8.4 },
  screw: { dir: new THREE.Vector3(1.12, 0.72, 1.24).normalize(), dist: 6.8 },
  mixed: { dir: new THREE.Vector3(1.15, 0.92, 1.22).normalize(), dist: 7.9 },
  'perfect-vs-partial': {
    dir: new THREE.Vector3(0.76, 0.62, 1.36).normalize(),
    dist: 7.4,
  },
};

function presetDirection(
  preset: CameraPreset,
  mode: DislocationId,
): { dir: THREE.Vector3; dist: number } {
  const base = DEFAULT_CAMERA_BY_MODE[mode];
  if (preset === 'isometric' || preset === 'reset') {
    return { dir: base.dir.clone(), dist: base.dist };
  }
  if (preset === 'front') {
    return { dir: new THREE.Vector3(0, 0.06, 1).normalize(), dist: base.dist };
  }
  if (preset === 'side') {
    return { dir: new THREE.Vector3(1, 0.08, 0).normalize(), dist: base.dist };
  }
  return { dir: new THREE.Vector3(0, 1, 0.02).normalize(), dist: base.dist };
}

export const DislocationViewport: React.FC<DislocationViewportProps> = ({
  dislocationId,
  controlsState,
  autoRotate,
  cameraCommand,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<DislocationSceneController | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const orbitRef = useRef<OrbitControls | null>(null);
  const autoRotateRef = useRef(autoRotate);

  const camAnimRef = useRef({
    active: false,
    startDir: DEFAULT_CAMERA_BY_MODE.edge.dir.clone(),
    endDir: DEFAULT_CAMERA_BY_MODE.edge.dir.clone(),
    startDist: DEFAULT_CAMERA_BY_MODE.edge.dist,
    endDist: DEFAULT_CAMERA_BY_MODE.edge.dist,
    startTarget: new THREE.Vector3(),
    progress: 1,
  });

  // Update 3D geometry whenever mode or controls change
  useEffect(() => {
    controllerRef.current?.update(dislocationId, controlsState);
  }, [dislocationId, controlsState]);

  // Smoothly frame ideal angle when switching between the 4 dislocation types
  const prevModeRef = useRef<DislocationId>(dislocationId);
  useEffect(() => {
    if (prevModeRef.current === dislocationId) return;
    prevModeRef.current = dislocationId;
    const cam = cameraRef.current;
    const ctrl = orbitRef.current;
    if (!cam || !ctrl) return;
    const target = DEFAULT_CAMERA_BY_MODE[dislocationId];
    const offset = cam.position.clone().sub(ctrl.target);
    camAnimRef.current = {
      active: true,
      startDir: offset.clone().normalize(),
      endDir: target.dir.clone(),
      startDist: offset.length() || target.dist,
      endDist: target.dist,
      startTarget: ctrl.target.clone(),
      progress: 0,
    };
  }, [dislocationId]);

  useEffect(() => {
    autoRotateRef.current = autoRotate;
    if (orbitRef.current) {
      orbitRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    if (cameraCommand.seq === 0) return;
    const cam = cameraRef.current;
    const ctrl = orbitRef.current;
    if (!cam || !ctrl) return;
    const target = presetDirection(cameraCommand.preset, dislocationId);
    const offset = cam.position.clone().sub(ctrl.target);
    camAnimRef.current = {
      active: true,
      startDir: offset.clone().normalize(),
      endDir: target.dir,
      startDist: offset.length() || target.dist,
      endDist: target.dist,
      startTarget: ctrl.target.clone(),
      progress: 0,
    };
  }, [cameraCommand, dislocationId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    setupAcademicStudioLights(scene);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;

    const initView = DEFAULT_CAMERA_BY_MODE[dislocationId];
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.copy(initView.dir).multiplyScalar(initView.dist);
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
    controls.minDistance = 2.4;
    controls.maxDistance = 16;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 1.25;
    orbitRef.current = controls;

    const onStart = () => {
      camAnimRef.current.active = false;
    };
    controls.addEventListener('start', onStart);

    const controller = new DislocationSceneController();
    controller.update(dislocationId, controlsState);
    scene.add(controller.root);
    controllerRef.current = controller;

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    ro.observe(container);

    let rafId = 0;
    let prevTime = performance.now();
    const qStart = new THREE.Quaternion();
    const qEnd = new THREE.Quaternion();
    const qCurr = new THREE.Quaternion();
    const fwd = new THREE.Vector3(0, 0, 1);
    const animDir = new THREE.Vector3();

    const loop = (now: number) => {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;

      const anim = camAnimRef.current;
      if (anim.active) {
        anim.progress = Math.min(1, anim.progress + dt * 2.5);
        const ease = 1 - Math.pow(1 - anim.progress, 3);
        qStart.setFromUnitVectors(fwd, anim.startDir);
        qEnd.setFromUnitVectors(fwd, anim.endDir);
        qCurr.copy(qStart).slerp(qEnd, ease);
        animDir.copy(fwd).applyQuaternion(qCurr).normalize();

        const dist = anim.startDist + (anim.endDist - anim.startDist) * ease;
        controls.target.lerpVectors(anim.startTarget, new THREE.Vector3(0, 0, 0), ease);
        camera.position.copy(controls.target).addScaledVector(animDir, dist);
        camera.lookAt(controls.target);
        if (anim.progress >= 1) anim.active = false;
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('start', onStart);
      controls.dispose();
      controller.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      controllerRef.current = null;
      cameraRef.current = null;
      orbitRef.current = null;
    };
    // Mount WebGL context once while in Dislocations mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={containerRef}
      className="studio-canvas-host"
      aria-label="Interactive 3D Dislocations and Burgers vector viewport"
    />
  );
};

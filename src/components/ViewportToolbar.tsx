import React from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { CameraPreset } from '../three/StudioViewport';

interface ViewportToolbarProps {
  autoRotate: boolean;
  onCameraPreset: (preset: CameraPreset) => void;
  onToggleAutoRotate: () => void;
}

const PRESETS: Array<{ id: CameraPreset; label: string; title: string }> = [
  { id: 'isometric', label: 'Iso', title: 'Isometric textbook angle' },
  { id: 'front', label: 'Front', title: 'View bc plane (along a)' },
  { id: 'side', label: 'Side', title: 'View ac plane (along b)' },
  { id: 'top', label: 'Top', title: 'View ab plane (along c)' },
];

export const ViewportToolbar: React.FC<ViewportToolbarProps> = ({
  autoRotate,
  onCameraPreset,
  onToggleAutoRotate,
}) => {
  return (
    <div className="viewport-toolbar" role="toolbar" aria-label="Camera controls">
      <div className="toolbar-group">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className="toolbar-btn"
            title={p.title}
            onClick={() => onCameraPreset(p.id)}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          className="toolbar-btn toolbar-btn-icon"
          title="Reset camera framing"
          onClick={() => onCameraPreset('reset')}
        >
          <RotateCcw size={13} />
          <span>Reset</span>
        </button>
      </div>

      <span className="toolbar-sep" aria-hidden="true" />

      <button
        type="button"
        className={`toolbar-btn toolbar-btn-icon${autoRotate ? ' is-active' : ''}`}
        onClick={onToggleAutoRotate}
        aria-pressed={autoRotate}
        title="Toggle smooth auto-rotation"
      >
        <RefreshCw size={13} className={autoRotate ? 'spin-gentle' : ''} />
        <span>Auto-rotate</span>
      </button>
    </div>
  );
};

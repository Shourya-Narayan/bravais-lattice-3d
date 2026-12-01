import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { BravaisLattice } from '../crystallography/lattices';
import { GalleryPreview } from '../three/GalleryPreview';

interface OverviewGalleryProps {
  activeLatticeId: string;
  onSelectLattice: (lattice: BravaisLattice) => void;
  onClose: () => void;
}

export const OverviewGallery: React.FC<OverviewGalleryProps> = ({
  activeLatticeId,
  onSelectLattice,
  onClose,
}) => {
  return (
    <div className="gallery-stage" role="region" aria-label="All 14 Bravais lattices gallery">
      <header className="gallery-top-bar">
        <div>
          <h2 className="gallery-heading">All 14 Bravais Lattices</h2>
          <p className="gallery-subtitle">
            Grouped by the 7 crystal systems · Hover any cell to rotate in 3D, click to inspect
          </p>
        </div>

        <button type="button" className="gallery-back-btn" onClick={onClose}>
          <ArrowLeft size={15} />
          <span>Return to Studio</span>
        </button>
      </header>

      <div className="gallery-scroll-body">
        <GalleryPreview
          activeLatticeId={activeLatticeId}
          onSelectLattice={onSelectLattice}
        />
      </div>
    </div>
  );
};

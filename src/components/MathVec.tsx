import React from 'react';

/**
 * Renders an academic textbook vector symbol (e.g. b⃗, b⃗ₚ, t̂) using pure CSS
 * overlays so it NEVER depends on Unicode combining glyphs (\u20D7) that render
 * as tofu boxes in sans-serif or monospace fonts.
 */
export const VecB: React.FC<{ sub?: string }> = ({ sub }) => (
  <span className="math-serif vec-inline">
    <span className="vec-arrow-wrap">
      <var className="math-var">b</var>
    </span>
    {sub && <sub className="vec-sub">{sub}</sub>}
  </span>
);

export const HatT: React.FC = () => (
  <span className="math-serif vec-inline">
    <span className="hat-wrap">
      <var className="math-var">t</var>
    </span>
  </span>
);

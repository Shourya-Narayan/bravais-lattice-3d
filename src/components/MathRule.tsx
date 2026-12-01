import React from 'react';

interface MathRuleProps {
  text: string;
  className?: string;
}

/**
 * Formats crystallographic equations like "a = b ≠ c" or "α = β = 90°, γ = 120°"
 * with textbook LaTeX styling: italic Latin variables (a, b, c) and upright
 * operators/numbers in STIX Two Text serif.
 */
export const MathRule: React.FC<MathRuleProps> = ({ text, className = '' }) => {
  const tokens = text.split(/(\b[abc]\b|[αβγ])/g);
  return (
    <span className={`math-serif ${className}`}>
      {tokens.map((tok, idx) => {
        if (tok === 'a' || tok === 'b' || tok === 'c' || tok === 'α' || tok === 'β' || tok === 'γ') {
          return (
            <var key={idx} className="math-var">
              {tok}
            </var>
          );
        }
        return <React.Fragment key={idx}>{tok}</React.Fragment>;
      })}
    </span>
  );
};

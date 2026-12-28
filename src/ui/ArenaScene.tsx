// A game-night arena drawn entirely in code (no photos): dark bowl, moving
// spotlights, phone flashes in the crowd, a glossy hardwood floor with court
// lines, and a ball bouncing on the court. Used behind the menu, sign-in, new
// career and team Home screens.

import { useMemo, type ReactNode } from 'react';

/** Stable pseudo-random numbers so the crowd does not jump between renders. */
function seeded(n: number) {
  let s = 1234567;
  return Array.from({ length: n }, () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  });
}

function SceneLayers() {
  const flashes = useMemo(() => {
    const r = seeded(220);
    return Array.from({ length: 55 }, (_, i) => ({
      left: `${(r[i * 4]! * 100).toFixed(2)}%`,
      top: `${(8 + r[i * 4 + 1]! * 46).toFixed(2)}%`,
      delay: `${(r[i * 4 + 2]! * 6).toFixed(2)}s`,
      size: 2 + Math.round(r[i * 4 + 3]! * 3),
    }));
  }, []);

  return (
      <div className="scene-bg" aria-hidden>
        <div className="scene-bowl" />
        <div className="scene-stands" />
        <div className="scene-crowd">
          {flashes.map((f, i) => (
            <i key={i} style={{ left: f.left, top: f.top, animationDelay: f.delay, width: f.size, height: f.size }} />
          ))}
        </div>
        <div className="scene-beam b1" />
        <div className="scene-beam b2" />
        <div className="scene-beam b3" />
        <svg className="scene-floor" viewBox="0 0 1000 420" preserveAspectRatio="none">
          <defs>
            <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#7a4a22" />
              <stop offset="0.35" stopColor="#b9783d" />
              <stop offset="1" stopColor="#d79a55" />
            </linearGradient>
            <radialGradient id="shine" cx="0.5" cy="0.15" r="0.7">
              <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#05060a" stopOpacity="0.85" />
              <stop offset="0.35" stopColor="#05060a" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* the floor in perspective */}
          <path d="M260 0 H740 L1000 420 H0 Z" fill="url(#wood)" />
          {/* planks */}
          <g stroke="#5c3415" strokeOpacity="0.35" strokeWidth="1.5">
            {Array.from({ length: 23 }, (_, i) => {
              const t = (i + 1) / 24;
              return <line key={i} x1={260 + 480 * t} y1="0" x2={1000 * t} y2="420" />;
            })}
          </g>
          {/* court lines: baseline, sidelines, paint, free-throw circle, three-point arc */}
          <g fill="none" stroke="#fff6e8" strokeWidth="5" strokeOpacity="0.9">
            <path d="M300 30 H700" />
            <path d="M300 30 L120 420 M700 30 L880 420" />
            <path d="M425 30 L398 230 H602 L575 30" />
            <ellipse cx="500" cy="230" rx="104" ry="34" />
            <path d="M330 30 C 300 260, 700 260, 670 30" />
          </g>
          <path d="M425 30 L398 230 H602 L575 30 Z" fill="#c8102e" fillOpacity="0.55" />
          <path d="M455 30 L452 52 H548 L545 30" fill="none" stroke="#fff6e8" strokeWidth="4" strokeOpacity="0.8" />
          <rect width="1000" height="420" fill="url(#shine)" />
          <rect width="1000" height="420" fill="url(#fade)" />
        </svg>
        <div className="scene-ball">
          <svg viewBox="-50 -50 100 100">
            <circle r="46" fill="#f27a1a" />
            <circle r="46" fill="url(#ballshade)" />
            <defs>
              <radialGradient id="ballshade" cx="0.35" cy="0.3" r="0.8">
                <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
                <stop offset="0.6" stopColor="#fff" stopOpacity="0" />
                <stop offset="1" stopColor="#000" stopOpacity="0.3" />
              </radialGradient>
            </defs>
            <g fill="none" stroke="#1a0d05" strokeWidth="4" strokeLinecap="round">
              <circle r="46" />
              <path d="M-46 0 H46 M0 -46 V46" />
              <path d="M-31 -34 C -13 -15, -13 15, -31 34 M31 -34 C 13 -15, 13 15, 31 34" />
            </g>
          </svg>
        </div>
        <div className="scene-ball-shadow" />
        <div className="scene-vignette" />
      </div>
  );
}

/** A full page in the arena: the scene behind, the content on top. */
export function ArenaScene({ children }: { children: ReactNode }) {
  return (
    <div className="scene">
      <SceneLayers />
      <div className="scene-content">{children}</div>
    </div>
  );
}

/** The arena behind a long page that scrolls: it stays in view while the content moves over it. */
export function ArenaBackdrop() {
  return (
    <div className="scene-sticky" aria-hidden>
      <SceneLayers />
    </div>
  );
}

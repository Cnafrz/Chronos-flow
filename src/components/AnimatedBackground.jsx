import { useMemo } from "react";

const CX = 600;
const CY = 120;

export default function AnimatedBackground() {
  // Precompute 60 horological minute ticks around the middle ring (r=290)
  const ticks = useMemo(() => {
    return Array.from({ length: 60 }, (_, i) => {
      const angle = (i * 6 * Math.PI) / 180;
      const isMajor = i % 5 === 0;
      const r1 = 290;
      const r2 = isMajor ? 276 : 283;
      return {
        i,
        isMajor,
        x1: +(CX + r1 * Math.cos(angle)).toFixed(2),
        y1: +(CY + r1 * Math.sin(angle)).toFixed(2),
        x2: +(CX + r2 * Math.cos(angle)).toFixed(2),
        y2: +(CY + r2 * Math.sin(angle)).toFixed(2),
      };
    });
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Watchmaker micro-dot matrix fading calmly toward edges */}
      <div className="cf-dot-matrix absolute inset-0" />

      {/* Rotating Swiss-horology / astrolabe hairline dial anchored top-end */}
      <svg
        viewBox="0 0 800 800"
        className="absolute -top-[140px] -end-[180px] h-[760px] w-[760px] md:h-[900px] md:w-[900px] cf-astrolabe"
        fill="none"
      >
        <defs>
          <radialGradient id="cfArcFade" cx="75%" cy="15%" r="72%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="68%" stopColor="#FFFFFF" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </radialGradient>
          <mask id="cfArcMask">
            <rect width="800" height="800" fill="url(#cfArcFade)" />
          </mask>
        </defs>

        <g mask="url(#cfArcMask)">
          {/* Static structural crosshair meridians */}
          <line x1={CX - 520} y1={CY} x2={CX + 260} y2={CY} className="cf-stroke-faint" strokeWidth="1" />
          <line x1={CX} y1={CY - 220} x2={CX} y2={CY + 520} className="cf-stroke-faint" strokeWidth="1" />
          <line
            x1={CX}
            y1={CY}
            x2={CX - 360}
            y2={CY + 360}
            className="cf-stroke-faint"
            strokeWidth="1"
            strokeDasharray="3 8"
          />

          {/* Outer slow-drifting bezel ring (clockwise) */}
          <g className="cf-ring-cw" style={{ transformOrigin: `${CX}px ${CY}px` }}>
            <circle cx={CX} cy={CY} r="440" className="cf-stroke-subtle" strokeWidth="1" strokeDasharray="2 10" />
            <circle cx={CX} cy={CY} r="395" className="cf-stroke-faint" strokeWidth="1" />
            <circle cx={CX - 395} cy={CY} r="2.2" className="cf-fill-muted" />
          </g>

          {/* Middle 60-tick calibrated horological ring (counter-clockwise) */}
          <g className="cf-ring-ccw" style={{ transformOrigin: `${CX}px ${CY}px` }}>
            <circle cx={CX} cy={CY} r="290" className="cf-stroke-default" strokeWidth="1" />
            {ticks.map((t) => (
              <line
                key={t.i}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                className={t.isMajor ? "cf-stroke-strong" : "cf-stroke-faint"}
                strokeWidth={t.isMajor ? "1.15" : "0.85"}
              />
            ))}
            {/* Active mineral-teal meridian sweep arc */}
            <path
              d={`M ${CX - 290} ${CY} A 290 290 0 0 0 ${CX - 145} ${CY + 251.15}`}
              className="cf-stroke-mint cf-breathe"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <circle cx={CX - 145} cy={CY + 251.15} r="3" className="cf-fill-mint cf-breathe" />
          </g>

          {/* Inner brass escapement ring (gentle drift) */}
          <g className="cf-ring-inner" style={{ transformOrigin: `${CX}px ${CY}px` }}>
            <circle cx={CX} cy={CY} r="175" className="cf-stroke-default" strokeWidth="1" />
            <path
              d={`M ${CX} ${CY + 175} A 175 175 0 0 1 ${CX - 151.55} ${CY + 87.5}`}
              className="cf-stroke-amber"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
            <circle cx={CX - 151.55} cy={CY + 87.5} r="2.4" className="cf-fill-amber" />
            <line
              x1={CX - 151.55}
              y1={CY + 87.5}
              x2={CX - 166}
              y2={CY + 95.8}
              className="cf-stroke-amber"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
          </g>

          {/* Innermost calm jewel ring */}
          <circle cx={CX} cy={CY} r="84" className="cf-stroke-subtle" strokeWidth="1" />
        </g>
      </svg>
    </div>
  );
}

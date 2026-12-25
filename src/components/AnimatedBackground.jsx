export default function AnimatedBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Ambient violet light blooms for glass refraction depth */}
      <div
        className="hidden dark:block absolute inset-0"
        style={{
          background: [
            "radial-gradient(62% 58% at 84% 12%, rgba(139, 92, 246, 0.24) 0%, rgba(109, 63, 224, 0.08) 40%, transparent 74%)",
            "radial-gradient(46% 42% at 6% 18%, rgba(124, 58, 237, 0.14) 0%, transparent 65%)",
            "radial-gradient(50% 45% at 32% 96%, rgba(88, 28, 135, 0.13) 0%, transparent 70%)",
          ].join(","),
        }}
      />
      <div
        className="block dark:hidden absolute inset-0"
        style={{
          background: [
            "radial-gradient(55% 50% at 86% 10%, rgba(139, 92, 246, 0.12) 0%, transparent 70%)",
            "radial-gradient(45% 40% at 8% 18%, rgba(192, 132, 252, 0.08) 0%, transparent 65%)",
          ].join(","),
        }}
      />

      {/* Refined horological astrolabe dial with layered slow orbital rotation */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
        className="relative h-full w-full"
        fill="none"
      >
        <defs>
          <radialGradient id="cf-dial-fade" cx="1580" cy="140" r="880" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#c4b5fd" stopOpacity="0.28" />
            <stop offset="45%" stopColor="#a78bfa" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.02" />
          </radialGradient>
        </defs>

        <g stroke="url(#cf-dial-fade)" strokeWidth="1">
          <circle cx="1580" cy="140" r="170" strokeOpacity="0.8" />
          <circle cx="1580" cy="140" r="290" strokeOpacity="0.7" />
          <circle cx="1580" cy="140" r="430" strokeOpacity="0.6" />
          <circle cx="1580" cy="140" r="590" strokeOpacity="0.5" />
          <circle cx="1580" cy="140" r="760" strokeOpacity="0.4" />
          <path d="M1580 140L720 1080" strokeOpacity="0.55" />
        </g>

        {/* Fine 60-tick outer ring rotating calmly clockwise */}
        <g className="cf-ring-cw" style={{ transformOrigin: "1580px 140px" }}>
          <circle
            cx="1580"
            cy="140"
            r="675"
            stroke="#a78bfa"
            strokeOpacity="0.16"
            strokeWidth="7"
            strokeDasharray="1.5 22"
          />
          <circle cx="1580" cy="-535" r="3" fill="#c4b5fd" fillOpacity="0.45" />
          <circle cx="905" cy="140" r="2.5" fill="#c4b5fd" fillOpacity="0.35" />
        </g>

        {/* 12-hour cardinal marker ring rotating counter-clockwise */}
        <g className="cf-ring-ccw" style={{ transformOrigin: "1580px 140px" }}>
          <circle
            cx="1580"
            cy="140"
            r="360"
            stroke="#c4b5fd"
            strokeOpacity="0.22"
            strokeWidth="12"
            strokeDasharray="1.5 186.9"
          />
          <circle
            cx="1580"
            cy="140"
            r="510"
            stroke="#a78bfa"
            strokeOpacity="0.14"
            strokeWidth="1"
            strokeDasharray="6 14"
          />
          <circle cx="1580" cy="-220" r="2.5" fill="#e9d5ff" fillOpacity="0.5" />
          <circle cx="1220" cy="140" r="2" fill="#a78bfa" fillOpacity="0.4" />
        </g>

        {/* Subtle inner precision ring */}
        <g className="cf-ring-inner" style={{ transformOrigin: "1580px 140px" }}>
          <circle
            cx="1580"
            cy="140"
            r="230"
            stroke="#ddd6fe"
            strokeOpacity="0.16"
            strokeWidth="6"
            strokeDasharray="1 59.2"
          />
        </g>
      </svg>
    </div>
  );
}

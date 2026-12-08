/**
 * Static radar-dial focal point for the homepage hero.
 * Concentric range rings, a single sweep line, and blips for verified roles.
 * Pure SVG/CSS, no animation, hidden on small screens by the caller.
 */
export function RadarMark({ className = "" }: { className?: string }) {
  const center = 240;
  const rings = [72, 132, 192, 232];
  const ticks = Array.from({ length: 72 }, (_, index) => {
    const angle = (index * 5 * Math.PI) / 180;
    const major = index % 6 === 0;
    const outer = 232;
    const inner = major ? 214 : 222;
    return {
      x1: center + inner * Math.cos(angle),
      y1: center + inner * Math.sin(angle),
      x2: center + outer * Math.cos(angle),
      y2: center + outer * Math.sin(angle),
      major,
    };
  });
  const polar = (radius: number, degrees: number) => ({
    x: center + radius * Math.cos((degrees * Math.PI) / 180),
    y: center + radius * Math.sin((degrees * Math.PI) / 180),
  });
  const sweep = polar(232, -32);
  const blips = [
    { ...polar(132, 24), fill: "#82B4FF" },
    { ...polar(192, 148), fill: "#82B4FF" },
    { ...polar(72, 252), fill: "#F2BD71" },
  ];

  return (
    <svg
      viewBox="0 0 480 480"
      role="img"
      aria-label="Radar dial with three verified roles"
      className={className}
    >
      {rings.map((radius) => (
        <circle
          key={radius}
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="#232D40"
          strokeWidth={radius === 232 ? 1.5 : 1}
        />
      ))}
      {ticks.map((tick, index) => (
        <line
          key={index}
          x1={tick.x1}
          y1={tick.y1}
          x2={tick.x2}
          y2={tick.y2}
          stroke="#2C3850"
          strokeWidth={tick.major ? 2 : 1}
        />
      ))}
      <line x1={center - 232} y1={center} x2={center + 232} y2={center} stroke="#1E2839" strokeWidth={1} />
      <line x1={center} y1={center - 232} x2={center} y2={center + 232} stroke="#1E2839" strokeWidth={1} />
      <line x1={center} y1={center} x2={sweep.x} y2={sweep.y} stroke="#82B4FF" strokeWidth={2} strokeLinecap="round" />
      {blips.map((blip, index) => (
        <g key={index}>
          <circle cx={blip.x} cy={blip.y} r={11} fill={blip.fill} opacity={0.18} />
          <circle cx={blip.x} cy={blip.y} r={5} fill={blip.fill} />
          <circle cx={blip.x} cy={blip.y} r={9} fill="none" stroke={blip.fill} strokeWidth={1} opacity={0.5} />
        </g>
      ))}
      <circle cx={center} cy={center} r={4} fill="#F3F6FC" />
    </svg>
  );
}

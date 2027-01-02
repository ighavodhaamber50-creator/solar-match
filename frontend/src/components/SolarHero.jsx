// A drawn picture of a house with solar panels under a glowing sun. It is decorative.
const RAYS = Array.from({ length: 12 }, (_, i) => i * 30)
const STARS = [[40, 40], [120, 24], [200, 60], [300, 26], [450, 150], [60, 120], [250, 22]]
const PANELS = []
for (let row = 0; row < 4; row += 1) for (let col = 0; col < 8; col += 1) PANELS.push([col, row])

export default function SolarHero({ className = '' }) {
  return (
    <svg viewBox="0 0 480 320" className={className} role="img" aria-label="A house with solar panels on its roof under a glowing sun">
      <defs>
        <radialGradient id="sm-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#F5B90A" stopOpacity="0.55" />
          <stop offset="1" stopColor="#F5B90A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sm-panel" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3B6AE8" />
          <stop offset="1" stopColor="#14337F" />
        </linearGradient>
        <clipPath id="sm-roof">
          <polygon points="80,190 140,108 330,108 390,190" />
        </clipPath>
      </defs>

      {STARS.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" fill="#FFFFFF" opacity="0.7" />)}
      <circle cx="390" cy="78" r="120" fill="url(#sm-glow)" />
      <g transform="translate(390 78)" stroke="#F5B90A" strokeWidth="3" strokeLinecap="round">
        {RAYS.map((angle) => <line key={angle} x1="0" y1="-46" x2="0" y2="-58" transform={`rotate(${angle})`} />)}
      </g>
      <circle cx="390" cy="78" r="32" fill="#F5B90A" />

      <rect x="0" y="290" width="480" height="30" fill="#0A1A44" />
      <ellipse cx="46" cy="262" rx="30" ry="42" fill="#0F2A5E" />
      <ellipse cx="438" cy="268" rx="26" ry="36" fill="#0F2A5E" />

      <rect x="110" y="190" width="250" height="100" fill="#16306F" />
      <polygon points="80,190 140,108 330,108 390,190" fill="#0B1B4B" stroke="#2A4A9A" strokeWidth="2" />
      <g clipPath="url(#sm-roof)">
        {PANELS.map(([c, r]) => (
          <rect key={`${c}-${r}`} x={84 + c * 34} y={112 + r * 20} width="31" height="17" rx="2" fill="url(#sm-panel)" stroke="#9CC0FF" strokeWidth="0.8" />
        ))}
      </g>

      <rect x="140" y="214" width="44" height="34" rx="3" fill="#F5B90A" opacity="0.9" />
      <rect x="286" y="214" width="44" height="34" rx="3" fill="#F5B90A" opacity="0.9" />
      <rect x="222" y="232" width="36" height="58" rx="3" fill="#0B1B4B" />
    </svg>
  )
}

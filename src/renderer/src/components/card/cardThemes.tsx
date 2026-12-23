/** Visual identity per 2027 keyword: colours, layout and a drawn motif. */

export type CardLayout = 'classic' | 'side' | 'poster'

export interface CardTheme {
  accent: string
  accentSoft: string
  bg: string
  layout: CardLayout
  labelAr: string
  Motif: (p: { accent: string }) => React.JSX.Element
}

const Steps = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {[0, 1, 2, 3, 4, 5].map((i) => (
      <rect key={i} x={20 + i * 28} y={160 - i * 24} width="22" height={20 + i * 24} rx="3" fill={accent} opacity={0.12 + i * 0.1} />
    ))}
    <path d="M20 150 L180 30" stroke={accent} strokeWidth="1.5" strokeDasharray="4 6" opacity="0.6" />
    <circle cx="180" cy="30" r="6" fill={accent} />
  </svg>
)

const Rays = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {Array.from({ length: 19 }, (_, i) => {
      const a = (Math.PI * (i + 0.5)) / 19
      return (
        <line
          key={i}
          x1="100"
          y1="20"
          x2={100 + Math.cos(a) * 220}
          y2={20 + Math.sin(a) * 220}
          stroke={accent}
          strokeWidth={i % 2 ? 0.8 : 1.6}
          opacity={i % 2 ? 0.25 : 0.45}
        />
      )
    })}
    <g transform="translate(100 20)" fill={accent}>
      <rect x="-3" y="-16" width="6" height="32" rx="2" />
      <rect x="-12" y="-7" width="24" height="6" rx="2" />
    </g>
    <circle cx="100" cy="20" r="30" fill={accent} opacity="0.12" />
  </svg>
)

const Mountain = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    <path d="M0 190 L60 100 L85 130 L130 50 L200 190 Z" fill={accent} opacity="0.18" />
    <path d="M0 190 L60 100 L85 130 L130 50 L200 190" stroke={accent} strokeWidth="1.5" fill="none" opacity="0.7" />
    <path d="M130 50 L130 18" stroke={accent} strokeWidth="2" />
    <path d="M130 18 L156 26 L130 34 Z" fill={accent} />
    <path d="M20 190 Q60 160 95 172 T170 150" stroke={accent} strokeWidth="1" strokeDasharray="3 5" fill="none" opacity="0.6" />
  </svg>
)

const Rings = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {[
      [75, 90],
      [125, 90],
      [100, 130]
    ].map(([x, y], i) => (
      <circle key={i} cx={x} cy={y} r="46" stroke={accent} strokeWidth="2" fill={accent} fillOpacity="0.06" opacity="0.75" />
    ))}
    <circle cx="100" cy="103" r="6" fill={accent} />
  </svg>
)

const Sprout = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {[0, 1, 2, 3, 4].map((i) => (
      <line key={i} x1="0" x2="200" y1={40 + i * 36} y2={40 + i * 36} stroke={accent} opacity="0.12" />
    ))}
    <path d="M100 190 C100 140 100 120 100 70" stroke={accent} strokeWidth="3" fill="none" />
    <path d="M100 120 C70 115 55 95 52 70 C80 72 98 90 100 120 Z" fill={accent} opacity="0.55" />
    <path d="M100 95 C128 92 145 72 150 45 C120 48 102 66 100 95 Z" fill={accent} opacity="0.8" />
    <circle cx="100" cy="62" r="5" fill={accent} />
  </svg>
)

const Waves = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    <circle cx="100" cy="85" r="34" fill={accent} opacity="0.25" />
    {[0, 1, 2, 3].map((i) => (
      <path
        key={i}
        d={`M0 ${125 + i * 18} Q25 ${115 + i * 18} 50 ${125 + i * 18} T100 ${125 + i * 18} T150 ${125 + i * 18} T200 ${125 + i * 18}`}
        stroke={accent}
        strokeWidth="1.6"
        fill="none"
        opacity={0.7 - i * 0.14}
      />
    ))}
  </svg>
)

const Moon = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {[80, 62, 44].map((r, i) => (
      <circle key={r} cx="100" cy="100" r={r} stroke={accent} fill="none" opacity={0.15 + i * 0.12} />
    ))}
    <path d="M118 70 A34 34 0 1 0 118 130 A26 26 0 1 1 118 70 Z" fill={accent} opacity="0.85" />
  </svg>
)

const Book = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    <path d="M100 60 C80 48 45 46 25 52 L25 150 C45 144 80 146 100 158 Z" fill={accent} opacity="0.15" stroke={accent} />
    <path d="M100 60 C120 48 155 46 175 52 L175 150 C155 144 120 146 100 158 Z" fill={accent} opacity="0.25" stroke={accent} />
    <path d="M100 60 L100 158" stroke={accent} />
    <path d="M130 30 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 z" fill={accent} />
  </svg>
)

const Burst = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {Array.from({ length: 24 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 24
      const r = i % 2 ? 62 : 88
      return (
        <g key={i} opacity={i % 2 ? 0.45 : 0.75}>
          <line x1={100 + Math.cos(a) * 26} y1={100 + Math.sin(a) * 26} x2={100 + Math.cos(a) * r} y2={100 + Math.sin(a) * r} stroke={accent} strokeWidth="1.6" />
          <circle cx={100 + Math.cos(a) * (r + 6)} cy={100 + Math.sin(a) * (r + 6)} r={i % 2 ? 2 : 3.5} fill={accent} />
        </g>
      )
    })}
  </svg>
)

const Aim = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {[84, 60, 36].map((r, i) => (
      <circle key={r} cx="100" cy="100" r={r} stroke={accent} strokeWidth="1.5" fill={accent} fillOpacity={0.04 + i * 0.05} opacity={0.4 + i * 0.2} />
    ))}
    <circle cx="100" cy="100" r="10" fill={accent} />
    <path d="M100 2 V24 M100 176 V198 M2 100 H24 M176 100 H198" stroke={accent} strokeWidth="2" />
  </svg>
)

const Hearts = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {[1, 0.7, 0.42].map((k, i) => (
      <path key={k} transform={`translate(${100 - 100 * k} ${104 - 104 * k}) scale(${k})`} d="M100 176 C30 126 14 92 26 62 C40 30 82 32 100 66 C118 32 160 30 174 62 C186 92 170 126 100 176 Z" stroke={accent} strokeWidth={1.6 / k} fill={accent} fillOpacity={0.06 + i * 0.12} />
    ))}
  </svg>
)

const Compass = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    <circle cx="100" cy="100" r="84" stroke={accent} fill="none" opacity="0.5" />
    {Array.from({ length: 32 }, (_, i) => (
      <line key={i} x1="100" y1="20" x2="100" y2={i % 4 ? 26 : 34} stroke={accent} opacity="0.6" transform={`rotate(${i * 11.25} 100 100)`} />
    ))}
    <path d="M100 36 L114 100 L100 164 L86 100 Z" fill={accent} opacity="0.35" transform="rotate(32 100 100)" />
    <path d="M100 36 L114 100 L86 100 Z" fill={accent} opacity="0.9" transform="rotate(32 100 100)" />
  </svg>
)

const TreeRings = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {[12, 24, 34, 48, 58, 74, 88].map((r, i) => (
      <ellipse key={r} cx={100 + i * 0.8} cy={100 - i * 0.6} rx={r} ry={r * 0.93} stroke={accent} strokeWidth={i % 2 ? 1 : 2.2} fill="none" opacity={0.85 - i * 0.09} />
    ))}
  </svg>
)

const Sound = ({ accent }: { accent: string }): React.JSX.Element => (
  <svg viewBox="0 0 200 200" className="h-full w-full">
    {[18, 40, 72, 50, 100, 140, 84, 120, 60, 92, 44, 66, 28].map((h, i) => (
      <rect key={i} x={10 + i * 14} y={100 - h / 2} width="7" height={h} rx="3.5" fill={accent} opacity={0.35 + (h / 140) * 0.5} />
    ))}
  </svg>
)

export const CARD_THEMES: Record<string, CardTheme> = {
  CONSISTENCY: {
    accent: '#d6b66f',
    accentSoft: '#f3e2b3',
    bg: 'linear-gradient(160deg,#14213a 0%,#0b1220 55%,#1b1a14 100%)',
    layout: 'classic',
    labelAr: 'الاستمرارية',
    Motif: Steps
  },
  CLOSER: {
    accent: '#e9cf8f',
    accentSoft: '#fff1cc',
    bg: 'linear-gradient(180deg,#1d2445 0%,#0f1430 50%,#0b1220 100%)',
    layout: 'poster',
    labelAr: 'أقرب',
    Motif: Rays
  },
  COURAGE: {
    accent: '#f29c7a',
    accentSoft: '#ffd9c7',
    bg: 'linear-gradient(165deg,#2a1622 0%,#141428 55%,#0b1220 100%)',
    layout: 'side',
    labelAr: 'الشجاعة',
    Motif: Mountain
  },
  CONNECTION: {
    accent: '#7fd1c7',
    accentSoft: '#c9f2ec',
    bg: 'linear-gradient(160deg,#0f2a33 0%,#0d1a2b 55%,#0b1220 100%)',
    layout: 'classic',
    labelAr: 'القُرب',
    Motif: Rings
  },
  GROWTH: {
    accent: '#8fd694',
    accentSoft: '#d8f5da',
    bg: 'linear-gradient(170deg,#102a22 0%,#0d1b25 55%,#0b1220 100%)',
    layout: 'side',
    labelAr: 'النمو',
    Motif: Sprout
  },
  BALANCE: {
    accent: '#8bb8ff',
    accentSoft: '#d6e6ff',
    bg: 'linear-gradient(170deg,#132544 0%,#0e1830 55%,#0b1220 100%)',
    layout: 'poster',
    labelAr: 'التوازن',
    Motif: Waves
  },
  PEACE: {
    accent: '#c3b2f2',
    accentSoft: '#ebe4ff',
    bg: 'linear-gradient(165deg,#221d3f 0%,#121633 55%,#0b1220 100%)',
    layout: 'classic',
    labelAr: 'السلام',
    Motif: Moon
  },
  JOY: {
    accent: '#ffc94d',
    accentSoft: '#fff0c2',
    bg: 'linear-gradient(165deg,#33240f 0%,#10162c 55%,#0b1220 100%)',
    layout: 'poster',
    labelAr: 'الفرحة',
    Motif: Burst
  },
  FOCUS: {
    accent: '#6fd0f5',
    accentSoft: '#d3f1fd',
    bg: 'linear-gradient(165deg,#0c2a3c 0%,#10162c 55%,#0b1220 100%)',
    layout: 'classic',
    labelAr: 'التركيز',
    Motif: Aim
  },
  KINDNESS: {
    accent: '#f59bb5',
    accentSoft: '#ffdce6',
    bg: 'linear-gradient(165deg,#33152a 0%,#10162c 55%,#0b1220 100%)',
    layout: 'poster',
    labelAr: 'اللطف',
    Motif: Hearts
  },
  WONDER: {
    accent: '#5fd9b0',
    accentSoft: '#cdf7e8',
    bg: 'linear-gradient(165deg,#0a2d2c 0%,#10162c 55%,#0b1220 100%)',
    layout: 'side',
    labelAr: 'الدهشة',
    Motif: Compass
  },
  PATIENCE: {
    accent: '#d9a273',
    accentSoft: '#f6dfca',
    bg: 'linear-gradient(165deg,#2c1d18 0%,#10162c 55%,#0b1220 100%)',
    layout: 'classic',
    labelAr: 'الصبر',
    Motif: TreeRings
  },
  VOICE: {
    accent: '#e58cf0',
    accentSoft: '#f9ddfd',
    bg: 'linear-gradient(165deg,#2b1438 0%,#10162c 55%,#0b1220 100%)',
    layout: 'side',
    labelAr: 'الصوت',
    Motif: Sound
  },
  BEGIN: {
    accent: '#d6b66f',
    accentSoft: '#f3e2b3',
    bg: 'linear-gradient(160deg,#16233b 0%,#0b1220 100%)',
    layout: 'poster',
    labelAr: 'البداية',
    Motif: Book
  }
}

export const themeFor = (keyword: string): CardTheme => CARD_THEMES[keyword.toUpperCase()] ?? CARD_THEMES.BEGIN

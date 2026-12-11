/**
 * AgriSafe design tokens.
 * Warm paper, deep forest, one gold accent.
 * Mirrored as CSS custom properties in index.css (@theme).
 */

export const colors = {
  paper: '#F4F0E6',
  cream: '#FBF9F3',
  card: '#FFFFFF',
  ink: '#212B23',
  muted: '#5F675C',
  faint: '#6E7669',
  line: '#E4DECD',
  lineSoft: '#EFEADD',
  forest: '#1C4636',
  forestDeep: '#122B21',
  leaf: '#3E7C4F',
  sage: '#9DB5A4',
  pale: '#E3EDE4',
  gold: '#C98A2B',
  goldSoft: '#F6E7C8',
  success: '#2E7D4F',
  successSoft: '#E4F2E8',
  danger: '#B3402F',
  dangerSoft: '#FAE9E6',
  warning: '#A8741A',
  warningSoft: '#FAF0DA',
  info: '#3D6E7E',
  infoSoft: '#E7F0F3',
  // legacy aliases kept so older inline styles keep compiling
  warmPaper: '#F4F0E6',
  softPaper: '#FBF9F3',
  white: '#FFFFFF',
  graphite: '#5F675C',
  stoneBorder: '#E4DECD',
  forestDeeper: '#122B21',
  paleSage: '#E3EDE4',
  olive: '#7D8654',
  warmSand: '#D5BB88',
  terracotta: '#B3402F',
} as const;

export const fonts = {
  display: "'Fraunces', Georgia, 'Times New Roman', serif",
  heading: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
  body: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
  sans: "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif",
  mono: "'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, monospace",
} as const;

export const radius = {
  card: '12px',
  input: '8px',
  pill: '999px',
} as const;

export const shadows = {
  card: '0 1px 2px rgba(33,43,35,.03)',
  lift: '0 12px 32px -20px rgba(33,43,35,.28)',
  pop: '0 24px 60px -20px rgba(18,43,33,.45)',
} as const;

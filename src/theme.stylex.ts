import * as stylex from '@stylexjs/stylex';

export const theme = stylex.defineVars({
  ink: '#2e2338',
  muted: '#68546f',
  line: '#decddd',
  canvas: '#fcf3f4',
  canvasGradient: 'linear-gradient(180deg, #f2eaf9, #fdf1f6 42%, #fff2ec)',
  surface: '#fffbfd',
  subtle: '#f5edf7',
  night: '#302537',
  nightRaised: '#48364f',
  nightLine: '#685473',
  nightInk: '#fff7fc',
  nightMuted: '#e2cfe6',
  accent: '#604483',
  accentFill: '#624580',
  accentHover: '#50356e',
  accentLight: '#f0e4f7',
  focus: '#8a5898',
  nightFocus: '#fbc2eb',
  candyGradient: 'linear-gradient(110deg, #a18cd1 0%, #fbc2eb 33%, #ff9a9e 67%, #fad0c4 100%)',
  font: '"ZevHeiTC-N Web", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif',
  mono: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
});

export const verdict = stylex.defineVars({
  first: '#286050',
  accepted: '#215747',
  acceptedSurface: '#e1f4eb',
  acceptedLine: '#75ac97',
  pending: '#794619',
  pendingSurface: '#ffedd7',
  pendingLine: '#bc8954',
  rejected: '#892c43',
  rejectedSurface: '#ffe4e9',
  rejectedLine: '#cb7b89',
  sealed: '#624483',
  sealedSurface: '#eee5f8',
  sealedLine: '#a18cd1',
});

export const order = stylex.defineVars({
  border: '#dab2aa',
  paper: '#fce9e1',
  ink: '#793e41',
});

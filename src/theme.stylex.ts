import * as stylex from '@stylexjs/stylex';

export const theme = stylex.defineVars({
  ink: '#ecf2ff',
  muted: '#aebed6',
  line: '#34435e',
  canvas: '#0d1525',
  surface: '#172338',
  subtle: '#1d2b43',
  night: '#111d31',
  nightRaised: '#253752',
  nightLine: '#3c5070',
  nightInk: '#f3f7ff',
  nightMuted: '#b7c8e1',
  accent: '#a5beff',
  accentFill: '#315cba',
  accentHover: '#4169c4',
  accentLight: '#23365b',
  focus: '#93b1ff',
  font: '"ZevHeiTC-N Web", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif',
  mono: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
});

export const verdict = stylex.defineVars({
  first: '#135c63',
  accepted: '#a5eace',
  acceptedSurface: '#1a4137',
  acceptedLine: '#337461',
  pending: '#ffe09a',
  pendingSurface: '#45351c',
  pendingLine: '#83653b',
  rejected: '#ffc2cd',
  rejectedSurface: '#4a2937',
  rejectedLine: '#845163',
  sealed: '#d6caff',
  sealedSurface: '#362b58',
  sealedLine: '#655393',
});

export const order = stylex.defineVars({
  border: '#386c60',
  paper: '#213e3b',
  ink: '#ade0ce',
});

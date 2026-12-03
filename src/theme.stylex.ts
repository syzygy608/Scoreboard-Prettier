import * as stylex from '@stylexjs/stylex';

export const theme = stylex.defineVars({
  ink: '#30251f',
  muted: '#685547',
  line: '#d8c4a2',
  paper: '#f5e9d2',
  paperLight: '#fff4de',
  parchment: 'radial-gradient(ellipse at 6% 0%, #fff6df, transparent 64%), linear-gradient(135deg, #f8ecd3, #eddbba)',
  night: '#171523',
  brass: '#d7ae68',
  paleGold: '#fae0a4',
  font: '"ZevHeiTC-N Web", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif',
});

export const order = stylex.defineVars({
  border: '#bdc48c',
  paper: '#e6e8c4',
  ink: '#3b4e27',
});

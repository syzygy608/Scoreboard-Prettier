import * as stylex from '@stylexjs/stylex';
import { order, theme } from './theme.stylex';

const phone = '@media (max-width: 600px)';
const reducedMotion = '@media (prefers-reduced-motion: reduce)';
const flashPulseMs = 700;
const flashPulses = 2;
export const revealFlashMs = flashPulseMs * flashPulses;

const cellFlash = stylex.keyframes({
  '0%, 100%': { backgroundColor: '#a46724', color: '#fff3cc', boxShadow: 'inset 0 0 0 2px #e7b456' },
  '50%': {
    backgroundColor: '#ffe16c', color: '#523307',
    boxShadow: 'inset 0 0 0 2px #fff4ab, 0 0 0 2px #c4872f, 0 0 18px #d99429',
  },
});

const styles = stylex.create({
  panel: {
    boxSizing: 'border-box', marginTop: 17, overflow: 'hidden',
    borderWidth: 1, borderStyle: 'solid', borderColor: '#c6a46c', borderRadius: 11,
    backgroundColor: theme.paper, backgroundImage: theme.parchment,
    boxShadow: 'inset 0 0 0 3px #a87b351c, 0 4px 14px #100b1660',
  },
  toolbar: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    flexWrap: { default: 'nowrap', [phone]: 'wrap' },
    gap: 12, padding: { default: '15px 18px 10px', [phone]: '13px 12px 10px' },
  },
  toolbarText: { margin: '4px 0 0', fontSize: '.86rem', fontWeight: 550, color: theme.muted },
  controls: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  views: {
    display: 'inline-flex', gap: 2, padding: 3,
    borderWidth: 1, borderStyle: 'solid', borderColor: '#ceb189', borderRadius: 6, backgroundColor: '#ead5af',
  },
  choice: {
    padding: '4px 8px', borderWidth: 1, borderStyle: 'solid', borderColor: 'transparent', borderRadius: 4,
    backgroundColor: { default: 'transparent', ':hover': '#efdcb9' },
    color: '#66513e', whiteSpace: 'nowrap', cursor: 'pointer',
    fontFamily: theme.font, fontSize: '.87rem', fontWeight: 700,
    outlineStyle: 'solid', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineColor: '#a16d3b',
    outlineOffset: { default: 0, ':focus-visible': 2 },
  },
  current: { borderColor: '#aa8351', backgroundColor: '#fcf0d7', color: '#513a2c' },
  search: {
    display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, paddingInline: 9,
    borderWidth: 1, borderStyle: 'solid', borderColor: '#cdb18b', borderRadius: 6, backgroundColor: '#fcf0d8', color: '#75573a',
    outlineStyle: 'solid', outlineWidth: { default: 0, ':focus-within': 2 }, outlineColor: '#a16d3b',
    outlineOffset: { default: 0, ':focus-within': 2 },
  },
  input: {
    minWidth: 0, width: { default: 175, [phone]: 'min(35vw, 150px)' },
    borderWidth: 0, outlineWidth: 0, paddingBlock: 7, backgroundColor: 'transparent',
    color: theme.ink, fontFamily: theme.font, fontSize: '.875rem',
  },
  legend: {
    display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '7px 13px',
    padding: { default: '0 18px 12px', [phone]: '0 12px 11px' },
    color: '#654f3d', fontSize: '.81rem', fontWeight: 650,
  },
  legendLabel: { display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderStyle: 'solid' },
  scroll: {
    overflow: 'auto', maxHeight: 'min(66vh, 690px)',
    outlineStyle: 'solid', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineColor: '#a16d3b',
    outlineOffset: { default: 0, ':focus-visible': -2 },
  },
  table: (minimumWidth: string, compactWidth: string) => ({
    tableLayout: 'fixed', width: { default: minimumWidth, [phone]: compactWidth },
    borderSpacing: 0, textAlign: 'left', fontSize: '.875rem',
  }),
  rankColumn: { width: { default: 57, [phone]: 46 } },
  solvedColumn: { width: 56 },
  penaltyColumn: { width: 76 },
  problemColumn: { width: 67 },
  head: { position: 'sticky', top: 0, zIndex: 3 },
  heading: {
    height: 41, padding: '5px 6px', textAlign: 'center', whiteSpace: 'nowrap',
    borderBlockWidth: 1, borderBlockStyle: 'solid', borderBlockColor: '#d1b58a', backgroundColor: '#ead4ad',
    color: '#5b412e', fontSize: '.79rem', fontWeight: 750,
  },
  cell: {
    height: 47, padding: '4px 6px', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: '#ddc8a7', backgroundColor: theme.paper,
    transition: { default: 'background-color .25s ease', [reducedMotion]: 'none' },
  },
  rank: { position: 'sticky', left: 0, zIndex: 1, textAlign: 'center' },
  team: {
    position: 'sticky', left: { default: 57, [phone]: 46 }, zIndex: 1,
    textAlign: 'left', boxShadow: '1px 0 #d9c29d',
  },
  score: { textAlign: 'center' },
  solved: { color: '#394c29', fontFamily: theme.font, fontVariantNumeric: 'tabular-nums', fontWeight: 700 },
  penalty: { color: '#5e4e3e', fontFamily: theme.font, fontVariantNumeric: 'tabular-nums', fontWeight: 650 },
  raised: { backgroundColor: '#e8e2b5' },
  groupHeader: {
    height: 34, padding: '4px 12px', textAlign: 'left',
    backgroundColor: order.paper, borderBottomWidth: 1, borderBottomStyle: 'solid', borderColor: order.border,
  },
  groupCount: { marginLeft: 7, color: order.ink, fontWeight: 650, fontSize: '.8rem' },
  problemLabel: {
    display: 'inline-grid', placeItems: 'center', minWidth: 24, minHeight: 23, paddingInline: 4,
    boxSizing: 'border-box', borderWidth: 1, borderStyle: 'solid', borderColor: '#c9aa7c', borderRadius: 4, backgroundColor: '#f3e1be',
    color: '#62492f', fontFamily: theme.font, fontSize: '.87rem', fontWeight: 750,
    whiteSpace: 'normal', overflowWrap: 'anywhere',
  },
  problemCell: { padding: '4px 5px', textAlign: 'center' },
  cellBox: {
    display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
    gap: 2, minHeight: 37, borderWidth: 1, borderStyle: 'solid', borderRadius: 5,
    fontFamily: theme.font, fontVariantNumeric: 'tabular-nums', fontSize: '.8rem', fontWeight: 650,
  },
  resultTime: { fontSize: '.71rem' },
  spotlight: { boxShadow: 'inset 0 0 0 2px #d8a951, 0 0 0 1px #9c6b33' },
  flashing: {
    backgroundColor: '#ffdb78',
    color: '#523307',
    animationName: { default: cellFlash, [reducedMotion]: 'none' },
    animationDuration: flashPulseMs + 'ms',
    animationIterationCount: flashPulses,
    animationTimingFunction: 'ease-in-out',
  },
  first: { backgroundColor: '#30524c', borderColor: '#3e5b47', color: '#fff0bb' },
  passed: { backgroundColor: '#e2e8c7', borderColor: '#c5cfaa', color: '#39522e' },
  pending: { backgroundColor: '#f4dfb0', borderColor: '#dfc392', color: '#7d4e21' },
  failed: { backgroundColor: '#f0d8ca', borderColor: '#e1b8a8', color: '#843c2d' },
  empty: { backgroundColor: '#eee0c9', borderColor: '#e8d7bd', color: '#88725c' },
});

const resultStyles = {
  first: styles.first,
  passed: styles.passed,
  pending: styles.pending,
  failed: styles.failed,
  empty: styles.empty,
};

export const board = {
  panel: stylex.attrs(styles.panel),
  toolbar: stylex.attrs(styles.toolbar),
  toolbarText: stylex.attrs(styles.toolbarText),
  controls: stylex.attrs(styles.controls),
  views: stylex.attrs(styles.views),
  search: stylex.attrs(styles.search),
  input: stylex.attrs(styles.input),
  legend: stylex.attrs(styles.legend),
  legendLabel: stylex.attrs(styles.legendLabel),
  scroll: stylex.attrs(styles.scroll),
  rankColumn: stylex.attrs(styles.rankColumn),
  solvedColumn: stylex.attrs(styles.solvedColumn),
  penaltyColumn: stylex.attrs(styles.penaltyColumn),
  problemColumn: stylex.attrs(styles.problemColumn),
  head: stylex.attrs(styles.head),
  groupHeader: stylex.attrs(styles.groupHeader),
  groupCount: stylex.attrs(styles.groupCount),
  problemLabel: stylex.attrs(styles.problemLabel),
  resultTime: stylex.attrs(styles.resultTime),
  choice: (current: boolean) => stylex.attrs(styles.choice, current && styles.current),
  table: (problemCount: number) => stylex.attrs(styles.table(
    `max(100%, ${365 + problemCount * 67}px)`, `max(100%, ${315 + problemCount * 67}px)`,
  )),
  heading: (column: 'rank' | 'team' | 'score' | 'problem') => stylex.attrs(
    styles.heading, column === 'rank' && styles.rank, column === 'team' && styles.team,
  ),
  cell: (column: 'rank' | 'team' | 'solved' | 'penalty' | 'problem', raised: boolean) => stylex.attrs(
    styles.cell, raised && styles.raised,
    column === 'rank' && styles.rank, column === 'team' && styles.team,
    (column === 'solved' || column === 'penalty') && styles.score,
    column === 'solved' && styles.solved, column === 'penalty' && styles.penalty,
    column === 'problem' && styles.problemCell,
  ),
  result: (kind: keyof typeof resultStyles, isSwatch = false, spotlight = false, flashing = false) => stylex.attrs(
    isSwatch ? styles.swatch : styles.cellBox, resultStyles[kind], spotlight && styles.spotlight, flashing && styles.flashing,
  ),
};

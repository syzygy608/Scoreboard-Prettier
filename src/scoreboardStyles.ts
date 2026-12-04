import * as stylex from '@stylexjs/stylex';
import { order, theme, verdict } from './theme.stylex';

const phone = '@media (max-width: 600px)';
const reducedMotion = '@media (prefers-reduced-motion: reduce)';
const rankWidth = 49;
const compactRankWidth = 38;
const solvedWidth = 47;
const compactSolvedWidth = 43;
const scoreWidth = 80;
const compactScoreWidth = 61;
const problemWidth = 51;
const compactProblemWidth = 44;
const teamMinWidth = 166;
const compactTeamMinWidth = 112;

const flashPulseMs = 700;
const flashPulses = 2;
export const revealFlashMs = flashPulseMs * flashPulses;

const cellFlash = stylex.keyframes({
  '0%, 100%': { backgroundColor: '#fad0c4', boxShadow: 'inset 0 0 0 2px #b85c74' },
  '50%': {
    backgroundColor: '#fbc2eb',
    boxShadow: 'inset 0 0 0 2px #fff7fc, 0 0 0 2px #8a5898, 0 0 18px #a18cd1',
  },
});

const frozenPulse = stylex.keyframes({
  '0%, 100%': { boxShadow: 'inset 0 0 0 2px transparent' },
  '50%': { boxShadow: 'inset 0 0 0 2px currentColor' },
});

const styles = stylex.create({
  panel: {
    boxSizing: 'border-box', marginTop: 17, overflow: 'hidden',
    borderWidth: 1, borderStyle: 'solid', borderColor: theme.line, borderRadius: 8,
    backgroundColor: theme.surface,
  },
  toolbar: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    flexWrap: 'wrap', gap: '8px 12px', padding: '12px',
  },
  toolbarText: { margin: '4px 0 0', fontSize: '.75rem', color: theme.muted },
  controls: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  views: {
    display: 'inline-flex', gap: 2, padding: 3,
    borderWidth: 1, borderStyle: 'solid', borderColor: theme.line, borderRadius: 6, backgroundColor: theme.subtle,
  },
  choice: {
    padding: '4px 8px', borderWidth: 1, borderStyle: 'solid', borderColor: 'transparent', borderRadius: 4,
    backgroundColor: { default: 'transparent', ':hover': theme.accentLight },
    color: theme.muted, whiteSpace: 'nowrap', cursor: 'pointer',
    fontFamily: theme.font, fontSize: '.87rem', fontWeight: 700,
    outlineStyle: 'solid', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineColor: theme.focus,
    outlineOffset: { default: 0, ':focus-visible': 2 },
  },
  current: { borderColor: theme.line, backgroundColor: theme.surface, color: theme.accent },
  search: {
    display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, paddingInline: 9,
    borderWidth: 1, borderStyle: 'solid', borderColor: theme.line, borderRadius: 6, backgroundColor: theme.surface, color: theme.muted,
    outlineStyle: 'solid', outlineWidth: { default: 0, ':focus-within': 2 }, outlineColor: theme.focus,
    outlineOffset: { default: 0, ':focus-within': 2 },
  },
  input: {
    minWidth: 0, width: { default: 175, [phone]: 'min(35vw, 150px)' },
    borderWidth: 0, outlineWidth: 0, paddingBlock: 7, backgroundColor: 'transparent',
    color: theme.ink, fontFamily: theme.font, fontSize: '.875rem',
  },
  legend: {
    display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '7px 13px',
    padding: '0 12px 10px',
    color: theme.muted, fontSize: '.75rem', fontWeight: 650,
  },
  legendLabel: { display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' },
  swatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderStyle: 'solid' },
  scroll: {
    overflow: 'auto', maxHeight: 'min(66vh, 700px)',
    outlineStyle: 'solid', outlineWidth: { default: 0, ':focus-visible': 2 }, outlineColor: theme.focus,
    outlineOffset: { default: 0, ':focus-visible': -2 },
  },
  table: (minimumWidth: string, compactWidth: string) => ({
    tableLayout: 'fixed', width: { default: minimumWidth, [phone]: compactWidth },
    borderSpacing: 0, textAlign: 'left', fontSize: '.875rem',
  }),
  rankColumn: { width: { default: rankWidth, [phone]: compactRankWidth } },
  solvedColumn: { width: { default: solvedWidth, [phone]: compactSolvedWidth } },
  penaltyColumn: { width: { default: scoreWidth, [phone]: compactScoreWidth } },
  problemColumn: { width: { default: problemWidth, [phone]: compactProblemWidth } },
  head: { position: 'sticky', top: 0, zIndex: 3 },
  heading: {
    height: 31, padding: '3px 4px', textAlign: 'center', whiteSpace: 'nowrap',
    borderBlockWidth: 1, borderBlockStyle: 'solid', borderBlockColor: theme.line, backgroundColor: theme.subtle,
    color: theme.ink, fontSize: '.79rem', fontWeight: 750,
  },
  cell: {
    height: 37, padding: '3px 5px', borderBottomWidth: 1, borderBottomStyle: 'solid', borderBottomColor: theme.line, backgroundColor: theme.surface,
    transition: { default: 'background-color .25s ease', [reducedMotion]: 'none' },
  },
  rank: { position: 'sticky', left: 0, zIndex: 1, textAlign: 'center' },
  team: {
    position: 'sticky', left: { default: rankWidth, [phone]: compactRankWidth }, zIndex: 1,
    textAlign: 'left', boxShadow: `1px 0 ${theme.line}`,
  },
  score: { textAlign: 'center', fontVariantNumeric: 'tabular-nums' },
  solved: { color: theme.accent, fontFamily: theme.font, fontVariantNumeric: 'tabular-nums', fontWeight: 700 },
  penalty: { color: theme.muted, fontFamily: theme.font, fontVariantNumeric: 'tabular-nums', fontWeight: 650 },
  raised: { backgroundColor: theme.accentLight },
  groupHeader: {
    height: 23, padding: '4px 9px', textAlign: 'left',
    backgroundColor: order.paper, borderBottomWidth: 1, borderBottomStyle: 'solid', borderColor: order.border,
  },
  groupCount: { marginLeft: 7, color: order.ink, fontWeight: 650, fontSize: '.8rem' },
  problemLabel: {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4,
    minWidth: 24, minHeight: 23, maxWidth: '100%', paddingInline: 4,
    boxSizing: 'border-box', borderWidth: 1, borderStyle: 'solid', borderColor: theme.line, borderRadius: 4,
    color: theme.accent, fontFamily: theme.mono, fontSize: '.87rem', fontWeight: 750,
    whiteSpace: 'normal', overflowWrap: 'anywhere',
  },
  balloonDot: (color: string) => ({
    flexShrink: 0, width: 7, height: 7, boxSizing: 'border-box', borderRadius: '50%',
    borderWidth: 1, borderStyle: 'solid', borderColor: 'rgba(0, 0, 0, .45)', backgroundColor: color,
  }),
  problemCell: { padding: '3px 3px', textAlign: 'center' },
  cellBox: {
    display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
    gap: 1, minHeight: 32, borderWidth: 1, borderStyle: 'solid', borderRadius: 4,
    fontFamily: theme.font, fontVariantNumeric: 'tabular-nums', fontSize: '.8rem', fontWeight: 650,
  },
  resultTime: { fontSize: '.71rem' },
  spotlight: { boxShadow: 'inset 0 0 0 2px #b85c74, 0 0 0 1px #8a5898' },
  flashing: {
    backgroundColor: '#fad0c4',
    color: theme.ink,
    animationName: { default: cellFlash, [reducedMotion]: 'none' },
    animationDuration: flashPulseMs + 'ms',
    animationIterationCount: flashPulses,
    animationTimingFunction: 'ease-in-out',
  },
  frozenWaiting: {
    animationName: { default: frozenPulse, [reducedMotion]: 'none' },
    animationDuration: '1.6s',
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  },
  first: { backgroundColor: verdict.first, borderColor: verdict.first, color: theme.nightInk },
  passed: { backgroundColor: verdict.acceptedSurface, borderColor: verdict.acceptedLine, color: verdict.accepted },
  pending: { backgroundColor: verdict.pendingSurface, borderColor: verdict.pendingLine, color: verdict.pending },
  sealed: { backgroundColor: verdict.sealedSurface, borderColor: verdict.sealedLine, color: verdict.sealed },
  failed: { backgroundColor: verdict.rejectedSurface, borderColor: verdict.rejectedLine, color: verdict.rejected },
  empty: { backgroundColor: theme.subtle, borderColor: theme.line, color: theme.muted },
});

const resultStyles = {
  first: styles.first,
  passed: styles.passed,
  pending: styles.pending,
  sealed: styles.sealed,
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
  balloonDot: (color: string) => stylex.attrs(styles.balloonDot(color)),
  resultTime: stylex.attrs(styles.resultTime),
  choice: (current: boolean) => stylex.attrs(styles.choice, current && styles.current),
  table: (problemCount: number) => stylex.attrs(styles.table(
    `max(100%, ${rankWidth + teamMinWidth + solvedWidth + scoreWidth + problemCount * problemWidth}px)`,
    `max(100%, ${compactRankWidth + compactTeamMinWidth + compactSolvedWidth + compactScoreWidth + problemCount * compactProblemWidth}px)`,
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
  result: (kind: keyof typeof resultStyles, isSwatch = false, spotlight = false, flashing = false, frozenWaiting = false) => stylex.attrs(
    isSwatch ? styles.swatch : styles.cellBox, resultStyles[kind], spotlight && styles.spotlight, flashing && styles.flashing,
    frozenWaiting && styles.frozenWaiting,
  ),
};

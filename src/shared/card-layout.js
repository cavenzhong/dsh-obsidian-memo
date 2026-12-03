/** Width presets shared by the settings control and config normalization. */
export const DEFAULT_CARD_MIN_WIDTH = 248;
export const CARD_WIDTH_PRESETS = [
  { id: 'compact', width: 160 },
  { id: 'standard', width: DEFAULT_CARD_MIN_WIDTH },
  { id: 'wide', width: 320 },
  { id: 'extraWide', width: 400 },
];
const CARD_MIN_WIDTHS = CARD_WIDTH_PRESETS.map(({ width }) => width);

export function normalizeCardMinWidth(value) {
  if (!Number.isFinite(value)) return DEFAULT_CARD_MIN_WIDTH;
  const target = Math.min(CARD_MIN_WIDTHS.at(-1), Math.max(CARD_MIN_WIDTHS[0], value));
  return CARD_MIN_WIDTHS.reduce((nearest, width) => (
    Math.abs(width - target) < Math.abs(nearest - target) ? width : nearest
  ));
}

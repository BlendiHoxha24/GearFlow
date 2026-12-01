/**
 * Chart tokens. One data hue for every single-series chart on the dashboard:
 * forest-500 (#2f8a5f) passes the lightness band, chroma floor and 3:1 contrast
 * on the white card surface (checked with the dataviz palette validator).
 * Chrome stays recessive: hairline gridlines, gray axes, text in text inks.
 */
export const chartTheme = {
  data: '#2f8a5f', // forest-500
  dataHover: '#226e4b', // forest-600
  track: '#d5ecdd', // forest-100, meter track (lighter step of the same ramp)
  grid: '#e7e7e7',
  axis: '#c2c2c2',
  textSecondary: '#5d7395', // navy-400
  textPrimary: '#0b1a2c', // navy-900
  cursor: 'rgba(11, 26, 44, 0.04)',
} as const

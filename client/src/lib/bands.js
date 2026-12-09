export const NO_DATA = '#9ca3af';

// flood probability bands, low to high
export const FLOOD_BANDS = [
  { min: 0, color: '#34d399', label: 'under 20%' },
  { min: 0.2, color: '#facc15', label: '20-40%' },
  { min: 0.4, color: '#ea580c', label: '40-60%' },
  { min: 0.6, color: '#b91c1c', label: '60% or more' },
];

export const floodColor = (p) =>
  p == null ? NO_DATA : [...FLOOD_BANDS].reverse().find((b) => p >= b.min).color;

// SPI classes (WMO), dry to wet
export const SPI_BANDS = [
  { color: '#7f1d1d', label: 'extremely dry (-2 or lower)' },
  { color: '#dc2626', label: 'severely dry (-2 to -1.5)' },
  { color: '#f97316', label: 'moderately dry (-1.5 to -1)' },
  { color: '#f1f5f9', label: 'near normal (-1 to 1)' },
  { color: '#93c5fd', label: 'moderately wet (1 to 1.5)' },
  { color: '#3b82f6', label: 'very wet (1.5 to 2)' },
  { color: '#1e3a8a', label: 'extremely wet (2 or higher)' },
];

export function spiColor(v) {
  if (v == null) return NO_DATA;
  if (v <= -2) return SPI_BANDS[0].color;
  if (v <= -1.5) return SPI_BANDS[1].color;
  if (v <= -1) return SPI_BANDS[2].color;
  if (v <= 1) return SPI_BANDS[3].color;
  if (v <= 1.5) return SPI_BANDS[4].color;
  if (v <= 2) return SPI_BANDS[5].color;
  return SPI_BANDS[6].color;
}

// VCI (0 = worst on record for that month, 100 = best), conventional stress classes
export const VCI_BANDS = [
  { color: '#7f1d1d', label: 'under 10 (extreme stress)' },
  { color: '#dc2626', label: '10-20 (severe)' },
  { color: '#f97316', label: '20-30 (moderate)' },
  { color: '#facc15', label: '30-40 (mild)' },
  { color: '#34d399', label: '40 or higher (no stress)' },
];

export function vciColor(v) {
  if (v == null) return NO_DATA;
  if (v < 10) return VCI_BANDS[0].color;
  if (v < 20) return VCI_BANDS[1].color;
  if (v < 30) return VCI_BANDS[2].color;
  if (v < 40) return VCI_BANDS[3].color;
  return VCI_BANDS[4].color;
}
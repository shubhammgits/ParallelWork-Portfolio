// Unit formatting shared by the hero drawing, its controls and the owner's message.
export const UNITS = {
  mm: { short: 'mm', long: 'millimetres', step: '50 mm' },
  cm: { short: 'cm', long: 'centimetres', step: '5 cm' },
  in: { short: 'in', long: 'inches', step: 'about 2 in' },
};

export function value(mm, unit) {
  if (unit === 'cm') return mm / 10;
  if (unit === 'in') return Math.round((mm / 25.4) * 2) / 2; // nearest half inch
  return mm;
}

export function fmt(mm, unit) {
  return `${value(mm, unit)} ${UNITS[unit].short}`;
}

export function spoken(mm, unit) {
  return `${value(mm, unit)} ${UNITS[unit].long}`;
}

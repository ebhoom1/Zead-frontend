export const SHENOYS_LAYOUTS = {};

const ROW_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function buildRowLabel(index) {
  if (index < ROW_LETTERS.length) return ROW_LETTERS[index];
  const first = ROW_LETTERS[Math.floor(index / ROW_LETTERS.length) - 1];
  const second = ROW_LETTERS[index % ROW_LETTERS.length];
  return `${first}${second}`;
}

/**
 * Generate a theatre screen seat layout from user-defined tiers, row counts, and seats per row.
 */
export function buildGeneratedLayout({ screenName, format = '4K Digital', tiers = [] }) {
  let rowIndex = 0;
  let totalSeats = 0;

  const builtTiers = tiers.map((tier) => {
    const rowCount = Math.max(1, Math.min(26, Number(tier.rowsCount) || 1));
    const seatsPerRow = Math.max(1, Math.min(40, Number(tier.seatsPerRow) || 1));
    const hasCenterAisle = Boolean(tier.centerAisle) && seatsPerRow >= 4;
    const splitAt = Math.ceil(seatsPerRow / 2);

    const rows = [];
    for (let r = 0; r < rowCount; r += 1) {
      const label = buildRowLabel(rowIndex);
      rowIndex += 1;

      const cells = [];
      for (let s = 1; s <= seatsPerRow; s += 1) {
        cells.push(String(s).padStart(2, '0'));
        totalSeats += 1;
        if (hasCenterAisle && s === splitAt) {
          cells.push(null);
        }
      }
      rows.push({ label, cells });
    }

    return {
      name: String(tier.name || 'Standard').trim().toUpperCase(),
      price: Math.max(0, Number(tier.price) || 0),
      rows
    };
  });

  return {
    screenName,
    format,
    totalSeats,
    tiers: builtTiers,
    defaultSold: []
  };
}

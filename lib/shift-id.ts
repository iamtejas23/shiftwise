/** Ids that stay unique even when several shifts are made in the same millisecond. */
let counter = 0;

export function createShiftId(prefix = 'shift') {
  counter = (counter + 1) % 1_000_000;
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${counter}-${random}`;
}

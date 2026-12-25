/** "+0.12" or "−0.04". A value that rounds to zero has no sign. */
export function signed(v: number, digits: number): string {
  const size = Math.abs(v).toFixed(digits);
  return `${Number(size) === 0 ? "" : v > 0 ? "+" : "−"}${size}`;
}

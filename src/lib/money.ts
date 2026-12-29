const MAX_PENCE = 100_000_000_000;

/** "1,250.5" to 125050. Works on the text, since 19.99 * 100 is 1998.9999999999998. */
export function parsePounds(text: string) {
  const match = text.trim().replace(/^£\s*/, "").match(/^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  const pence = Number(match[1].replaceAll(",", "")) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return pence > 0 && pence <= MAX_PENCE ? pence : null;
}

export function formatPence(pence: number) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: pence % 100 === 0 ? 0 : 2,
  }).format(pence / 100);
}

/** For putting back into a text box. */
export const penceToInput = (pence: number) =>
  pence % 100 === 0 ? String(pence / 100) : (pence / 100).toFixed(2);

// All arithmetic is done in integer paise to avoid floating-point drift.
// The database stores numeric(12,2) rupees; postgres.js returns those as strings.

export type Paise = number;

export function toPaise(value: string | number | null | undefined): Paise {
  if (value === null || value === undefined || value === "") return 0;
  const s = typeof value === "number" ? value.toFixed(2) : value.trim();
  if (!/^-?\d+(\.\d{1,2})?$/.test(s)) throw new Error(`Invalid money value: ${value}`);
  const neg = s.startsWith("-");
  const [r, p = ""] = s.replace("-", "").split(".");
  const paise = Number(r) * 100 + Number((p + "00").slice(0, 2));
  return neg ? -paise : paise;
}

/** Paise → "1234.50" for writing to numeric columns. */
export function toRupeeString(paise: Paise): string {
  const neg = paise < 0;
  const abs = Math.abs(Math.round(paise));
  return `${neg ? "-" : ""}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

const inrWhole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrPaise = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Paise → "₹1,234" or "₹1,234.50". */
export function formatINR(paise: Paise): string {
  return (paise % 100 === 0 ? inrWhole : inrPaise).format(paise / 100);
}

/** Shortcut for DB rupee strings. */
export function formatRupees(value: string | number | null | undefined): string {
  return formatINR(toPaise(value));
}

export function discountPercent(price: Paise, sale: Paise | null): number {
  if (!sale || sale >= price) return 0;
  return Math.round(((price - sale) / price) * 100);
}

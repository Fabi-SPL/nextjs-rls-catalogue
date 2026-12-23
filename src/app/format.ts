import type { Part } from "@/db/schema";

const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2, useGrouping: false });

export const withUnit = (value: number | null, unit: string) =>
  value === null ? "not given" : `${number.format(value)} ${unit}`;

/** The rows of the compare table and of a part's data sheet, in one place and one order. */
export const SPECS: { label: string; value: (part: Part) => string }[] = [
  { label: "Maker", value: (p) => p.maker },
  { label: "Category", value: (p) => p.category },
  { label: "Wavelength", value: (p) => withUnit(p.wavelengthNm, "nm") },
  { label: "Bandwidth", value: (p) => withUnit(p.bandwidthGhz, "GHz") },
  { label: "Insertion loss", value: (p) => withUnit(p.insertionLossDb, "dB") },
  { label: "Maximum power", value: (p) => withUnit(p.maxPowerMw, "mW") },
];

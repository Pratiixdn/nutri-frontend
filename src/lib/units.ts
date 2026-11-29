// The API always speaks metric. Convert only at the form/display boundary.
export type UnitSystem = "metric" | "imperial";

const KG_PER_LB = 0.45359237;
const r1 = (n: number) => Math.round(n * 10) / 10;

export const kgToLb = (kg: number) => kg / KG_PER_LB;
export const lbToKg = (lb: number) => lb * KG_PER_LB;

export const cmToFtIn = (cm: number) => {
  const totalIn = cm / 2.54;
  let ft = Math.floor(totalIn / 12);
  let inch = Math.round(totalIn - ft * 12);
  if (inch === 12) {
    ft += 1;
    inch = 0;
  }
  return { ft, inch };
};
export const ftInToCm = (ft: number, inch: number) => (ft * 12 + inch) * 2.54;

export const weightUnit = (u: UnitSystem) => (u === "metric" ? "kg" : "lb");
export const toDisplayWeight = (kg: number, u: UnitSystem) => r1(u === "metric" ? kg : kgToLb(kg));
export const fromDisplayWeight = (v: number, u: UnitSystem) => (u === "metric" ? v : lbToKg(v));
export const formatWeight = (kg: number, u: UnitSystem) => `${toDisplayWeight(kg, u)} ${weightUnit(u)}`;

export const formatHeight = (cm: number, u: UnitSystem) => {
  if (u === "metric") return `${Math.round(cm)} cm`;
  const { ft, inch } = cmToFtIn(cm);
  return `${ft}′ ${inch}″`;
};

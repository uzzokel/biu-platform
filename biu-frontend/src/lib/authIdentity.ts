export type RoleKey =
  | "superadmin"
  | "admin1"
  | "parastatal_officer"
  | "department_officer"
  | "field_officer";

export const REGISTRATION_TIERS = [
  { value: "department_officer", label: "Department Officer", prefix: "DEP" },
  { value: "parastatal_officer", label: "Parastatal Officer", prefix: "PAR" },
  { value: "field_officer", label: "Field Officer", prefix: "FLD" },
  { value: "admin1", label: "Admin1", prefix: "ADM" },
] as const;

export const NIGERIA_STATES_AND_FCT = [
  { name: "Abia", abbr: "ABI" },
  { name: "Adamawa", abbr: "ADA" },
  { name: "Akwa Ibom", abbr: "AKW" },
  { name: "Anambra", abbr: "ANA" },
  { name: "Bauchi", abbr: "BAU" },
  { name: "Bayelsa", abbr: "BAY" },
  { name: "Benue", abbr: "BEN" },
  { name: "Borno", abbr: "BOR" },
  { name: "Cross River", abbr: "CRS" },
  { name: "Delta", abbr: "DEL" },
  { name: "Ebonyi", abbr: "EBO" },
  { name: "Edo", abbr: "EDO" },
  { name: "Ekiti", abbr: "EKI" },
  { name: "Enugu", abbr: "ENU" },
  { name: "FCT", abbr: "ABJ" },
  { name: "Gombe", abbr: "GOM" },
  { name: "Imo", abbr: "IMO" },
  { name: "Jigawa", abbr: "JIG" },
  { name: "Kaduna", abbr: "KAD" },
  { name: "Kano", abbr: "KAN" },
  { name: "Katsina", abbr: "KAT" },
  { name: "Kebbi", abbr: "KEB" },
  { name: "Kogi", abbr: "KOG" },
  { name: "Kwara", abbr: "KWA" },
  { name: "Lagos", abbr: "LAG" },
  { name: "Nasarawa", abbr: "NAS" },
  { name: "Niger", abbr: "NIG" },
  { name: "Ogun", abbr: "OGU" },
  { name: "Ondo", abbr: "OND" },
  { name: "Osun", abbr: "OSU" },
  { name: "Oyo", abbr: "OYO" },
  { name: "Plateau", abbr: "PLA" },
  { name: "Rivers", abbr: "RIV" },
  { name: "Sokoto", abbr: "SOK" },
  { name: "Taraba", abbr: "TAR" },
  { name: "Yobe", abbr: "YOB" },
  { name: "Zamfara", abbr: "ZAM" },
] as const;

export function previewUsername(
  roleKey: (typeof REGISTRATION_TIERS)[number]["value"],
  stateName: string,
  seq = 1
): string {
  const prefix = REGISTRATION_TIERS.find((t) => t.value === roleKey)?.prefix ?? "USR";
  const abbr = NIGERIA_STATES_AND_FCT.find((s) => s.name === stateName)?.abbr ?? "GEN";
  return `${prefix}-${abbr}-${String(seq).padStart(3, "0")}`;
}

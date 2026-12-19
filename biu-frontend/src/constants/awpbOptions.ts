export const AWPB_COMPONENTS = [
  "Project Management",
  "Agribusiness Incubation",
  "Monitoring and Evaluation",
  "Civil Works",
  "Capacity Building",
  "Climate Resilient",
] as const;

// FMITI departments as referenced in TIIU (adjust/extend to match your exact departmental list)
export const FMITI_DEPARTMENTS = [
  "Planning, Research & Statistics (PRS)",
  "Finance & Accounts",
  "Human Resource Management",
  "Procurement",
  "Legal Services",
  "Reform Coordination & Service Delivery (SERVICOM)",
  "Investment Promotion",
  "Trade & Treaties",
  "Industrial Development",
  "Commodities & Export Development",
  "MSMEs & Cooperative Development",
  "Internal Audit",
  "Press & Public Relations",
] as const;

export const AWPB_CATEGORIES = [
  "Civil Works",
  "Goods & Equipment",
  "Management & Personnel",
  "Consultancy & Services",
  "Training & Workshop",
  "Grants & Support",
] as const;

export const NIGERIA_STATES_AND_HQ = [
  "HQ",
  "FCT",
  "Abia",
  "Adamawa",
  "Akwa Ibom",
  "Anambra",
  "Bauchi",
  "Bayelsa",
  "Benue",
  "Borno",
  "Cross River",
  "Delta",
  "Ebonyi",
  "Edo",
  "Ekiti",
  "Enugu",
  "Gombe",
  "Imo",
  "Jigawa",
  "Kaduna",
  "Kano",
  "Katsina",
  "Kebbi",
  "Kogi",
  "Kwara",
  "Lagos",
  "Nasarawa",
  "Niger",
  "Ogun",
  "Ondo",
  "Osun",
  "Oyo",
  "Plateau",
  "Rivers",
  "Sokoto",
  "Taraba",
  "Yobe",
  "Zamfara",
] as const;

export const AWPB_CURRENCIES = [
  { code: "NGN", symbol: "₦", label: "₦ — Naira (NGN)" },
  { code: "USD", symbol: "$", label: "$ — US Dollar (USD)" },
  { code: "EUR", symbol: "€", label: "€ — Euro (EUR)" },
] as const;

export function generateActivityCode(period = "2026"): string {
  const cleanPeriod = period.replace(/[^A-Za-z0-9]/g, "").toUpperCase() || "2026";
  const rand = Math.floor(1000 + Math.random() * 9000);
  const stamp = Date.now().toString(36).slice(-3).toUpperCase();
  return `AWPB-${cleanPeriod}-${stamp}${rand}`;
}
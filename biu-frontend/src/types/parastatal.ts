export const NIGERIAN_STATES = [
  "Abia", "Adamawa", "Akwa Ibom", "Anambra", "Bauchi", "Bayelsa", "Benue", "Borno",
  "Cross River", "Delta", "Ebonyi", "Edo", "Ekiti", "Enugu", "FCT - Abuja", "Gombe",
  "Imo", "Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Kogi", "Kwara", "Lagos",
  "Nasarawa", "Niger", "Ogun", "Ondo", "Osun", "Oyo", "Plateau", "Rivers",
  "Sokoto", "Taraba", "Yobe", "Zamfara",
] as const;

export interface FmitiAgency {
  code: string;
  name: string;
  category: string;
  icon: string;
}

export const FMITI_AGENCIES: FmitiAgency[] = [
  { code: "cac", name: "Corporate Affairs Commission (CAC)", category: "Business Regulation, Standards & Compliance", icon: "🏢" },
  { code: "boi", name: "Bank of Industry (BOI)", category: "Investment & Enterprise Promotion", icon: "💳" },
  { code: "smedan", name: "Small & Medium Enterprises Development Agency (SMEDAN)", category: "Investment & Enterprise Promotion", icon: "🌱" },
  { code: "nepc", name: "Nigerian Export Promotion Council (NEPC)", category: "Trade, Export & Free Zone Regulations", icon: "🌐" },
  { code: "son", name: "Standards Organisation of Nigeria (SON)", category: "Business Regulation, Standards & Compliance", icon: "📜" },
  { code: "nipc", name: "Nigerian Investment Promotion Commission (NIPC)", category: "Investment & Enterprise Promotion", icon: "📈" },
  { code: "nepza", name: "Nigeria Export Processing Zones Authority (NEPZA)", category: "Trade, Export & Free Zone Regulations", icon: "⚡" },
  { code: "ogfza", name: "Oil and Gas Free Zones Authority (OGFZA)", category: "Trade, Export & Free Zone Regulations", icon: "🛢️" },
  { code: "nce", name: "Nigeria Commodities Exchange (NCE)", category: "Trade, Export & Free Zone Regulations", icon: "🌾" },
  { code: "frcn", name: "Financial Reporting Council of Nigeria (FRCN)", category: "Business Regulation, Standards & Compliance", icon: "📑" },
  { code: "cld", name: "Commercial Law Department (IP Registry)", category: "Business Regulation, Standards & Compliance", icon: "💡" },
  { code: "itf", name: "Industrial Training Fund (ITF)", category: "Industrial Training & Capacity Building", icon: "🎓" },
  { code: "nsdc", name: "National Sugar Development Council (NSDC)", category: "Industrial Training & Capacity Building", icon: "🧪" },
  { code: "naddc", name: "National Automotive Design and Development Council (NADDC)", category: "Industrial Training & Capacity Building", icon: "🚗" },
  { code: "litfcmb", name: "Lagos International Trade Fair Complex Board (LITFCMB)", category: "Infrastructure Management", icon: "🏛️" },
  { code: "tbsmb", name: "Tafawa Balewa Square Management Board (TBSMB)", category: "Infrastructure Management", icon: "🏟️" },
];

export interface ParastatalRecord {
  id: number;
  parastatal_code: string;
  company_name: string;
  registration_number: string;
  registration_date: string;
  state: string;
  sector: string;
  address: string;
  record_year: string;
  key_result_area: string;
  objective: string;
  kpi_title: string;  baseline_value: number;

  target_value: number;
  achieved_value: number;
  achievement_rate: number;
  reporting_period: string;
  narrative: string;
  legal_status: string;
  share_capital: number;
  loan_amount: number;
  disbursement_status: string;
  active_status: string;
  commodity_or_product: string;
  cert_or_license_status: string;
  employee_count: number;
  extra_payload: Record<string, unknown>;
  created_at: string;
}

export interface ParastatalRecordCreateInput {
  parastatal_code: string;
  company_name: string;
  registration_number: string;
  registration_date: string;
  state: string;
  sector: string;
  address?: string;
  record_year: string;
  key_result_area: string;
  objective: string;
  kpi_title: string;  baseline_value: number;

  target_value: number;
  achieved_value: number;
  reporting_period: string;
  narrative?: string;
  legal_status?: string;
  share_capital?: number;
  loan_amount?: number;
  disbursement_status?: string;
  active_status?: string;
  commodity_or_product?: string;
  cert_or_license_status?: string;
  employee_count?: number;
  extra_payload?: Record<string, unknown>;
}
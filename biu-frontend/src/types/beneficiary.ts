export type EnterpriseType =
  | "Individual"
  | "Sole Proprietorship"
  | "Group / Cooperative"
  | "Registered Enterprise";

export interface ParastatalLookupResult {
  found: boolean;
  source?: string; // e.g., "CAC / Parastatals Registry"
  rc_number: string;
  company_name?: string;
  state?: string;
  sector?: string;
  address?: string;
  registration_year?: string;
  legal_status?: string;
  message?: string;
}

export interface BeneficiaryRecord {
  id: number;
  beneficiary_business_id: string;
  name: string; // User / Owner / Group name
  rc_number?: string;
  state: string;
  lga: string;
  address: string;
  enterprise_type: EnterpriseType | string;
  cluster_sector: string;
  year_of_registration: string;
  gender: string;
  age: number | null;
  education: string;
  annual_turnover: number;
  year: string;
  image_url?: string | null;
  gps_latitude?: number | null;
  gps_longitude?: number | null;
  registering_officer_id: string;
  officer_state: string;
  created_at?: string;
  phone_number?: string | null;
}

export interface BeneficiaryCreateInput {
  beneficiary_business_id: string;
  name: string;
  phone_number?: string;
  rc_number?: string;
  state: string;
  lga: string;
  address: string;
  enterprise_type: string;
  cluster_sector: string;
  year_of_registration: string;
  gender: string;
  age: number | null;
  education: string;
  annual_turnover: number;
  year: string;
  image_file?: File | null;
  gps_latitude?: number | null;
  gps_longitude?: number | null;
  registering_officer_id: string;
  officer_state: string;
}
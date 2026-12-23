export interface StreamlitAppConfig {
  title: string;
  url: string;
  scope?: "odk" | "parastatal" | "department";
}

export const STREAMLIT_APPS: Record<string, StreamlitAppConfig> = {
  odk: {
    title: "ODK Impact & Forecasting Model",
    url: "https://boston-house-price-prediction-6n58.onrender.com",
    scope: "odk",
  },
  son: {
    title: "SON Product Quality Analytics Model",
    url: "https://son-quality-ml.onrender.com",
    scope: "parastatal",
  },
  boi: {
    title: "BOI Credit Risk & Loan Scoring Engine",
    url: "https://boi-credit-scoring.onrender.com",
    scope: "parastatal",
  },
  departments: {
    title: "Departmental Performance Forecast Model",
    url: "https://departmental-forecast.onrender.com",
    scope: "department",
  },
};

export function getStreamlitApp(key: string): StreamlitAppConfig | null {
  return STREAMLIT_APPS[key] || null;
}
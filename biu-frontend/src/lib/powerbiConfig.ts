export interface PowerBIReportConfig {
  reportId: string;
  groupId?: string;
  pageName?: string;
  sectionId?: string;
  isDashboard?: boolean;
  label?: string;
  /** Optional override for Publish-to-web (`https://app.powerbi.com/view?r=...`) */
  publishToWebUrl?: string;
}

export const POWERBI_REPORTS: Record<string, PowerBIReportConfig> = {
  odk: {
    label: "ODK Field Telemetry",
    reportId: "32ab744b-dec3-4598-8eba-1fc26f298fb6",
    groupId: "", // Fill if inside a workspace
    sectionId: "8aff4dc4bee36e9c7e6b",
    isDashboard: false,
  },
  departments: {
    label: "Departments Performance",
    reportId: "",
    isDashboard: false,
  },
  parastatals: {
    label: "Parastatals Performance",
    reportId: "",
    isDashboard: false,
  },
};

export function getPowerBIEmbedUrl(key: string): string {
  const config = POWERBI_REPORTS[key];
  if (!config) return "";
  if (config.publishToWebUrl) return config.publishToWebUrl;
  if (!config.reportId) return "";

  const embedType = config.isDashboard ? "dashboardEmbed" : "reportEmbed";
  const idParam = config.isDashboard ? "dashboardId" : "reportId";

  const params = new URLSearchParams({
    [idParam]: config.reportId,
    autoAuth: "true",
  });

  if (config.groupId) params.set("groupId", config.groupId);
  if (config.sectionId) params.set("sectionId", config.sectionId);
  if (config.pageName && !config.isDashboard) {
    params.set("pageName", config.pageName);
  }

  return `https://app.powerbi.com/${embedType}?${params.toString()}`;
}
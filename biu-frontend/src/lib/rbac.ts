export type RoleKey =
  | "superadmin"
  | "admin1"
  | "parastatal_officer"
  | "department_officer"
  | "field_officer";

export interface RoleCapabilities {
  workspace: "full" | "input" | "read" | "none";
  analyticsHub: boolean;
  odkSpace: "full" | "read" | "input" | "none";
  deptSpace: "full" | "read" | "department" | "none";
  parastatalSpace: "full" | "read" | "parastatal" | "none";
  mutations: "all" | "inputs" | "none";
  exportPrint: boolean;
  userApproval: boolean;
}

export function normalizeRole(role?: string | null): RoleKey | null {
  if (!role) return null;
  const key = role.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (key === "superadmin") return "superadmin";
  if (key === "admin1" || key === "admin_1") return "admin1";
  if (key === "parastatal_officer") return "parastatal_officer";
  if (key === "department_officer") return "department_officer";
  if (key === "field_officer") return "field_officer";
  return null;
}

export function getCapabilities(role?: string | null): RoleCapabilities {
  switch (normalizeRole(role)) {
    case "superadmin":
      return {
        workspace: "full",
        analyticsHub: true,
        odkSpace: "full",
        deptSpace: "full",
        parastatalSpace: "full",
        mutations: "all",
        exportPrint: true,
        userApproval: true,
      };
    case "admin1":
      return {
        workspace: "input",
        analyticsHub: true,
        odkSpace: "input",
        deptSpace: "full",
        parastatalSpace: "full",
        mutations: "inputs",
        exportPrint: false,
        userApproval: false,
      };
    case "parastatal_officer":
      return {
        workspace: "input",
        analyticsHub: false,
        odkSpace: "input",
        deptSpace: "full",
        parastatalSpace: "parastatal",
        mutations: "inputs",
        exportPrint: false,
        userApproval: false,
      };
    case "department_officer":
      return {
        workspace: "input",
        analyticsHub: false,
        odkSpace: "input",
        deptSpace: "department",
        parastatalSpace: "full",
        mutations: "inputs",
        exportPrint: false,
        userApproval: false,
      };
    case "field_officer":
      return {
        workspace: "input",
        analyticsHub: false,
        odkSpace: "input",
        deptSpace: "full",
        parastatalSpace: "full",
        mutations: "inputs",
        exportPrint: false,
        userApproval: false,
      };
    default:
      return {
        workspace: "none",
        analyticsHub: false,
        odkSpace: "none",
        deptSpace: "none",
        parastatalSpace: "none",
        mutations: "none",
        exportPrint: false,
        userApproval: false,
      };
  }
}

export function getDefaultRouteForRole(role?: string | null): string {
  switch (normalizeRole(role)) {
    case "superadmin":
      return "/admin/approvals";
    case "admin1":
      return "/analytics";
    case "department_officer":
      return "/departments";
    case "parastatal_officer":
      return "/parastatals";
    case "field_officer":
      return "/field-odk";
    default:
      return "/";
  }
}
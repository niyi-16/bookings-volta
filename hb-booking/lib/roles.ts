// Staff roles and what each one can do. Shared by server code and pages.

export const ROLES = {
  admin: { label: "Admin", about: "Everything, plus staff roles and exports" },
  coordinator: { label: "Coordinator", about: "Sign-offs, members and setup codes" },
  trainer: { label: "Trainer", about: "Add sign-offs only" },
} as const;

export type Role = keyof typeof ROLES;
export type Permission = "signoffs" | "members" | "export" | "roles";

const PERMISSIONS: Record<Role, readonly Permission[]> = {
  admin: ["signoffs", "members", "export", "roles"],
  coordinator: ["signoffs", "members"],
  trainer: ["signoffs"],
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && value in ROLES;
}

export function can(role: Role | null | undefined, permission: Permission) {
  return !!role && PERMISSIONS[role].includes(permission);
}

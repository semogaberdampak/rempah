import type { Role } from "@/lib/types";

export const ROLE_LABEL: Record<Role, string> = {
  KARYAWAN: "Karyawan",
  HRD: "HRD",
  OWNER: "Owner",
  ADMIN: "Admin",
};

export const ROLE_DESCRIPTION: Record<Role, string> = {
  KARYAWAN: "Presensi harian dan pengajuan lembur.",
  HRD: "Rekap presensi, persetujuan, dan penggajian.",
  OWNER: "Semua akses HRD plus pengelolaan promo.",
  ADMIN: "Akses penuh, akun, role, dan lokasi kantor.",
};

export function isStaff(role: Role): boolean {
  return role === "HRD" || role === "OWNER" || role === "ADMIN";
}

export function isOwnerOrAdmin(role: Role): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function canManageUsers(role: Role): boolean {
  return role === "ADMIN";
}

export const STAFF_ROLES: Role[] = ["HRD", "OWNER", "ADMIN"];
export const OWNER_ROLES: Role[] = ["OWNER", "ADMIN"];

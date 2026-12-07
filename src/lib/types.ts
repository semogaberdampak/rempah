export type Role = "KARYAWAN" | "HRD" | "OWNER" | "ADMIN";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED";
export type LeaveType = "CUTI" | "IZIN" | "SAKIT";
export type AllowanceKind = "FIXED" | "PERCENT";

export type Profile = {
  id: string;
  employee_code: string;
  full_name: string;
  email: string;
  role: Role;
  department: string | null;
  phone: string | null;
  base_salary: string;
  joined_at: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Office = {
  id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  radius_m: number;
  max_accuracy_m: number;
  work_start: string;
  work_end: string;
  late_grace_minutes: number;
  map_url: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Attendance = {
  id: string;
  user_id: string;
  office_id: string | null;
  work_date: string;
  clock_in_at: string | null;
  clock_in_distance_m: number | null;
  clock_out_at: string | null;
  late_minutes: number;
  early_leave_minutes: number;
  work_minutes: number | null;
  note: string | null;
};

export type OvertimeRequest = {
  id: string;
  user_id: string;
  work_date: string;
  start_at: string;
  end_at: string;
  minutes: number;
  reason: string;
  status: RequestStatus;
  created_at: string;
  reviewed_at: string | null;
};

export type LeaveRequest = {
  id: string;
  user_id: string;
  type: LeaveType;
  start_date: string;
  end_date: string;
  days: number;
  reason: string;
  status: RequestStatus;
  created_at: string;
};

export type Allowance = {
  id: string;
  name: string;
  kind: AllowanceKind;
  amount: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Promo = {
  id: string;
  title: string;
  description: string | null;
  image_url: string;
  map_url: string;
  starts_at: string | null;
  ends_at: string | null;
  is_active: boolean;
  created_at: string;
};

export type AttendanceWithProfile = Attendance & {
  profiles: Pick<Profile, "full_name" | "employee_code" | "department"> | null;
};

export type OvertimeWithProfile = OvertimeRequest & {
  profiles: Pick<Profile, "full_name" | "employee_code"> | null;
};

export type LeaveWithProfile = LeaveRequest & {
  profiles: Pick<Profile, "full_name" | "employee_code"> | null;
};

import type { Allowance, Profile } from "@/lib/types";

/**
 * Single source of truth for the salary formula shown to HRD.
 * Adjust these constants (and the explanation on the payroll page) together.
 */
export const PAYROLL_RULES = {
  overtimeHourlyDivisor: 173,
  unpaidLeaveDivisor: 22,
  latePenaltyPerMinute: 1_000,
} as const;

export type PayrollInput = {
  attendanceDays: number;
  lateMinutes: number;
  overtimeMinutes: number;
  unpaidLeaveDays: number;
};

export type PayrollAllowanceLine = {
  name: string;
  kind: Allowance["kind"];
  value: number;
};

export type PayrollBreakdown = {
  profile: Profile;
  baseSalary: number;
  allowanceLines: PayrollAllowanceLine[];
  allowanceTotal: number;
  attendanceDays: number;
  lateMinutes: number;
  latePenalty: number;
  overtimeMinutes: number;
  overtimePay: number;
  unpaidLeaveDays: number;
  unpaidLeaveDeduction: number;
  gross: number;
  deductions: number;
  net: number;
};

export function computePayroll(
  profile: Profile,
  allowances: Allowance[],
  input: PayrollInput,
): PayrollBreakdown {
  const baseSalary = Number(profile.base_salary) || 0;

  const allowanceLines = allowances
    .filter((a) => a.is_active)
    .map((a) => {
      const amount = Number(a.amount) || 0;
      return {
        name: a.name,
        kind: a.kind,
        value:
          a.kind === "PERCENT"
            ? Math.round((baseSalary * amount) / 100)
            : Math.round(amount),
      };
    });

  const allowanceTotal = allowanceLines.reduce((sum, line) => sum + line.value, 0);
  const overtimePay = Math.round(
    (baseSalary / PAYROLL_RULES.overtimeHourlyDivisor) *
      (input.overtimeMinutes / 60),
  );
  const latePenalty = input.lateMinutes * PAYROLL_RULES.latePenaltyPerMinute;
  const unpaidLeaveDeduction = Math.round(
    (baseSalary / PAYROLL_RULES.unpaidLeaveDivisor) * input.unpaidLeaveDays,
  );

  const gross = baseSalary + allowanceTotal + overtimePay;
  const deductions = latePenalty + unpaidLeaveDeduction;

  return {
    profile,
    baseSalary,
    allowanceLines,
    allowanceTotal,
    attendanceDays: input.attendanceDays,
    lateMinutes: input.lateMinutes,
    latePenalty,
    overtimeMinutes: input.overtimeMinutes,
    overtimePay,
    unpaidLeaveDays: input.unpaidLeaveDays,
    unpaidLeaveDeduction,
    gross,
    deductions,
    net: gross - deductions,
  };
}

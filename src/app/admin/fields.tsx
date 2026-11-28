import type { ComponentProps, ReactNode } from "react";

export function Field({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return <label className="block text-sm font-semibold">{label}<input {...props} className="admin-input" /></label>;
}

export function Select({ label, children, ...props }: ComponentProps<"select"> & { label: string; children: ReactNode }) {
  return <label className="block text-sm font-semibold">{label}<select {...props} className="admin-input">{children}</select></label>;
}

export const moneyInput = (value: number | null) => value === null ? "" : (value / 100).toFixed(2).replace(".", ",");

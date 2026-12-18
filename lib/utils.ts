import type { MemberTone } from "./types";

export function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function formatTHB(amount: number, options?: { decimals?: boolean }) {
  const decimals =
    options?.decimals ?? Math.abs(amount % 1) > 0.004 ? true : false;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : 0,
  }).format(amount);
}

export function thb(amount: number, options?: { decimals?: boolean }) {
  const value = Math.abs(amount);
  return `฿${formatTHB(value, options)}`;
}

const dateFormatter = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Bangkok",
});

const shortDateFormatter = new Intl.DateTimeFormat("th-TH", {
  day: "numeric",
  month: "short",
  timeZone: "Asia/Bangkok",
});

export function formatDateTime(iso: string) {
  return `${dateFormatter.format(new Date(iso))} น.`;
}

export function formatShortDate(iso: string) {
  return shortDateFormatter.format(new Date(iso));
}

export function relativeDate(iso: string) {
  const then = new Date(iso).getTime();
  const now = Date.now();
  const diff = Math.max(0, now - then);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "เมื่อสักครู่";
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "เมื่อวาน";
  if (days < 7) return `${days} วันที่แล้ว`;
  return formatShortDate(iso);
}

export function initialsOf(name: string) {
  return name.trim().charAt(0).toUpperCase() || "?";
}

export function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

const MEMBER_TONES: MemberTone[] = [
  "blue",
  "green",
  "amber",
  "rose",
  "violet",
  "slate",
  "teal",
];

/** Deterministic avatar tone for a member id. */
export function toneForId(id: string): MemberTone {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) % 1000003;
  }
  return MEMBER_TONES[hash % MEMBER_TONES.length];
}

export function maskAccount(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 4) return value;
  return `xxx-x-${digits.slice(-4)}`;
}

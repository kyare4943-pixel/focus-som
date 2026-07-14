import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
} from "date-fns";

export const DAY_KEY = "yyyy-MM-dd";

export function dayKey(date: Date | string): string {
  return format(typeof date === "string" ? parseISO(date) : date, DAY_KEY);
}

export function todayKey(): string {
  return dayKey(new Date());
}

/** Monday-based week */
export function weekStart(date: Date = new Date()): Date {
  return startOfWeek(date, { weekStartsOn: 1 });
}

export function weekEnd(date: Date = new Date()): Date {
  return endOfWeek(date, { weekStartsOn: 1 });
}

export function weekDays(date: Date = new Date()): Date[] {
  return eachDayOfInterval({ start: weekStart(date), end: weekEnd(date) });
}

export function monthGrid(date: Date): Date[] {
  const start = weekStart(startOfMonth(date));
  const end = endOfWeek(endOfMonth(date), { weekStartsOn: 1 });
  return eachDayOfInterval({ start, end });
}

export function minutesToHm(minutes: number): { h: number; m: number } {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return { h, m };
}

export function daysUntil(isoDate: string): number {
  return differenceInCalendarDays(parseISO(isoDate), new Date());
}

export { addDays, subDays, isSameDay, isSameMonth, isToday, parseISO, format };

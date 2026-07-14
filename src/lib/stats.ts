import type { DayStat, FocusSession, Goal } from "../types/models";
import { addDays, dayKey, subDays, todayKey, weekDays, weekStart } from "./dates";

export interface FocusTotals {
  todayMinutes: number;
  weekMinutes: number;
  monthMinutes: number;
  totalMinutes: number;
  totalSessions: number;
  currentStreak: number;
  longestStreak: number;
  bestDay: DayStat | null;
}

function completedFocus(sessions: FocusSession[]): FocusSession[] {
  return sessions.filter((s) => s.kind === "focus" && s.completed);
}

/** Minutes per day, keyed yyyy-MM-dd */
export function minutesByDay(sessions: FocusSession[]): Map<string, DayStat> {
  const map = new Map<string, DayStat>();
  for (const s of completedFocus(sessions)) {
    const key = dayKey(s.endedAt);
    const entry = map.get(key) ?? { date: key, minutes: 0, sessions: 0 };
    entry.minutes += s.duration;
    entry.sessions += 1;
    map.set(key, entry);
  }
  return map;
}

export function minutesOnDay(sessions: FocusSession[], date: Date | string): number {
  const key = typeof date === "string" ? date : dayKey(date);
  return minutesByDay(sessions).get(key)?.minutes ?? 0;
}

export function computeStreaks(sessions: FocusSession[]): {
  current: number;
  longest: number;
} {
  const days = minutesByDay(sessions);
  if (days.size === 0) return { current: 0, longest: 0 };

  // Current: walk back from today (today itself optional-in-progress).
  let current = 0;
  let cursor = new Date();
  if (!days.has(dayKey(cursor))) cursor = subDays(cursor, 1);
  while (days.has(dayKey(cursor))) {
    current += 1;
    cursor = subDays(cursor, 1);
  }

  // Longest: scan sorted keys.
  const sorted = [...days.keys()].sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const key of sorted) {
    if (prev !== null && dayKey(addDays(new Date(prev + "T12:00:00"), 1)) === key) {
      run += 1;
    } else {
      run = 1;
    }
    longest = Math.max(longest, run);
    prev = key;
  }
  return { current, longest };
}

export function computeTotals(sessions: FocusSession[]): FocusTotals {
  const focus = completedFocus(sessions);
  const days = minutesByDay(sessions);
  const today = todayKey();
  const monthPrefix = today.slice(0, 7);
  const week = new Set(weekDays().map((d) => dayKey(d)));

  let todayMinutes = 0;
  let weekMinutes = 0;
  let monthMinutes = 0;
  let totalMinutes = 0;
  let bestDay: DayStat | null = null;

  for (const stat of days.values()) {
    totalMinutes += stat.minutes;
    if (stat.date === today) todayMinutes = stat.minutes;
    if (week.has(stat.date)) weekMinutes += stat.minutes;
    if (stat.date.startsWith(monthPrefix)) monthMinutes += stat.minutes;
    if (!bestDay || stat.minutes > bestDay.minutes) bestDay = stat;
  }

  const streaks = computeStreaks(sessions);
  return {
    todayMinutes,
    weekMinutes,
    monthMinutes,
    totalMinutes,
    totalSessions: focus.length,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    bestDay,
  };
}

/** Last n days as an ordered array ending today */
export function lastNDays(sessions: FocusSession[], n: number): DayStat[] {
  const days = minutesByDay(sessions);
  const out: DayStat[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const key = dayKey(subDays(new Date(), i));
    out.push(days.get(key) ?? { date: key, minutes: 0, sessions: 0 });
  }
  return out;
}

/** Current week per-day stats (Mon..Sun) */
export function currentWeek(sessions: FocusSession[]): DayStat[] {
  const days = minutesByDay(sessions);
  return weekDays().map((d) => {
    const key = dayKey(d);
    return days.get(key) ?? { date: key, minutes: 0, sessions: 0 };
  });
}

/**

 * Percent change of this week's focus minutes vs the previous week
 * (same span Monday→today vs previous Monday→same weekday).
 */
export function weekTrend(sessions: FocusSession[]): number | null {
  const days = minutesByDay(sessions);
  const start = weekStart();
  const today = new Date();
  let thisWeek = 0;
  let lastWeek = 0;
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i);
    if (day > today) break;
    thisWeek += days.get(dayKey(day))?.minutes ?? 0;
    lastWeek += days.get(dayKey(subDays(day, 7)))?.minutes ?? 0;
  }
  if (lastWeek === 0) return thisWeek > 0 ? null : 0;
  return Math.round(((thisWeek - lastWeek) / lastWeek) * 100);
}

/* ---------- goals ---------- */

export function goalMinutes(
  sessions: FocusSession[],
  goalId: string,
): { today: number; week: number } {
  const today = todayKey();
  const week = new Set(weekDays().map((d) => dayKey(d)));
  let todayMin = 0;
  let weekMin = 0;
  for (const s of completedFocus(sessions)) {
    if (s.goalId !== goalId) continue;
    const key = dayKey(s.endedAt);
    if (key === today) todayMin += s.duration;
    if (week.has(key)) weekMin += s.duration;
  }
  return { today: todayMin, week: weekMin };
}

export function goalCompletionPercent(goal: Goal, sessions: FocusSession[]): number {
  if (goal.completed) return 100;
  const { week } = goalMinutes(sessions, goal.id);
  if (goal.weeklyTarget <= 0) return 0;
  return Math.min(100, Math.round((week / goal.weeklyTarget) * 100));
}

export function goalsCompletionRate(goals: Goal[]): number {
  if (goals.length === 0) return 0;
  return Math.round((goals.filter((g) => g.completed).length / goals.length) * 100);
}

/**
 * @file taskPlanner.ts
 * @purpose Rolling Planner helpers (density modes, day range, capacity %, grouping).
 * @dependencies Scheduler.addDays, taskToday membership helpers
 * @usedBy PlannerView, settings, main loadSettings, Vitest
 *
 * // [EXTENSIBILITY]: Planner day assignment reuses moveTaskToDay → `scheduled`
 * // only. Capacity % = sum(estimate_hours) / Settings hours-per-day. Density
 * // modes (Daily / Weekly / Monthly) control visible columns; no recurrence
 * // projections in v1.
 */

import { addDays } from "../engine/Scheduler";
import {
	isCompletedTaskStatus,
	type IsoDate,
	type TaskStatusOption,
} from "../models/types";
import {
	isTaskForLogicalDay,
	isTaskPlanOverdue,
	taskPlanDay,
	type TaskPlanDayFields,
} from "./taskToday";

/** Planner chrome density: how many day columns are shown. */
export type PlannerDensityMode = "daily" | "weekly" | "monthly";

/** Default density (matches prior 7-day rolling window). */
export const DEFAULT_PLANNER_DENSITY_MODE: PlannerDensityMode = "weekly";

/** Default Monthly horizon length (today + following days). */
export const DEFAULT_PLANNER_DAY_COUNT = 28;
/** Minimum Monthly horizon (Settings). */
export const MIN_PLANNER_DAY_COUNT = 14;
/** Soft cap for Monthly Settings / layout. */
export const MAX_PLANNER_DAY_COUNT = 31;

/** Fixed Weekly horizon. */
export const PLANNER_WEEKLY_DAY_COUNT = 7;
/** Fixed Daily horizon. */
export const PLANNER_DAILY_DAY_COUNT = 1;

/** Readable day-column min width (px) for Weekly / Monthly horizontal scroll. */
export const PLANNER_COLUMN_MIN_WIDTH_PX = 200;

/** Minimal fields for Planner grouping + capacity. */
export interface TaskPlannerFields extends TaskPlanDayFields {
	title?: string;
	id?: string;
	estimateHours?: number;
}

/**
 * Clamp Monthly planner day-count to {@link MIN_PLANNER_DAY_COUNT}..{@link MAX_PLANNER_DAY_COUNT}.
 */
export function normalisePlannerDayCount(
	raw: unknown,
	fallback = DEFAULT_PLANNER_DAY_COUNT,
): number {
	const n = typeof raw === "number" ? raw : Number(raw);
	if (!Number.isFinite(n)) {
		return fallback;
	}
	const days = Math.floor(n);
	if (days < MIN_PLANNER_DAY_COUNT) {
		return MIN_PLANNER_DAY_COUNT;
	}
	if (days > MAX_PLANNER_DAY_COUNT) {
		return MAX_PLANNER_DAY_COUNT;
	}
	return days;
}

/**
 * Safe density mode from Settings / data.json (unknown → Weekly).
 */
export function normalisePlannerDensityMode(raw: unknown): PlannerDensityMode {
	if (raw === "daily" || raw === "weekly" || raw === "monthly") {
		return raw;
	}
	return DEFAULT_PLANNER_DENSITY_MODE;
}

/**
 * Visible day-column count for a density mode.
 * Daily = 1, Weekly = 7, Monthly = Settings {@link normalisePlannerDayCount}.
 */
export function plannerVisibleDayCount(
	mode: PlannerDensityMode,
	monthlyDayCount: unknown,
): number {
	switch (normalisePlannerDensityMode(mode)) {
		case "daily":
			return PLANNER_DAILY_DAY_COUNT;
		case "weekly":
			return PLANNER_WEEKLY_DAY_COUNT;
		case "monthly":
			return normalisePlannerDayCount(monthlyDayCount);
		default:
			return PLANNER_WEEKLY_DAY_COUNT;
	}
}

/**
 * Inclusive rolling ISO day list starting at `startDay` for `dayCount` days.
 * Accepts 1..{@link MAX_PLANNER_DAY_COUNT} (Daily uses 1; does not force Monthly min).
 */
export function plannerDayRange(startDay: IsoDate, dayCount: number): IsoDate[] {
	const raw = typeof dayCount === "number" ? dayCount : Number(dayCount);
	const count = !Number.isFinite(raw)
		? PLANNER_WEEKLY_DAY_COUNT
		: Math.min(MAX_PLANNER_DAY_COUNT, Math.max(1, Math.floor(raw)));
	const days: IsoDate[] = [];
	for (let i = 0; i < count; i += 1) {
		days.push(i === 0 ? startDay : addDays(startDay, i));
	}
	return days;
}

/**
 * Days offered in the Plan-for fallback select (at least a week ahead).
 */
export function plannerPlanForDayRange(
	startDay: IsoDate,
	visibleDayCount: number,
): IsoDate[] {
	const visible = Number.isFinite(visibleDayCount)
		? Math.max(1, Math.floor(visibleDayCount))
		: PLANNER_WEEKLY_DAY_COUNT;
	return plannerDayRange(startDay, Math.max(visible, PLANNER_WEEKLY_DAY_COUNT));
}

/**
 * Incomplete tasks with no plan day (neither scheduled nor due date).
 * Used for the Planner Unplanned rail.
 */
export function isUnplannedTask(
	task: TaskPlanDayFields,
	statuses?: readonly TaskStatusOption[],
): boolean {
	if (task.status != null && isCompletedTaskStatus(task.status, statuses)) {
		return false;
	}
	return taskPlanDay(task) == null;
}

/**
 * Tasks shown in a Planner day column.
 * - On `logicalToday`: plan day equals today, or incomplete overdue plan days.
 * - On later days: exact plan-day match only (no projections).
 * Completed tasks are excluded when `hideCompleted` is true (default).
 */
export function filterPlannerDayTasks<T extends TaskPlannerFields>(
	tasks: readonly T[],
	day: IsoDate,
	logicalToday: IsoDate,
	statuses?: readonly TaskStatusOption[],
	hideCompleted = true,
): T[] {
	const matched = tasks.filter((task) => {
		if (
			hideCompleted &&
			task.status != null &&
			isCompletedTaskStatus(task.status, statuses)
		) {
			return false;
		}
		if (day === logicalToday) {
			return (
				isTaskForLogicalDay(task, day) ||
				isTaskPlanOverdue(task, logicalToday, statuses)
			);
		}
		return isTaskForLogicalDay(task, day);
	});
	return matched.sort((a, b) => {
		if (day === logicalToday) {
			const aOverdue = isTaskPlanOverdue(a, logicalToday, statuses) ? 0 : 1;
			const bOverdue = isTaskPlanOverdue(b, logicalToday, statuses) ? 0 : 1;
			if (aOverdue !== bOverdue) {
				return aOverdue - bOverdue;
			}
		}
		const titleA = (a.title ?? a.id ?? "").toString();
		const titleB = (b.title ?? b.id ?? "").toString();
		return titleA.localeCompare(titleB, undefined, { sensitivity: "base" });
	});
}

/**
 * Incomplete tasks with no plan day, sorted by title.
 */
export function filterUnplannedTasks<T extends TaskPlannerFields>(
	tasks: readonly T[],
	statuses?: readonly TaskStatusOption[],
): T[] {
	return tasks
		.filter((task) => isUnplannedTask(task, statuses))
		.sort((a, b) => {
			const titleA = (a.title ?? a.id ?? "").toString();
			const titleB = (b.title ?? b.id ?? "").toString();
			return titleA.localeCompare(titleB, undefined, { sensitivity: "base" });
		});
}

/**
 * Sum of `estimateHours` (missing / non-finite → 0).
 */
export function sumEstimateHours(tasks: readonly TaskPlannerFields[]): number {
	let total = 0;
	for (const task of tasks) {
		const hours = task.estimateHours;
		if (typeof hours === "number" && Number.isFinite(hours) && hours > 0) {
			total += hours;
		}
	}
	return total;
}

/**
 * Capacity percent: `estimateHours / workHoursPerDay * 100`.
 * Returns `0` when work hours ≤ 0. Uncapped so overload (>100) is visible.
 */
export function dayCapacityPercent(
	estimateHours: number,
	workHoursPerDay: number,
): number {
	const work =
		typeof workHoursPerDay === "number" &&
		Number.isFinite(workHoursPerDay) &&
		workHoursPerDay > 0
			? workHoursPerDay
			: 0;
	if (work <= 0) {
		return 0;
	}
	const est =
		typeof estimateHours === "number" && Number.isFinite(estimateHours)
			? Math.max(0, estimateHours)
			: 0;
	return (est / work) * 100;
}

/**
 * Short English capacity label for a day column head.
 */
export function formatCapacityLabel(
	estimateHours: number,
	workHoursPerDay: number,
): string {
	const percent = Math.round(dayCapacityPercent(estimateHours, workHoursPerDay));
	const est = roundHours(estimateHours);
	const work = roundHours(workHoursPerDay > 0 ? workHoursPerDay : 0);
	return `${percent}% · ${est}h / ${work}h`;
}

function roundHours(value: number): string {
	if (!Number.isFinite(value)) {
		return "0";
	}
	const rounded = Math.round(value * 100) / 100;
	return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, "");
}

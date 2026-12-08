/**
 * @file taskToday.ts
 * @purpose Logical-day membership + Move to Today / Tomorrow helpers.
 * @dependencies dateFormat, taskIo.patchTaskFrontmatter, Scheduler date utils
 * @usedBy GlobalDashboardView (Today mode), TableSubView schedule actions, Vitest
 *
 * // [EXTENSIBILITY]: Today membership = date of `scheduled`, else `due` when
 * // `scheduled` is empty. Move verbs write `scheduled` only (no new YAML keys).
 */

import type { TFile, Vault } from "obsidian";
import { addDays } from "../engine/Scheduler";
import {
	isCompletedTaskStatus,
	type IsoDate,
	type Task,
	type TaskStatusOption,
} from "../models/types";
import { calendarDatePart, joinDateTime, splitDateTime } from "./dateFormat";
import { patchTaskFrontmatter } from "./taskIo";

/** Minimal date fields needed for plan-day membership. */
export interface TaskPlanDayFields {
	scheduled?: string | null;
	due?: string | null;
	status?: string;
}

/**
 * Plan day for Today membership: calendar date of `scheduled`, else `due`
 * when `scheduled` is empty. Returns `null` when neither is a valid day.
 */
export function taskPlanDay(task: TaskPlanDayFields): IsoDate | null {
	const scheduled = calendarDatePart(task.scheduled);
	if (scheduled) {
		return scheduled;
	}
	return calendarDatePart(task.due);
}

/**
 * Clamp a logical-day start hour to `0..23` (default `0` = midnight).
 */
export function normaliseLogicalDayStartHour(raw: unknown, fallback = 0): number {
	const n = typeof raw === "number" ? raw : Number(raw);
	if (!Number.isFinite(n)) {
		return fallback;
	}
	const hour = Math.floor(n);
	if (hour < 0) {
		return 0;
	}
	if (hour > 23) {
		return 23;
	}
	return hour;
}

/**
 * Local calendar day for “logical today”, optionally rolling back before
 * {@link logicalDayStartHour} (e.g. hour 4 → 03:30 still belongs to yesterday).
 */
export function logicalDayIso(
	now: Date = new Date(),
	logicalDayStartHour = 0,
): IsoDate {
	const startHour = normaliseLogicalDayStartHour(logicalDayStartHour, 0);
	const local = new Date(now.getTime());
	if (startHour > 0 && local.getHours() < startHour) {
		local.setDate(local.getDate() - 1);
	}
	return formatLocalYmd(local);
}

/**
 * True when the task’s plan day equals `day`.
 */
export function isTaskForLogicalDay(task: TaskPlanDayFields, day: IsoDate): boolean {
	return taskPlanDay(task) === day;
}

/**
 * True when the task has a plan day strictly before `day` and is not completed.
 * Used for Overdue rows on Today.
 */
export function isTaskPlanOverdue(
	task: TaskPlanDayFields,
	day: IsoDate,
	statuses?: readonly TaskStatusOption[],
): boolean {
	const plan = taskPlanDay(task);
	if (!plan || plan >= day) {
		return false;
	}
	if (task.status != null && isCompletedTaskStatus(task.status, statuses)) {
		return false;
	}
	return true;
}

/**
 * Today scope: plan day is `day`, or incomplete with plan day before `day`.
 */
export function isTodayScopeTask(
	task: TaskPlanDayFields,
	day: IsoDate,
	statuses?: readonly TaskStatusOption[],
): boolean {
	return isTaskForLogicalDay(task, day) || isTaskPlanOverdue(task, day, statuses);
}

/**
 * Filter + sort for the Today list: overdue first, then today’s plan day.
 * Stable secondary sort by title.
 */
export function filterTodayScopeTasks<T extends TaskPlanDayFields & { title?: string; id?: string }>(
	tasks: readonly T[],
	day: IsoDate,
	statuses?: readonly TaskStatusOption[],
): T[] {
	const matched = tasks.filter((task) => isTodayScopeTask(task, day, statuses));
	return matched.sort((a, b) => {
		const aOverdue = isTaskPlanOverdue(a, day, statuses) ? 0 : 1;
		const bOverdue = isTaskPlanOverdue(b, day, statuses) ? 0 : 1;
		if (aOverdue !== bOverdue) {
			return aOverdue - bOverdue;
		}
		const titleA = (a.title ?? a.id ?? "").toString();
		const titleB = (b.title ?? b.id ?? "").toString();
		return titleA.localeCompare(titleB, undefined, { sensitivity: "base" });
	});
}

/**
 * Count overdue vs on-day members (completed overdue already excluded).
 */
export function countTodayScope(
	tasks: readonly TaskPlanDayFields[],
	day: IsoDate,
	statuses?: readonly TaskStatusOption[],
): { today: number; overdue: number } {
	let today = 0;
	let overdue = 0;
	for (const task of tasks) {
		if (isTaskPlanOverdue(task, day, statuses)) {
			overdue += 1;
		} else if (isTaskForLogicalDay(task, day)) {
			today += 1;
		}
	}
	return { today, overdue };
}

/**
 * YAML `scheduled` value for Move to Today / Tomorrow.
 * Keeps an existing wall-clock time when present; otherwise date-only.
 */
export function scheduledValueForDay(
	day: IsoDate,
	previousScheduled?: string | null,
): string {
	const { time } = splitDateTime(previousScheduled);
	if (time) {
		return joinDateTime(day, time) ?? day;
	}
	return day;
}

/**
 * Write `scheduled` for a calendar day via `vault.process` (patch helper).
 * Does not touch `due`, budgets, team, or project notes.
 */
export async function moveTaskToDay(
	vault: Vault,
	file: TFile,
	day: IsoDate,
): Promise<void> {
	await patchTaskFrontmatter(vault, file, (data) => {
		const previous =
			typeof data.scheduled === "string" ? data.scheduled : null;
		data.scheduled = scheduledValueForDay(day, previous);
	});
}

/**
 * Convenience: Move to logical today / tomorrow.
 */
export async function moveTaskRelativeDay(
	vault: Vault,
	file: TFile,
	which: "today" | "tomorrow",
	now: Date = new Date(),
	logicalDayStartHour = 0,
): Promise<IsoDate> {
	const today = logicalDayIso(now, logicalDayStartHour);
	const day = which === "today" ? today : addDays(today, 1);
	await moveTaskToDay(vault, file, day);
	return day;
}

/**
 * Partition a Today-scope list for UI section headers.
 */
export function partitionTodayTasks<T extends TaskPlanDayFields>(
	tasks: readonly T[],
	day: IsoDate,
	statuses?: readonly TaskStatusOption[],
): { overdue: T[]; today: T[] } {
	const overdue: T[] = [];
	const today: T[] = [];
	for (const task of tasks) {
		if (isTaskPlanOverdue(task, day, statuses)) {
			overdue.push(task);
		} else if (isTaskForLogicalDay(task, day)) {
			today.push(task);
		}
	}
	return { overdue, today };
}

/** Local YYYY-MM-DD (not UTC) — matches {@link todayIsoDate} / user calendar. */
function formatLocalYmd(date: Date): IsoDate {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, "0");
	const d = String(date.getDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

/**
 * Type helper: re-export Task for callers that filter full notes.
 */
export type TodayTask = Task;

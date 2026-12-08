/**
 * @file taskRepeatConfig.ts
 * @purpose Pure parse/serialise + next-date math for optional task `repeat`.
 * @usedBy taskIo, taskRecurrence, TaskEditor, Vitest
 *
 * Kept free of taskIo imports to avoid cycles.
 */

import { addDays, formatIsoDate, parseIsoDate } from "../engine/Scheduler";
import type { IsoDate, TaskRepeatConfig, TaskRepeatEvery } from "../models/types";
import { calendarDatePart, joinDateTime, splitDateTime } from "./dateFormat";
import { todayIsoDate } from "./noteTemplates";

/**
 * Parse YAML `repeat`. Invalid / missing → `null` (no-op for old notes).
 */
export function parseTaskRepeat(raw: unknown): TaskRepeatConfig | null {
	let value: unknown = raw;
	if (typeof value === "string" && value.trim().startsWith("{")) {
		try {
			value = JSON.parse(value) as unknown;
		} catch {
			return null;
		}
	}
	if (!value || typeof value !== "object" || Array.isArray(value)) {
		return null;
	}
	const obj = value as Record<string, unknown>;
	const everyRaw =
		typeof obj.every === "string"
			? obj.every.trim().toLowerCase()
			: typeof obj.rule === "string"
				? obj.rule.trim().toLowerCase()
				: "";
	let every: TaskRepeatEvery | null = null;
	if (everyRaw === "day" || everyRaw === "daily") {
		every = "day";
	} else if (everyRaw === "week" || everyRaw === "weekly") {
		every = "week";
	} else if (everyRaw === "month" || everyRaw === "monthly") {
		every = "month";
	}
	if (!every) {
		return null;
	}
	const intervalRaw = obj.interval;
	const interval =
		typeof intervalRaw === "number"
			? Math.floor(intervalRaw)
			: typeof intervalRaw === "string"
				? Number.parseInt(intervalRaw, 10)
				: 1;
	if (!Number.isFinite(interval) || interval < 1) {
		return null;
	}
	return { every, interval: Math.min(interval, 365) };
}

/**
 * Serialise for YAML (omit when null).
 */
export function serialiseTaskRepeat(
	repeat: TaskRepeatConfig | null | undefined,
): Record<string, unknown> | undefined {
	if (!repeat) {
		return undefined;
	}
	return { every: repeat.every, interval: repeat.interval };
}

/**
 * True when a task may carry recurrence (root only + valid config).
 */
export function canRecurTask(task: {
	parentId: string | null;
	repeat: TaskRepeatConfig | null | undefined;
}): boolean {
	return task.parentId == null && task.repeat != null;
}

/**
 * Anchor day for advancing: scheduled date, else due, else today.
 */
export function recurrenceAnchorDay(
	task: { scheduled?: string | null; due?: string | null },
	today: IsoDate = todayIsoDate(),
): IsoDate {
	return calendarDatePart(task.scheduled) ?? calendarDatePart(task.due) ?? today;
}

/**
 * Next calendar day for the recurrence rule.
 */
export function nextRepeatDay(anchor: IsoDate, repeat: TaskRepeatConfig): IsoDate {
	if (repeat.every === "day") {
		return addDays(anchor, repeat.interval);
	}
	if (repeat.every === "week") {
		return addDays(anchor, 7 * repeat.interval);
	}
	return addMonths(anchor, repeat.interval);
}

/**
 * Shift a date or date-time string by `deltaDays` (preserves time if present).
 */
export function shiftDateTimeByDays(
	value: string | null | undefined,
	deltaDays: number,
): string | null {
	if (!value?.trim()) {
		return null;
	}
	if (deltaDays === 0) {
		return value.trim();
	}
	const { date, time } = splitDateTime(value);
	if (!date) {
		return value.trim();
	}
	const next = addDays(date, deltaDays);
	return time ? joinDateTime(next, time) : next;
}

/**
 * Days between two ISO calendar dates (b − a).
 */
export function calendarDaysBetween(a: IsoDate, b: IsoDate): number {
	const ms = parseIsoDate(b).getTime() - parseIsoDate(a).getTime();
	return Math.round(ms / 86_400_000);
}

/**
 * Add calendar months in UTC, clamping day-of-month (31 Jan + 1m → 28/29 Feb).
 */
export function addMonths(iso: IsoDate, months: number): IsoDate {
	const date = parseIsoDate(iso);
	const day = date.getUTCDate();
	date.setUTCDate(1);
	date.setUTCMonth(date.getUTCMonth() + months);
	const y = date.getUTCFullYear();
	const m = date.getUTCMonth();
	const maxDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
	date.setUTCDate(Math.min(day, maxDay));
	return formatIsoDate(date);
}

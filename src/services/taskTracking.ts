/**
 * @file taskTracking.ts
 * @purpose Live Start/Stop timer → append `time_logs` via vault.process.
 * @dependencies timeLogs, taskIo.patchTaskFrontmatter, noteTemplates.todayIsoDate
 * @usedBy main.ts, TableSubView, TaskEditor, Vitest
 *
 * // [EXTENSIBILITY]: Session lives in plugin data.json only. Spent minutes are
 * // never a parallel store — Stop / quick-log write existing `time_logs` rows.
 */

import type { TFile, Vault } from "obsidian";
import type { TimeLog } from "../models/types";
import { todayIsoDate } from "./noteTemplates";
import { patchTaskFrontmatter } from "./taskIo";
import {
	computeEffortRollup,
	parseTimeLogs,
	resolveEstimateHours,
	serialiseTimeLogs,
} from "./timeLogs";

/** Active timer session persisted in Settings / data.json. */
export interface TrackingSession {
	/** Empty when idle. */
	trackingTaskId: string;
	/** ISO datetime when Start was pressed. Empty when idle. */
	trackingStartedAt: string;
	/** Vault path of the task note. Empty when idle. */
	trackingFilePath: string;
	/** Display title for banners (may be stale until refresh). */
	trackingTaskTitle: string;
}

/** Idle session defaults (safe migration). */
export const EMPTY_TRACKING_SESSION: TrackingSession = {
	trackingTaskId: "",
	trackingStartedAt: "",
	trackingFilePath: "",
	trackingTaskTitle: "",
};

/**
 * True when a session has a task id and start timestamp.
 */
export function isTrackingActive(session: TrackingSession): boolean {
	return Boolean(session.trackingTaskId.trim() && session.trackingStartedAt.trim());
}

/**
 * Elapsed hours between start ISO and `endedAt` (clamped ≥ 0).
 */
export function elapsedHours(startedAtIso: string, endedAt: Date = new Date()): number {
	const start = Date.parse(startedAtIso);
	if (!Number.isFinite(start)) {
		return 0;
	}
	const ms = endedAt.getTime() - start;
	if (!Number.isFinite(ms) || ms <= 0) {
		return 0;
	}
	return ms / 3_600_000;
}

/**
 * Round hours to a practical step (default 0.01 ≈ 36s).
 */
export function roundTrackingHours(hours: number, step = 0.01): number {
	if (!Number.isFinite(hours) || hours <= 0) {
		return 0;
	}
	const s = step > 0 ? step : 0.01;
	return Math.round(hours / s) * s;
}

/**
 * Build a {@link TimeLog} from a completed tracking interval.
 * Date = local calendar day of the stop (or start if stop crosses midnight — use stop day).
 */
export function buildTrackingTimeLog(args: {
	startedAtIso: string;
	endedAt?: Date;
	member?: string;
	note?: string;
	/** Minimum hours to record; below this return null (caller may discard). */
	minHours?: number;
}): TimeLog | null {
	const endedAt = args.endedAt ?? new Date();
	const raw = elapsedHours(args.startedAtIso, endedAt);
	const duration = roundTrackingHours(raw);
	const minHours = args.minHours ?? 1 / 60; // 1 minute
	if (duration < minHours) {
		return null;
	}
	return {
		date: formatLocalYmd(endedAt),
		duration,
		member: args.member?.trim() ?? "",
		note: args.note?.trim() ?? "Live tracking",
	};
}

/**
 * Append a time-log row and refresh effort rollup fields on the task note.
 * Does not touch project notes or Scheduler fields.
 */
export async function appendTaskTimeLog(
	vault: Vault,
	file: TFile,
	log: TimeLog,
	hoursPerManday: number,
): Promise<void> {
	await patchTaskFrontmatter(vault, file, (data) => {
		const logs = parseTimeLogs(data.time_logs);
		logs.push({
			date: log.date,
			duration: log.duration,
			member: log.member,
			note: log.note,
		});
		data.time_logs = serialiseTimeLogs(logs);
		const estimate = resolveEstimateHours(data, hoursPerManday);
		const rollup = computeEffortRollup(estimate, logs, hoursPerManday);
		data.actual_hours = rollup.actualHours;
		data.remaining_hours = rollup.remainingHours;
		data.actual_mandays = rollup.actualGiornate;
		data.remaining_mandays = rollup.remainingGiornate;
	});
}

/**
 * Quick log without a live timer (e.g. +15m / +30m).
 */
export async function quickLogMinutes(
	vault: Vault,
	file: TFile,
	minutes: number,
	hoursPerManday: number,
	date: string = todayIsoDate(),
	note = "Quick log",
): Promise<TimeLog> {
	const duration = roundTrackingHours(minutes / 60);
	if (duration <= 0) {
		throw new Error("Duration must be positive");
	}
	const log: TimeLog = { date, duration, member: "", note };
	await appendTaskTimeLog(vault, file, log, hoursPerManday);
	return log;
}

/**
 * Normalise tracking fields from partial settings / data.json.
 */
export function normaliseTrackingSession(
	partial: Partial<TrackingSession> | null | undefined,
): TrackingSession {
	return {
		trackingTaskId:
			typeof partial?.trackingTaskId === "string" ? partial.trackingTaskId.trim() : "",
		trackingStartedAt:
			typeof partial?.trackingStartedAt === "string"
				? partial.trackingStartedAt.trim()
				: "",
		trackingFilePath:
			typeof partial?.trackingFilePath === "string"
				? partial.trackingFilePath.trim()
				: "",
		trackingTaskTitle:
			typeof partial?.trackingTaskTitle === "string"
				? partial.trackingTaskTitle.trim()
				: "",
	};
}

/**
 * Format elapsed for banner text (e.g. `12m` / `1h 05m`).
 */
export function formatElapsedClock(startedAtIso: string, now: Date = new Date()): string {
	const hours = elapsedHours(startedAtIso, now);
	const totalMinutes = Math.max(0, Math.floor(hours * 60));
	const h = Math.floor(totalMinutes / 60);
	const m = totalMinutes % 60;
	if (h <= 0) {
		return `${m}m`;
	}
	return `${h}h ${String(m).padStart(2, "0")}m`;
}

function formatLocalYmd(date: Date): string {
	const y = date.getFullYear();
	const m = String(date.getMonth() + 1).padStart(2, "0");
	const d = String(date.getDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

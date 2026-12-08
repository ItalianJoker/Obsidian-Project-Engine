/**
 * Live tracking helpers — duration math + TimeLog build (no vault I/O).
 */
import { describe, expect, it } from "vitest";
import {
	buildTrackingTimeLog,
	elapsedHours,
	EMPTY_TRACKING_SESSION,
	formatElapsedClock,
	isTrackingActive,
	normaliseTrackingSession,
	roundTrackingHours,
} from "../src/services/taskTracking";

describe("elapsedHours / roundTrackingHours", () => {
	it("computes hours from ISO start", () => {
		const start = new Date(2026, 11, 8, 10, 0, 0);
		const end = new Date(2026, 11, 8, 11, 30, 0);
		expect(elapsedHours(start.toISOString(), end)).toBeCloseTo(1.5, 5);
	});

	it("returns 0 for invalid / future start", () => {
		expect(elapsedHours("nope")).toBe(0);
		const start = new Date(2026, 11, 8, 12, 0, 0);
		const end = new Date(2026, 11, 8, 11, 0, 0);
		expect(elapsedHours(start.toISOString(), end)).toBe(0);
	});

	it("rounds to 0.01 step", () => {
		expect(roundTrackingHours(1.234)).toBeCloseTo(1.23, 5);
		expect(roundTrackingHours(0)).toBe(0);
		expect(roundTrackingHours(-1)).toBe(0);
	});
});

describe("buildTrackingTimeLog", () => {
	it("builds a log when above min duration", () => {
		const start = new Date(2026, 11, 8, 9, 0, 0);
		const end = new Date(2026, 11, 8, 9, 30, 0);
		const log = buildTrackingTimeLog({
			startedAtIso: start.toISOString(),
			endedAt: end,
		});
		expect(log).not.toBeNull();
		expect(log!.duration).toBeCloseTo(0.5, 5);
		expect(log!.date).toBe("2026-12-08");
		expect(log!.note).toBe("Live tracking");
	});

	it("returns null when below one minute", () => {
		const start = new Date(2026, 11, 8, 9, 0, 0);
		const end = new Date(2026, 11, 8, 9, 0, 20);
		expect(
			buildTrackingTimeLog({
				startedAtIso: start.toISOString(),
				endedAt: end,
			}),
		).toBeNull();
	});
});

describe("session helpers", () => {
	it("detects active vs idle", () => {
		expect(isTrackingActive(EMPTY_TRACKING_SESSION)).toBe(false);
		expect(
			isTrackingActive({
				trackingTaskId: "P#T-1",
				trackingStartedAt: "2026-12-08T10:00:00.000Z",
				trackingFilePath: "x.md",
				trackingTaskTitle: "Work",
			}),
		).toBe(true);
	});

	it("normalises missing fields", () => {
		expect(normaliseTrackingSession(undefined)).toEqual(EMPTY_TRACKING_SESSION);
		expect(normaliseTrackingSession({ trackingTaskId: "  a  " }).trackingTaskId).toBe(
			"a",
		);
	});

	it("formats elapsed clock", () => {
		const start = new Date(2026, 11, 8, 10, 0, 0);
		const now = new Date(2026, 11, 8, 11, 5, 0);
		expect(formatElapsedClock(start.toISOString(), now)).toBe("1h 05m");
		const now2 = new Date(2026, 11, 8, 10, 12, 0);
		expect(formatElapsedClock(start.toISOString(), now2)).toBe("12m");
	});
});

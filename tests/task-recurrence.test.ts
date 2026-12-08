/**
 * Recurrence pure math + draft builder (no vault I/O).
 */
import { describe, expect, it } from "vitest";
import {
	buildNextRecurrenceDraft,
	canRecurTask,
} from "../src/services/taskRecurrence";
import {
	addMonths,
	calendarDaysBetween,
	nextRepeatDay,
	parseTaskRepeat,
	recurrenceAnchorDay,
	shiftDateTimeByDays,
} from "../src/services/taskRepeatConfig";
import { blankTaskDraft, buildTaskMarkdown, parseTaskNote } from "../src/services/taskIo";
import { TFile } from "./mocks/obsidian";

describe("parseTaskRepeat", () => {
	it("returns null for missing / invalid (old notes no-op)", () => {
		expect(parseTaskRepeat(undefined)).toBeNull();
		expect(parseTaskRepeat({})).toBeNull();
		expect(parseTaskRepeat({ every: "yearly", interval: 1 })).toBeNull();
	});

	it("accepts every + interval and rule aliases", () => {
		expect(parseTaskRepeat({ every: "week", interval: 2 })).toEqual({
			every: "week",
			interval: 2,
		});
		expect(parseTaskRepeat({ rule: "daily" })).toEqual({ every: "day", interval: 1 });
	});
});

describe("nextRepeatDay / addMonths / shift", () => {
	it("advances day / week / month", () => {
		expect(nextRepeatDay("2026-12-08", { every: "day", interval: 1 })).toBe("2026-12-09");
		expect(nextRepeatDay("2026-12-08", { every: "week", interval: 1 })).toBe("2026-12-15");
		expect(nextRepeatDay("2026-01-31", { every: "month", interval: 1 })).toBe("2026-02-28");
		expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
	});

	it("shifts date-time preserving clock", () => {
		expect(shiftDateTimeByDays("2026-12-08T09:30", 7)).toBe("2026-12-15T09:30");
		expect(shiftDateTimeByDays("2026-12-08", 7)).toBe("2026-12-15");
		expect(shiftDateTimeByDays(null, 7)).toBeNull();
	});

	it("calendarDaysBetween", () => {
		expect(calendarDaysBetween("2026-12-08", "2026-12-15")).toBe(7);
	});
});

describe("canRecurTask / anchor", () => {
	it("requires root + repeat", () => {
		expect(canRecurTask({ parentId: null, repeat: { every: "day", interval: 1 } })).toBe(
			true,
		);
		expect(
			canRecurTask({ parentId: "P#T-1", repeat: { every: "day", interval: 1 } }),
		).toBe(false);
		expect(canRecurTask({ parentId: null, repeat: null })).toBe(false);
	});

	it("anchor prefers scheduled then due", () => {
		expect(
			recurrenceAnchorDay({ scheduled: "2026-12-10", due: "2026-12-01" }),
		).toBe("2026-12-10");
		expect(recurrenceAnchorDay({ scheduled: null, due: "2026-12-01" })).toBe(
			"2026-12-01",
		);
	});
});

describe("buildNextRecurrenceDraft", () => {
	it("shifts plan dates and clears logs/deps", () => {
		const draft = buildNextRecurrenceDraft({
			source: {
				id: "P#T-1",
				title: "Weekly ops",
				project: "[[Demo]]",
				projectId: "P",
				parentId: null,
				filePath: "a.md",
				status: "done",
				priority: "medium",
				important: true,
				estimateHours: 2,
				durationDays: 1,
				due: "2026-12-08",
				scheduled: "2026-12-08T09:00",
				startDate: null,
				endDate: null,
				workTags: ["ops"],
				repeat: { every: "week", interval: 1 },
				repeatSeriesId: null,
			},
			nextId: "P#T-2",
			filePath: "b.md",
			status: "backlog",
			today: "2026-12-08",
		});
		expect(draft.id).toBe("P#T-2");
		expect(draft.scheduled).toBe("2026-12-15T09:00");
		expect(draft.due).toBe("2026-12-15");
		expect(draft.timeLogs).toEqual([]);
		expect(draft.blockedBy).toEqual([]);
		expect(draft.repeat).toEqual({ every: "week", interval: 1 });
		expect(draft.repeatSeriesId).toBe("P#T-1");
		expect(draft.workTags).toEqual(["ops"]);
	});
});

describe("taskIo repeat round-trip", () => {
	it("writes repeat only for roots; missing → null", () => {
		const draft = blankTaskDraft({
			id: "P#T-1",
			projectId: "P",
			projectLink: "[[Demo]]",
			parentId: null,
			filePath: "t.md",
		});
		draft.title = "R";
		draft.repeat = { every: "day", interval: 2 };
		draft.repeatSeriesId = "series-1";
		const md = buildTaskMarkdown(draft, 8);
		expect(md).toContain("repeat:");
		expect(md).toContain("repeat_series_id:");
		const file = new TFile();
		file.path = "t.md";
		const task = parseTaskNote(file as never, md, 8);
		expect(task?.repeat).toEqual({ every: "day", interval: 2 });
		expect(task?.repeatSeriesId).toBe("series-1");

		const old = `---
pe_type: task
id: P#T-9
title: Old
project: "[[Demo]]"
project_id: P
status: backlog
---
# Old
`;
		expect(parseTaskNote(file as never, old, 8)?.repeat).toBeNull();
	});
});

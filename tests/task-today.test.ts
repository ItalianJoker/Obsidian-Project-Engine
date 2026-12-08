/**
 * Logical-day membership + Move to Today helpers (Phase 1).
 */
import { describe, expect, it } from "vitest";
import {
	countTodayScope,
	filterTodayScopeTasks,
	isTaskForLogicalDay,
	isTaskPlanOverdue,
	isTodayScopeTask,
	logicalDayIso,
	normaliseLogicalDayStartHour,
	partitionTodayTasks,
	scheduledValueForDay,
	taskPlanDay,
} from "../src/services/taskToday";

describe("taskPlanDay", () => {
	it("prefers scheduled over due", () => {
		expect(
			taskPlanDay({ scheduled: "2026-12-08T09:00", due: "2026-12-10" }),
		).toBe("2026-12-08");
	});

	it("falls back to due when scheduled is empty", () => {
		expect(taskPlanDay({ scheduled: null, due: "2026-12-09" })).toBe("2026-12-09");
		expect(taskPlanDay({ scheduled: "", due: "2026-12-09T14:30" })).toBe("2026-12-09");
	});

	it("returns null when both empty / invalid", () => {
		expect(taskPlanDay({ scheduled: null, due: null })).toBeNull();
		expect(taskPlanDay({})).toBeNull();
	});
});

describe("logicalDayIso", () => {
	it("uses local calendar date at midnight start", () => {
		const now = new Date(2026, 11, 8, 15, 30, 0); // local Dec 8 15:30
		expect(logicalDayIso(now, 0)).toBe("2026-12-08");
	});

	it("rolls back before logical day start hour", () => {
		const early = new Date(2026, 11, 8, 3, 0, 0); // 03:00 with start=4 → still Dec 7
		expect(logicalDayIso(early, 4)).toBe("2026-12-07");
		const late = new Date(2026, 11, 8, 4, 0, 0);
		expect(logicalDayIso(late, 4)).toBe("2026-12-08");
	});
});

describe("normaliseLogicalDayStartHour", () => {
	it("clamps to 0..23", () => {
		expect(normaliseLogicalDayStartHour(-1)).toBe(0);
		expect(normaliseLogicalDayStartHour(24)).toBe(23);
		expect(normaliseLogicalDayStartHour(9.7)).toBe(9);
		expect(normaliseLogicalDayStartHour("x", 0)).toBe(0);
	});
});

describe("membership / overdue", () => {
	const day = "2026-12-08";

	it("isTaskForLogicalDay matches plan day", () => {
		expect(isTaskForLogicalDay({ scheduled: "2026-12-08" }, day)).toBe(true);
		expect(isTaskForLogicalDay({ due: "2026-12-08" }, day)).toBe(true);
		expect(isTaskForLogicalDay({ scheduled: "2026-12-07" }, day)).toBe(false);
	});

	it("overdue is incomplete with plan day before today", () => {
		expect(
			isTaskPlanOverdue({ scheduled: "2026-12-07", status: "backlog" }, day),
		).toBe(true);
		expect(
			isTaskPlanOverdue({ scheduled: "2026-12-07", status: "done" }, day),
		).toBe(false);
		expect(
			isTaskPlanOverdue({ scheduled: "2026-12-08", status: "backlog" }, day),
		).toBe(false);
		expect(isTaskPlanOverdue({ status: "backlog" }, day)).toBe(false);
	});

	it("Today scope includes on-day and overdue incomplete", () => {
		expect(isTodayScopeTask({ scheduled: "2026-12-08", status: "todo" }, day)).toBe(
			true,
		);
		expect(isTodayScopeTask({ due: "2026-12-01", status: "in-progress" }, day)).toBe(
			true,
		);
		expect(isTodayScopeTask({ due: "2026-12-01", status: "done" }, day)).toBe(false);
		expect(isTodayScopeTask({ scheduled: "2026-12-09", status: "backlog" }, day)).toBe(
			false,
		);
	});
});

describe("filterTodayScopeTasks / partition / count", () => {
	const day = "2026-12-08";
	const tasks = [
		{ id: "a", title: "Zebra", scheduled: "2026-12-08", status: "backlog" },
		{ id: "b", title: "Alpha", scheduled: "2026-12-07", status: "backlog" },
		{ id: "c", title: "Done overdue", scheduled: "2026-12-01", status: "done" },
		{ id: "d", title: "Tomorrow", scheduled: "2026-12-09", status: "backlog" },
		{ id: "e", title: "Beta", due: "2026-12-08", status: "review" },
	];

	it("filters and sorts overdue first then title", () => {
		const out = filterTodayScopeTasks(tasks, day);
		expect(out.map((t) => t.id)).toEqual(["b", "e", "a"]);
	});

	it("partitions overdue vs today", () => {
		const { overdue, today } = partitionTodayTasks(tasks, day);
		expect(overdue.map((t) => t.id)).toEqual(["b"]);
		expect(today.map((t) => t.id).sort()).toEqual(["a", "e"]);
	});

	it("counts today vs overdue", () => {
		expect(countTodayScope(tasks, day)).toEqual({ today: 2, overdue: 1 });
	});
});

describe("scheduledValueForDay", () => {
	it("writes date-only when previous had no time", () => {
		expect(scheduledValueForDay("2026-12-09", "2026-12-01")).toBe("2026-12-09");
		expect(scheduledValueForDay("2026-12-09", null)).toBe("2026-12-09");
	});

	it("preserves wall-clock time when present", () => {
		expect(scheduledValueForDay("2026-12-09", "2026-12-01T09:30")).toBe(
			"2026-12-09T09:30",
		);
	});
});

import { describe, expect, it } from "vitest";
import {
	dayCapacityPercent,
	DEFAULT_PLANNER_DAY_COUNT,
	filterPlannerDayTasks,
	filterUnplannedTasks,
	formatCapacityLabel,
	isUnplannedTask,
	normalisePlannerDayCount,
	plannerDayRange,
	sumEstimateHours,
} from "../src/services/taskPlanner";

describe("normalisePlannerDayCount", () => {
	it("clamps to 3..14 and defaults", () => {
		expect(normalisePlannerDayCount(undefined)).toBe(DEFAULT_PLANNER_DAY_COUNT);
		expect(normalisePlannerDayCount(2)).toBe(3);
		expect(normalisePlannerDayCount(20)).toBe(14);
		expect(normalisePlannerDayCount(5.9)).toBe(5);
	});
});

describe("plannerDayRange", () => {
	it("returns inclusive rolling days from start", () => {
		expect(plannerDayRange("2026-12-08", 3)).toEqual([
			"2026-12-08",
			"2026-12-09",
			"2026-12-10",
		]);
	});
});

describe("filterPlannerDayTasks", () => {
	const statuses = [
		{ id: "todo", label: "To do", color: "#888", archived: false },
		{ id: "done", label: "Done", color: "#0a0", archived: false },
	];
	const today = "2026-12-08";

	it("puts overdue incomplete on today column", () => {
		const tasks = [
			{ id: "a", title: "Late", scheduled: "2026-12-06", status: "todo", estimateHours: 1 },
			{ id: "b", title: "Today", scheduled: "2026-12-08", status: "todo", estimateHours: 2 },
			{ id: "c", title: "Tomorrow", scheduled: "2026-12-09", status: "todo", estimateHours: 3 },
		];
		const todayTasks = filterPlannerDayTasks(tasks, today, today, statuses, true);
		expect(todayTasks.map((t) => t.id)).toEqual(["a", "b"]);
		const tomorrow = filterPlannerDayTasks(tasks, "2026-12-09", today, statuses, true);
		expect(tomorrow.map((t) => t.id)).toEqual(["c"]);
	});

	it("hides completed when requested", () => {
		const tasks = [
			{ id: "a", title: "Done", scheduled: "2026-12-08", status: "done", estimateHours: 1 },
			{ id: "b", title: "Open", scheduled: "2026-12-08", status: "todo", estimateHours: 2 },
		];
		expect(filterPlannerDayTasks(tasks, today, today, statuses, true).map((t) => t.id)).toEqual([
			"b",
		]);
		expect(filterPlannerDayTasks(tasks, today, today, statuses, false).map((t) => t.id)).toEqual([
			"a",
			"b",
		]);
	});
});

describe("unplanned + capacity", () => {
	it("detects unplanned incomplete", () => {
		expect(isUnplannedTask({ status: "todo" })).toBe(true);
		expect(isUnplannedTask({ status: "todo", scheduled: "2026-12-08" })).toBe(false);
		expect(
			isUnplannedTask({ status: "done" }, [
				{ id: "done", label: "Done", color: "#0", archived: false },
			]),
		).toBe(false);
		expect(
			filterUnplannedTasks([
				{ id: "u", title: "Backlog", status: "todo" },
				{ id: "p", title: "Planned", scheduled: "2026-12-08", status: "todo" },
			]).map((t) => t.id),
		).toEqual(["u"]);
	});

	it("sums estimates and formats capacity", () => {
		expect(
			sumEstimateHours([
				{ estimateHours: 2 },
				{ estimateHours: 1.5 },
				{ estimateHours: 0 },
				{},
			]),
		).toBe(3.5);
		expect(dayCapacityPercent(4, 8)).toBe(50);
		expect(dayCapacityPercent(10, 8)).toBe(125);
		expect(dayCapacityPercent(2, 0)).toBe(0);
		expect(formatCapacityLabel(4, 8)).toBe("50% · 4h / 8h");
	});
});

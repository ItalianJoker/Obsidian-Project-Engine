import { describe, expect, it } from "vitest";
import {
	dayCapacityPercent,
	DEFAULT_PLANNER_DAY_COUNT,
	DEFAULT_PLANNER_DENSITY_MODE,
	filterPlannerDayTasks,
	filterUnplannedTasks,
	formatCapacityLabel,
	isUnplannedTask,
	normalisePlannerDayCount,
	normalisePlannerDensityMode,
	plannerDayRange,
	plannerPlanForDayRange,
	plannerVisibleDayCount,
	PLANNER_DAILY_DAY_COUNT,
	PLANNER_WEEKLY_DAY_COUNT,
	sumEstimateHours,
} from "../src/services/taskPlanner";

describe("normalisePlannerDayCount", () => {
	it("clamps Monthly horizon to 14..31 and defaults", () => {
		expect(normalisePlannerDayCount(undefined)).toBe(DEFAULT_PLANNER_DAY_COUNT);
		expect(normalisePlannerDayCount(7)).toBe(14);
		expect(normalisePlannerDayCount(40)).toBe(31);
		expect(normalisePlannerDayCount(20.9)).toBe(20);
	});
});

describe("normalisePlannerDensityMode", () => {
	it("accepts daily/weekly/monthly and defaults unknown", () => {
		expect(normalisePlannerDensityMode("daily")).toBe("daily");
		expect(normalisePlannerDensityMode("weekly")).toBe("weekly");
		expect(normalisePlannerDensityMode("monthly")).toBe("monthly");
		expect(normalisePlannerDensityMode("Montyly")).toBe(DEFAULT_PLANNER_DENSITY_MODE);
		expect(normalisePlannerDensityMode(undefined)).toBe("weekly");
	});
});

describe("plannerVisibleDayCount", () => {
	it("maps density modes to column counts", () => {
		expect(plannerVisibleDayCount("daily", 28)).toBe(PLANNER_DAILY_DAY_COUNT);
		expect(plannerVisibleDayCount("weekly", 28)).toBe(PLANNER_WEEKLY_DAY_COUNT);
		expect(plannerVisibleDayCount("monthly", 28)).toBe(28);
		expect(plannerVisibleDayCount("monthly", 7)).toBe(14);
	});
});

describe("plannerDayRange", () => {
	it("returns inclusive rolling days from start (allows Daily = 1)", () => {
		expect(plannerDayRange("2026-12-08", 1)).toEqual(["2026-12-08"]);
		expect(plannerDayRange("2026-12-08", 3)).toEqual([
			"2026-12-08",
			"2026-12-09",
			"2026-12-10",
		]);
	});
});

describe("plannerPlanForDayRange", () => {
	it("offers at least a week for Plan-for even in Daily", () => {
		expect(plannerPlanForDayRange("2026-12-08", 1)).toHaveLength(7);
		expect(plannerPlanForDayRange("2026-12-08", 14)).toHaveLength(14);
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

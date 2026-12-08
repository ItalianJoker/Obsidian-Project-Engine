/**
 * Work tags (`pe_work_tags`) — parse, Quick Add #tag extract, filter helpers.
 */
import { describe, expect, it } from "vitest";
import {
	collectWorkTags,
	extractWorkTagsFromTitle,
	normaliseWorkTag,
	parseWorkTags,
	taskHasAllWorkTags,
} from "../src/services/taskWorkTags";
import { blankTaskDraft, buildTaskMarkdown, parseTaskNote } from "../src/services/taskIo";
import { TFile } from "./mocks/obsidian";
import { filterTasks } from "../src/views/subviews/TableSubView";
import type { Task } from "../src/models/types";

describe("parseWorkTags / normalise", () => {
	it("defaults missing to []", () => {
		expect(parseWorkTags(undefined)).toEqual([]);
		expect(parseWorkTags(null)).toEqual([]);
	});

	it("normalises and dedupes", () => {
		expect(parseWorkTags(["Ops", "#ops", "  focus  "])).toEqual(["ops", "focus"]);
		expect(normaliseWorkTag("#Deep Work")).toBe("deep-work");
	});
});

describe("extractWorkTagsFromTitle", () => {
	it("strips #tags from title", () => {
		expect(extractWorkTagsFromTitle("Ship API #ops #focus")).toEqual({
			title: "Ship API",
			tags: ["ops", "focus"],
		});
	});

	it("requires a remaining title", () => {
		expect(extractWorkTagsFromTitle("#ops #focus").title).toBe("");
	});
});

describe("taskHasAllWorkTags / collect", () => {
	it("AND-matches required tags", () => {
		expect(taskHasAllWorkTags(["ops", "focus"], ["ops"])).toBe(true);
		expect(taskHasAllWorkTags(["ops"], ["ops", "focus"])).toBe(false);
		expect(taskHasAllWorkTags([], [])).toBe(true);
	});

	it("collects unique sorted tags", () => {
		expect(
			collectWorkTags([{ workTags: ["zeta"] }, { workTags: ["alpha", "zeta"] }]),
		).toEqual(["alpha", "zeta"]);
	});
});

describe("taskIo pe_work_tags round-trip", () => {
	it("writes pe_work_tags without polluting Graph tags extras beyond pe helpers", () => {
		const draft = blankTaskDraft({
			id: "P#T-1",
			projectId: "P",
			projectLink: "[[Demo]]",
			parentId: null,
			filePath: "t.md",
		});
		draft.title = "Tagged";
		draft.workTags = ["ops", "focus"];
		const md = buildTaskMarkdown(draft, 8);
		expect(md).toContain("pe_work_tags:");
		expect(md).toContain("ops");
		const file = new TFile();
		file.path = "t.md";
		file.basename = "t";
		const task = parseTaskNote(file as never, md, 8);
		expect(task?.workTags).toEqual(["ops", "focus"]);
		// Graph tags still present via ensurePeFrontmatterTags
		expect(md).toMatch(/tags:/);
		expect(md).toContain("projects-engine");
	});

	it("missing pe_work_tags → []", () => {
		const md = `---
pe_type: task
id: P#T-2
title: Old
project: "[[Demo]]"
project_id: P
status: backlog
---
# Old
`;
		const file = new TFile();
		file.path = "old.md";
		const task = parseTaskNote(file as never, md, 8);
		expect(task?.workTags).toEqual([]);
	});
});

describe("filterTasks workTag", () => {
	function stub(partial: Partial<Task> & Pick<Task, "id" | "status">): Task {
		return {
			title: partial.title ?? partial.id,
			project: "[[P]]",
			projectId: "P",
			parentId: null,
			childIds: [],
			sortOrder: null,
			blockedBy: [],
			blocking: [],
			startDate: null,
			endDate: null,
			due: null,
			scheduled: null,
			durationDays: 1,
			estimateHours: 0,
			estimateMandays: 0,
			actualMandays: 0,
			remainingMandays: 0,
			actualHours: 0,
			remainingHours: 0,
			timeLogs: [],
			priority: "none",
			important: false,
			isMilestone: false,
			isStageBoundary: false,
			filePath: `${partial.id}.md`,
			workTags: [],
			repeat: null,
			repeatSeriesId: null,
			customFields: {},
			...partial,
		};
	}

	it("filters by workTag", () => {
		const tasks = [
			stub({ id: "a", status: "backlog", workTags: ["ops"] }),
			stub({ id: "b", status: "backlog", workTags: ["focus"] }),
		];
		const out = filterTasks(tasks, {
			text: "",
			status: "all",
			priority: "all",
			hideCompleted: false,
			workTag: "ops",
		});
		expect(out.map((t) => t.id)).toEqual(["a"]);
	});
});

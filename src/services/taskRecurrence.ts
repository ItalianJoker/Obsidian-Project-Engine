/**
 * @file taskRecurrence.ts
 * @purpose Spawn next recurring task note on complete (root + optional repeat only).
 * @dependencies taskRepeatConfig, taskIo, projectScaffold
 * @usedBy TableSubView / KanbanSubView / TaskEditor, Vitest
 *
 * // [EXTENSIBILITY]: Missing `repeat` → no-op. Subtasks never recur.
 * // Clones are NOT auto-DAG-scheduled.
 */

import { TFile, type App } from "obsidian";
import {
	defaultTaskStatusId,
	type IsoDate,
	type ProjectsEngineSettings,
	type Task,
	type TaskId,
	type TaskPriority,
	type TaskRepeatConfig,
} from "../models/types";
import { todayIsoDate } from "./noteTemplates";
import { resolveProjectTasksFolder } from "./projectScaffold";
import {
	blankTaskDraft,
	loadAllTasks,
	nextTaskId,
	patchTaskFrontmatter,
	saveTaskNote,
	taskNotePath,
	uniqueTaskPath,
	type TaskDraft,
} from "./taskIo";
import {
	calendarDaysBetween,
	canRecurTask,
	nextRepeatDay,
	recurrenceAnchorDay,
	shiftDateTimeByDays,
} from "./taskRepeatConfig";

export type { TaskRepeatConfig };
export {
	addMonths,
	calendarDaysBetween,
	canRecurTask,
	nextRepeatDay,
	parseTaskRepeat,
	recurrenceAnchorDay,
	serialiseTaskRepeat,
	shiftDateTimeByDays,
} from "./taskRepeatConfig";

/** Minimal task fields needed to decide/spawn recurrence. */
export interface RecurrenceTaskSource {
	id: TaskId;
	title: string;
	project: string;
	projectId: string;
	parentId: TaskId | null;
	filePath: string;
	status: string;
	priority: TaskPriority;
	important: boolean | null;
	estimateHours: number;
	durationDays: number;
	due: string | null;
	scheduled: string | null;
	startDate: string | null;
	endDate: string | null;
	assignee?: string;
	notes?: string;
	workTags: string[];
	repeat: TaskRepeatConfig | null;
	repeatSeriesId: string | null;
}

/**
 * Build the next open instance draft from a completed recurring root task.
 * Clears deps, time logs, children; shifts dates by the rule delta.
 */
export function buildNextRecurrenceDraft(args: {
	source: RecurrenceTaskSource;
	nextId: TaskId;
	filePath: string;
	status: string;
	today?: IsoDate;
}): TaskDraft {
	const today = args.today ?? todayIsoDate();
	const repeat = args.source.repeat!;
	const anchor = recurrenceAnchorDay(args.source, today);
	const nextAnchor = nextRepeatDay(anchor, repeat);
	const delta = calendarDaysBetween(anchor, nextAnchor);

	const draft = blankTaskDraft({
		id: args.nextId,
		projectId: args.source.projectId,
		projectLink: args.source.project,
		parentId: null,
		filePath: args.filePath,
		status: args.status as never,
		priority: args.source.priority,
	});
	draft.title = args.source.title;
	draft.important = args.source.important;
	draft.estimateHours = args.source.estimateHours;
	draft.durationDays = args.source.durationDays;
	draft.assignee = args.source.assignee;
	draft.notes = args.source.notes;
	draft.workTags = [...(args.source.workTags ?? [])];
	draft.timeLogs = [];
	draft.blockedBy = [];
	draft.blocking = [];
	draft.childIds = [];
	draft.due = shiftDateTimeByDays(args.source.due, delta);
	draft.scheduled = shiftDateTimeByDays(args.source.scheduled, delta);
	draft.startDate = shiftDateTimeByDays(args.source.startDate, delta);
	draft.endDate = shiftDateTimeByDays(args.source.endDate, delta);
	draft.repeat = { ...repeat };
	draft.repeatSeriesId = args.source.repeatSeriesId?.trim() || args.source.id;
	return draft;
}

export interface SpawnRecurrenceResult {
	spawned: boolean;
	nextId?: TaskId;
	filePath?: string;
	reason?: string;
}

/**
 * After a root task transitions to completed: create the next instance note.
 * Strips `repeat` from the completed note so a re-complete is a no-op.
 * Never calls Scheduler / Auto-schedule.
 */
export async function maybeSpawnRecurrenceOnComplete(args: {
	app: App;
	settings: ProjectsEngineSettings;
	task: RecurrenceTaskSource;
	previousStatus: string;
	nextStatus: string;
	isCompleted: (status: string) => boolean;
	projectFile: TFile;
}): Promise<SpawnRecurrenceResult> {
	const { task, settings } = args;
	if (args.isCompleted(args.previousStatus) || !args.isCompleted(args.nextStatus)) {
		return { spawned: false, reason: "not-a-complete-transition" };
	}
	if (!canRecurTask(task)) {
		return {
			spawned: false,
			reason: task.parentId != null ? "subtask" : "no-repeat",
		};
	}

	const completedFile = args.app.vault.getAbstractFileByPath(task.filePath);
	if (!(completedFile instanceof TFile)) {
		return { spawned: false, reason: "missing-file" };
	}

	return spawnNextRecurringInstance({
		app: args.app,
		settings,
		task,
		completedFile,
		projectFile: args.projectFile,
	});
}

/**
 * Core spawn (assumes eligibility already checked).
 */
export async function spawnNextRecurringInstance(args: {
	app: App;
	settings: ProjectsEngineSettings;
	task: RecurrenceTaskSource;
	completedFile: TFile;
	projectFile: TFile;
}): Promise<SpawnRecurrenceResult> {
	const { app, settings, task, completedFile, projectFile } = args;
	if (!canRecurTask(task)) {
		return { spawned: false, reason: "ineligible" };
	}

	const allTasks = await loadAllTasks(app, settings.tasksFolder, settings.hoursPerManday);
	const nextId = nextTaskId(
		task.projectId,
		allTasks.map((item) => item.id),
	);
	const tasksFolder = resolveProjectTasksFolder(projectFile, settings);
	const preferred = taskNotePath(tasksFolder, nextId, task.title);
	const filePath = uniqueTaskPath(app.vault, preferred);
	const draft = buildNextRecurrenceDraft({
		source: task,
		nextId,
		filePath,
		status: defaultTaskStatusId(settings.taskStatuses),
	});

	await saveTaskNote(app.vault, draft, settings.hoursPerManday);

	await patchTaskFrontmatter(app.vault, completedFile, (data) => {
		delete data.repeat;
		if (!data.repeat_series_id && draft.repeatSeriesId) {
			data.repeat_series_id = draft.repeatSeriesId;
		}
	});

	return { spawned: true, nextId, filePath };
}

/**
 * Map a loaded {@link Task} into recurrence source fields.
 */
export function taskToRecurrenceSource(task: Task): RecurrenceTaskSource {
	return {
		id: task.id,
		title: task.title,
		project: task.project,
		projectId: task.projectId,
		parentId: task.parentId,
		filePath: task.filePath,
		status: task.status,
		priority: task.priority,
		important: task.important,
		estimateHours: task.estimateHours,
		durationDays: task.durationDays,
		due: task.due,
		scheduled: task.scheduled,
		startDate: task.startDate,
		endDate: task.endDate,
		assignee: task.assignee,
		notes: task.notes,
		workTags: [...(task.workTags ?? [])],
		repeat: task.repeat ?? null,
		repeatSeriesId: task.repeatSeriesId ?? null,
	};
}

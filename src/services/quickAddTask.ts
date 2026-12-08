/**
 * @file quickAddTask.ts
 * @purpose Title-first Quick Add: create a root task via existing taskIo helpers.
 * @dependencies taskIo, projectScaffold, blankTaskDraft / saveTaskNote
 * @usedBy GlobalDashboardView (Today), ProjectWorkspaceView, commands
 *
 * Additive only. Optional `scheduled` = today when requested by the Today
 * surface. `#tag` tokens in the title become `pe_work_tags` (not Graph tags).
 */

import type { App } from "obsidian";
import {
	defaultTaskStatusId,
	toWikiLink,
	type IsoDate,
	type ProjectsEngineSettings,
	type TaskId,
} from "../models/types";
import { resolveProjectTasksFolder } from "./projectScaffold";
import {
	blankTaskDraft,
	loadAllTasks,
	nextTaskId,
	saveTaskNote,
	taskNotePath,
	uniqueTaskPath,
} from "./taskIo";
import { extractWorkTagsFromTitle } from "./taskWorkTags";
import type { ProjectRow } from "../views/projectRows";

/**
 * Inputs for {@link createQuickAddTask}.
 */
export interface CreateQuickAddTaskArgs {
	app: App;
	settings: ProjectsEngineSettings;
	/** Target project row (active portfolio). */
	project: ProjectRow;
	/** Required non-empty title. */
	title: string;
	/**
	 * When set, write `scheduled` to this calendar day (Today Quick Add).
	 * Omit / null to leave schedule unset (Workspace Quick Add).
	 */
	scheduleDay?: IsoDate | null;
}

/**
 * Result of a successful Quick Add create.
 */
export interface CreateQuickAddTaskResult {
	taskId: TaskId;
	filePath: string;
	title: string;
	workTags: string[];
}

/**
 * Create a root task under {@link CreateQuickAddTaskArgs.project} with New Task
 * defaults. Writes exclusively through {@link saveTaskNote} (`vault.process`).
 */
export async function createQuickAddTask(
	args: CreateQuickAddTaskArgs,
): Promise<CreateQuickAddTaskResult> {
	const parsed = extractWorkTagsFromTitle(args.title);
	const title = parsed.title.trim();
	if (!title) {
		throw new Error("Title is required");
	}

	const projectId = args.project.id;
	if (!projectId) {
		throw new Error("Project has no id");
	}

	const allTasks = await loadAllTasks(
		args.app,
		args.settings.tasksFolder,
		args.settings.hoursPerManday,
	);
	const id = nextTaskId(
		projectId,
		allTasks.map((task) => task.id),
	);
	const projectLink = toWikiLink(args.project.file.basename);
	const tasksFolder = resolveProjectTasksFolder(args.project.file, args.settings);
	const preferred = taskNotePath(tasksFolder, id, title);
	const filePath = uniqueTaskPath(args.app.vault, preferred);

	const draft = blankTaskDraft({
		id,
		projectId,
		projectLink,
		parentId: null,
		filePath,
		status: defaultTaskStatusId(args.settings.taskStatuses),
	});
	draft.title = title;
	draft.workTags = parsed.tags;
	if (args.scheduleDay) {
		draft.scheduled = args.scheduleDay;
	}

	await saveTaskNote(args.app.vault, draft, args.settings.hoursPerManday);

	return { taskId: id, filePath, title, workTags: parsed.tags };
}

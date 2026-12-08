/**
 * Projects Engine — Obsidian plugin entry point.
 *
 * Registers the ViewRouter-driven Dashboard → Overview → Workspace funnel
 * (adapted from [dotpm/obsidian-pm](https://github.com/dotpm/obsidian-pm) IA),
 * creation modal, settings, entity CRUD, task editor, scheduler undo stack,
 * and a debounced entity indexer.
 *
 * Mobile-first: `isDesktopOnly` is false, writes go through `vault.process`,
 * and no Node.js builtins are imported.
 */

import { Notice, Plugin, TFile } from "obsidian";
import { CommandStack, Scheduler } from "./engine/Scheduler";
import { EntityIndexer } from "./engine/Indexer";
import {
	DEFAULT_SETTINGS,
	type CustomFieldEntityKind,
	type ProjectsEngineSettings,
} from "./models/types";
import { normalizeProjectHeaderFields } from "./services/projectHeaderTitle";
import { ensureDoneTaskStatus, mergeEisenhowerLabels } from "./models/types";
import { normalizeVaultFolder } from "./services/folderPaths";
import { splitFrontmatter } from "./services/frontmatter";
import { scaffoldProjectTree } from "./services/projectScaffold";
import { applyAssignedTaskListTemplate } from "./services/taskListTemplates";
import {
	handleProjectDeepLink,
	PROJECTS_ENGINE_URI_ACTION,
} from "./services/obsidianUri";
import { isValidTeamsChannelUrl, openExternalUrl } from "./services/urls";
import { ProjectsEngineSettingTab } from "./settings";
import { openEntityModal } from "./views/EntityModal";
import { openViewEntityModal } from "./views/ViewEntityModal";
import { openTaskListTemplateModal } from "./views/TaskListTemplateModal";
import { ProjectCreationModal } from "./views/ProjectCreationModal";
import {
	DASHBOARD_VIEW_TYPE,
	DashboardView,
} from "./views/DashboardView";
import {
	GLOBAL_DASHBOARD_VIEW_TYPE,
	GlobalDashboardView,
	activateGlobalDashboardView,
} from "./views/GlobalDashboardView";
import { OVERVIEW_VIEW_TYPE, ProjectOverviewView } from "./views/ProjectOverviewView";
import {
	PROJECT_EDIT_VIEW_TYPE,
	ProjectEditView,
} from "./views/ProjectEditView";
import {
	WORKSPACE_VIEW_TYPE,
	ProjectWorkspaceView,
} from "./views/ProjectWorkspaceView";
import { RELEASE_NOTES_VIEW_TYPE, ReleaseNotesView } from "./views/ReleaseNotesView";
import { TASK_VIEW_TYPE, TaskView } from "./views/TaskView";
import { activateGanttView } from "./views/GanttView";
import { ViewRouter } from "./views/ViewRouter";
import { openTaskEditorForActiveProject } from "./views/TaskEditor";
import { normalizeTemplatesFolder } from "./services/noteTemplates";
import {
	normalisePlannerDayCount,
	normalisePlannerDensityMode,
} from "./services/taskPlanner";
import { normaliseLogicalDayStartHour } from "./services/taskToday";
import {
	PLANNER_VIEW_TYPE,
	PlannerView,
	activatePlannerView,
} from "./views/PlannerView";
import {
	appendTaskTimeLog,
	buildTrackingTimeLog,
	EMPTY_TRACKING_SESSION,
	isTrackingActive,
	normaliseTrackingSession,
	quickLogMinutes,
	type TrackingSession,
} from "./services/taskTracking";
import {
	normaliseReminderMinutesBefore,
	REMINDER_POLL_INTERVAL_MS,
	runTaskReminderTick,
} from "./services/taskReminders";

/**
 * Plugin façade shared with modals, views, and the settings tab.
 */
export default class ProjectsEnginePlugin extends Plugin {
	public override settings!: ProjectsEngineSettings;
	public indexer!: EntityIndexer;
	public router!: ViewRouter;
	public readonly scheduler = new Scheduler();
	public readonly commandStack = new CommandStack();

	/**
	 * Load settings, start the indexer, and register UI surfaces.
	 */
	override async onload(): Promise<void> {
		await this.loadSettings();

		this.indexer = new EntityIndexer(
			this.app,
			() => this.settings,
			this.settings.indexerDebounceMs,
		);
		this.router = new ViewRouter(this);

		this.registerEvent(
			this.app.vault.on("create", () => this.indexer.scheduleRebuild()),
		);
		this.registerEvent(
			this.app.vault.on("modify", () => this.indexer.scheduleRebuild()),
		);
		this.registerEvent(
			this.app.vault.on("delete", () => this.indexer.scheduleRebuild()),
		);
		this.registerEvent(
			this.app.vault.on("rename", () => this.indexer.scheduleRebuild()),
		);
		this.registerEvent(
			this.app.metadataCache.on("resolved", () => this.indexer.scheduleRebuild()),
		);

		this.registerView(DASHBOARD_VIEW_TYPE, (leaf) => new DashboardView(leaf, this));
		this.registerView(
			GLOBAL_DASHBOARD_VIEW_TYPE,
			(leaf) => new GlobalDashboardView(leaf, this),
		);
		this.registerView(PLANNER_VIEW_TYPE, (leaf) => new PlannerView(leaf, this));
		this.registerView(OVERVIEW_VIEW_TYPE, (leaf) => new ProjectOverviewView(leaf, this));
		this.registerView(WORKSPACE_VIEW_TYPE, (leaf) => new ProjectWorkspaceView(leaf, this));
		this.registerView(PROJECT_EDIT_VIEW_TYPE, (leaf) => new ProjectEditView(leaf, this));
		this.registerView(TASK_VIEW_TYPE, (leaf) => new TaskView(leaf, this));
		this.registerView(RELEASE_NOTES_VIEW_TYPE, (leaf) => new ReleaseNotesView(leaf, this));

		/**
		 * Deep link: `obsidian://projects-engine?vault=…&id=PRJ-…&view=overview`
		 * Opens the Overview (or Workspace) ItemView — not the raw `.md` editor.
		 */
		this.registerObsidianProtocolHandler(PROJECTS_ENGINE_URI_ACTION, (params) => {
			void handleProjectDeepLink(this, params);
		});

		this.app.workspace.onLayoutReady(() => {
			this.indexer.rebuild();
		});

		this.addRibbonIcon("briefcase", "Projects Engine: Projects", () => {
			void this.router.openDashboard();
		});

		this.addCommand({
			id: "open-portfolio",
			name: "Open projects pane",
			callback: () => {
				void this.router.openDashboard();
			},
		});

		this.addCommand({
			id: "open-global-dashboard",
			name: "Open global dashboard",
			callback: () => {
				void activateGlobalDashboardView(this);
			},
		});

		this.addCommand({
			id: "open-today",
			name: "Open Today",
			callback: () => {
				void activateGlobalDashboardView(this, { listScope: "today" });
			},
		});

		this.addCommand({
			id: "open-planner",
			name: "Open Planner",
			callback: () => {
				void activatePlannerView(this);
			},
		});

		this.addCommand({
			id: "stop-task-tracking",
			name: "Stop task time tracking",
			checkCallback: (checking) => {
				const active = isTrackingActive(this.getTrackingSession());
				if (checking) {
					return active;
				}
				if (active) {
					void this.stopTracking();
				}
				return active;
			},
		});

		this.addCommand({
			id: "show-release-notes",
			name: "Show release notes",
			callback: () => {
				void this.router.openReleaseNotes();
			},
		});

		this.addCommand({
			id: "open-gantt",
			name: "Open Gantt for current project",
			callback: () => {
				void activateGanttView(this);
			},
		});

		this.addCommand({
			id: "open-workspace",
			name: "Open workspace for current project",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file) {
					return false;
				}
				const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
				if (fm?.pe_type !== "project") {
					return false;
				}
				if (!checking) {
					void this.router.openWorkspace(file.path);
				}
				return true;
			},
		});

		this.addCommand({
			id: "open-overview",
			name: "Open overview for current project",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file) {
					return false;
				}
				const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
				if (fm?.pe_type !== "project") {
					return false;
				}
				if (!checking) {
					void this.router.openOverview(file.path);
				}
				return true;
			},
		});

		this.addCommand({
			id: "edit-current-project",
			name: "Edit current project",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file) {
					return false;
				}
				const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
				if (fm?.pe_type !== "project") {
					return false;
				}
				if (!checking) {
					void this.router.openProjectEdit(file.path);
				}
				return true;
			},
		});

		this.addCommand({
			id: "create-project",
			name: "Create project",
			callback: () => this.openCreationModal(),
		});

		this.addCommand({
			id: "create-task",
			name: "Create task for active project",
			callback: () => {
				void openTaskEditorForActiveProject(this);
			},
		});

		this.registerEntityCommands();

		this.addCommand({
			id: "create-task-list-template",
			name: "Create task list template",
			callback: () => openTaskListTemplateModal(this),
		});

		this.addCommand({
			id: "edit-active-task-list-template",
			name: "Edit active task list template",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file) {
					return false;
				}
				const peType = this.app.metadataCache.getFileCache(file)?.frontmatter?.pe_type;
				if (peType !== "task-list-template") {
					return false;
				}
				if (!checking) {
					openTaskListTemplateModal(this, file);
				}
				return true;
			},
		});

		this.addCommand({
			id: "open-teams-channel",
			name: "Open Teams channel for current project",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file) {
					return false;
				}
				if (checking) {
					return true;
				}
				void this.openTeamsChannel(file);
				return true;
			},
		});

		this.addCommand({
			id: "scheduler-undo",
			name: "Undo last schedule change",
			callback: () => {
				if (!this.commandStack.undo()) {
					new Notice("Nothing to undo");
				} else {
					new Notice("Undid last change");
				}
			},
		});

		this.addCommand({
			id: "scheduler-redo",
			name: "Redo last schedule change",
			callback: () => {
				if (!this.commandStack.redo()) {
					new Notice("Nothing to redo");
				} else {
					new Notice("Redid last change");
				}
			},
		});

		this.addSettingTab(new ProjectsEngineSettingTab(this.app, this));

		// Scheduled-task reminders — poll via registerInterval (cleared on unload).
		this.app.workspace.onLayoutReady(() => {
			void this.validateTrackingSessionOnLoad();
			void runTaskReminderTick({
				app: this.app,
				settings: this.settings,
				persist: () => this.saveSettings(),
			});
			this.registerInterval(
				window.setInterval(() => {
					void runTaskReminderTick({
						app: this.app,
						settings: this.settings,
						persist: () => this.saveSettings(),
					});
				}, REMINDER_POLL_INTERVAL_MS),
			);
		});
	}

	/**
	 * Cancel pending indexer timers so a disabled plugin does not rebuild later.
	 * Intervals registered with {@link Plugin.registerInterval} are cleared by Obsidian.
	 */
	override onunload(): void {
		this.indexer?.cancel();
		this.commandStack.clear();
	}

	public openCreationModal(): void {
		new ProjectCreationModal(this.app, this).open();
	}

	/**
	 * Merge persisted data onto {@link DEFAULT_SETTINGS}.
	 */
	public async loadSettings(): Promise<void> {
		const saved = (await this.loadData()) as Partial<ProjectsEngineSettings> | null;
		this.settings = {
			...DEFAULT_SETTINGS,
			...saved,
			projectStatuses: DEFAULT_SETTINGS.projectStatuses.map((item) => ({ ...item })),
			taskStatuses: DEFAULT_SETTINGS.taskStatuses.map((item) => ({ ...item })),
			eisenhowerLabels: mergeEisenhowerLabels(saved?.eisenhowerLabels),
			projectHeaderFields: normalizeProjectHeaderFields(saved?.projectHeaderFields),
			customFieldSchemas: [],
		};
		if (saved?.customFieldSchemas && Array.isArray(saved.customFieldSchemas)) {
			this.settings.customFieldSchemas = saved.customFieldSchemas;
		}
		if (saved?.projectStatuses && Array.isArray(saved.projectStatuses) && saved.projectStatuses.length > 0) {
			this.settings.projectStatuses = saved.projectStatuses
				.filter((item) => item && typeof item.id === "string" && typeof item.label === "string")
				.map((item) => ({
					id: item.id.trim(),
					label: item.label.trim() || item.id,
					color: typeof item.color === "string" ? item.color : undefined,
					archived: item.archived === true,
				}))
				.filter((item) => item.id.length > 0);
		}
		if (this.settings.projectStatuses.length === 0) {
			this.settings.projectStatuses = DEFAULT_SETTINGS.projectStatuses.map((item) => ({
				...item,
			}));
		}
		if (saved?.taskStatuses && Array.isArray(saved.taskStatuses) && saved.taskStatuses.length > 0) {
			this.settings.taskStatuses = saved.taskStatuses
				.filter((item) => item && typeof item.id === "string" && typeof item.label === "string")
				.map((item) => ({
					id: item.id.trim(),
					label: item.label.trim() || item.id,
					color: typeof item.color === "string" ? item.color : undefined,
					archived: item.archived === true,
				}))
				.filter((item) => item.id.length > 0);
		} else {
			this.settings.taskStatuses = DEFAULT_SETTINGS.taskStatuses.map((item) => ({ ...item }));
		}
		if (this.settings.taskStatuses.length === 0) {
			this.settings.taskStatuses = DEFAULT_SETTINGS.taskStatuses.map((item) => ({
				...item,
			}));
		}
		// Locked Done: always present, never archived (label may be renamed).
		this.settings.taskStatuses = ensureDoneTaskStatus(this.settings.taskStatuses);
		if (this.settings.projectSurface !== "workspace") {
			this.settings.projectSurface = "overview";
		}
		if (this.settings.taskEditorSurface !== "tab") {
			this.settings.taskEditorSurface = "modal";
		}
		if (
			this.settings.defaultView !== "gantt" &&
			this.settings.defaultView !== "kanban" &&
			this.settings.defaultView !== "eisenhower"
		) {
			this.settings.defaultView = "table";
		}
		if (!Number.isFinite(this.settings.hoursPerManday) || this.settings.hoursPerManday <= 0) {
			this.settings.hoursPerManday = 8;
		}
		this.settings.defaultPm =
			typeof this.settings.defaultPm === "string" ? this.settings.defaultPm.trim() : "";
		this.settings.defaultNonPmRole =
			typeof this.settings.defaultNonPmRole === "string"
				? this.settings.defaultNonPmRole.trim()
				: "";
		const dateFormats = new Set(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]);
		if (!dateFormats.has(this.settings.dateFormat)) {
			this.settings.dateFormat = "DD/MM/YYYY";
		}
		if (this.settings.timeFormat !== "12h") {
			this.settings.timeFormat = "24h";
		}
		const zooms = new Set(["day", "week", "month", "quarter", "year"]);
		if (!zooms.has(this.settings.ganttGranularity)) {
			this.settings.ganttGranularity = "week";
		}
		if (
			this.settings.ganttWeekLabel !== "dateRange" &&
			this.settings.ganttWeekLabel !== "both"
		) {
			this.settings.ganttWeekLabel = "weekNumber";
		}
		if (
			this.settings.lineBorders !== "none" &&
			this.settings.lineBorders !== "vertical" &&
			this.settings.lineBorders !== "both"
		) {
			this.settings.lineBorders = "horizontal";
		}
		this.settings.showSubtreeConnections = this.settings.showSubtreeConnections !== false;
		this.settings.kanbanShowSubtasks = this.settings.kanbanShowSubtasks === true;
		this.settings.kanbanShowDescriptionPreview =
			this.settings.kanbanShowDescriptionPreview === true;
		this.settings.autoSchedule = this.settings.autoSchedule !== false;
		// Default on (matches prior Task Editor ASAP). Explicit false still disables pull-forward.
		this.settings.pullForwardOnEarlyFinish =
			this.settings.pullForwardOnEarlyFinish !== false;
		this.settings.reminderMinutesBefore = normaliseReminderMinutesBefore(
			this.settings.reminderMinutesBefore,
			15,
		);
		this.settings.logicalDayStartHour = normaliseLogicalDayStartHour(
			this.settings.logicalDayStartHour,
			0,
		);
		this.settings.plannerDensityMode = normalisePlannerDensityMode(
			this.settings.plannerDensityMode,
		);
		this.settings.plannerDayCount = normalisePlannerDayCount(
			this.settings.plannerDayCount,
			28,
		);
		this.settings.plannerShowCapacity = this.settings.plannerShowCapacity !== false;
		const tracking = normaliseTrackingSession({
			trackingTaskId: this.settings.trackingTaskId,
			trackingStartedAt: this.settings.trackingStartedAt,
			trackingFilePath: this.settings.trackingFilePath,
			trackingTaskTitle: this.settings.trackingTaskTitle,
		});
		this.settings.trackingTaskId = tracking.trackingTaskId;
		this.settings.trackingStartedAt = tracking.trackingStartedAt;
		this.settings.trackingFilePath = tracking.trackingFilePath;
		this.settings.trackingTaskTitle = tracking.trackingTaskTitle;
		this.settings.reminderFiredKeys = Array.isArray(this.settings.reminderFiredKeys)
			? this.settings.reminderFiredKeys.filter(
					(key): key is string => typeof key === "string" && key.length > 0,
				)
			: [];
		this.settings.saveTaskOnClose = this.settings.saveTaskOnClose !== false;
		this.settings.showReleaseNotes = this.settings.showReleaseNotes !== false;
		this.settings.showPrince2RegisterWidgets =
			this.settings.showPrince2RegisterWidgets !== false;
		this.settings.scaffoldTasksFolder = this.settings.scaffoldTasksFolder || "Tasks";
		this.settings.scaffoldInitiationFolder =
			this.settings.scaffoldInitiationFolder || "Initiation";
		this.settings.scaffoldDocumentsFolder =
			this.settings.scaffoldDocumentsFolder || "Documents";
		this.settings.scaffoldRegistersFolder =
			this.settings.scaffoldRegistersFolder || "Registers";
		this.settings.taskListTemplatesFolder =
			this.settings.taskListTemplatesFolder ||
			"Projects/Entities/Task List Templates";
		this.settings.templatesFolder = normalizeTemplatesFolder(
			this.settings.templatesFolder || "Templates",
		);
		this.settings.projectsFolder = normalizeVaultFolder(
			this.settings.projectsFolder || "Projects",
			"Projects",
		);
		this.settings.archivedProjectsFolder = normalizeVaultFolder(
			typeof this.settings.archivedProjectsFolder === "string"
				? this.settings.archivedProjectsFolder
				: "Projects_Archived",
			"Projects_Archived",
		);
		this.settings.customersFolder = normalizeVaultFolder(
			this.settings.customersFolder || "Projects/Entities/Customers",
			"Projects/Entities/Customers",
		);
		this.settings.teamMembersFolder = normalizeVaultFolder(
			this.settings.teamMembersFolder || "Projects/Entities/Team Members",
			"Projects/Entities/Team Members",
		);
		this.settings.projectTypesFolder = normalizeVaultFolder(
			this.settings.projectTypesFolder || "Projects/Entities/Project Types",
			"Projects/Entities/Project Types",
		);
		this.settings.technologiesFolder = normalizeVaultFolder(
			this.settings.technologiesFolder || "Projects/Entities/Technologies",
			"Projects/Entities/Technologies",
		);
		this.settings.stakeholdersFolder = normalizeVaultFolder(
			this.settings.stakeholdersFolder || "Projects/Entities/Stakeholders",
			"Projects/Entities/Stakeholders",
		);
		this.settings.taskListTemplatesFolder = normalizeVaultFolder(
			this.settings.taskListTemplatesFolder,
			"Projects/Entities/Task List Templates",
		);
		this.settings.tasksFolder = normalizeVaultFolder(
			this.settings.tasksFolder || "Projects/Tasks",
			"Projects/Tasks",
		);
	}

	public async saveSettings(): Promise<void> {
		this.settings.taskStatuses = ensureDoneTaskStatus(this.settings.taskStatuses);
		this.settings.projectHeaderFields = normalizeProjectHeaderFields(
			this.settings.projectHeaderFields,
		);
		await this.saveData(this.settings);
	}

	/** Current live-timer session from Settings (data.json). */
	public getTrackingSession(): TrackingSession {
		return {
			trackingTaskId: this.settings.trackingTaskId,
			trackingStartedAt: this.settings.trackingStartedAt,
			trackingFilePath: this.settings.trackingFilePath,
			trackingTaskTitle: this.settings.trackingTaskTitle,
		};
	}

	/** True when the live timer is running (optionally for a specific task). */
	public isTrackingTask(taskId?: string): boolean {
		const session = this.getTrackingSession();
		if (!isTrackingActive(session)) {
			return false;
		}
		if (taskId) {
			return session.trackingTaskId === taskId;
		}
		return true;
	}

	/**
	 * Start live tracking for a task. One active timer only — stops the previous
	 * session first (writes its `time_logs` when long enough).
	 */
	public async startTracking(task: {
		id: string;
		title: string;
		filePath: string;
	}): Promise<void> {
		if (this.isTrackingTask(task.id)) {
			new Notice("Already tracking this task");
			return;
		}
		if (isTrackingActive(this.getTrackingSession())) {
			await this.stopTracking({ silent: true });
		}
		const file = this.app.vault.getAbstractFileByPath(task.filePath);
		if (!(file instanceof TFile)) {
			new Notice("Task note not found");
			return;
		}
		this.settings.trackingTaskId = task.id;
		this.settings.trackingStartedAt = new Date().toISOString();
		this.settings.trackingFilePath = task.filePath;
		this.settings.trackingTaskTitle = task.title.trim() || task.id;
		await this.saveSettings();
		new Notice(`Tracking “${this.settings.trackingTaskTitle}”`);
		this.refreshOpenViews();
	}

	/**
	 * Stop the live timer and append a `time_logs` row when duration ≥ 1 minute.
	 */
	public async stopTracking(options?: { silent?: boolean }): Promise<void> {
		const session = this.getTrackingSession();
		if (!isTrackingActive(session)) {
			if (!options?.silent) {
				new Notice("No active timer");
			}
			return;
		}
		const file = this.app.vault.getAbstractFileByPath(session.trackingFilePath);
		const log = buildTrackingTimeLog({
			startedAtIso: session.trackingStartedAt,
		});
		Object.assign(this.settings, EMPTY_TRACKING_SESSION);
		await this.saveSettings();

		if (!(file instanceof TFile)) {
			new Notice("Tracking stopped — task note missing; time not saved");
			this.refreshOpenViews();
			return;
		}
		if (!log) {
			if (!options?.silent) {
				new Notice("Tracking stopped — session shorter than 1 minute (not saved)");
			}
			this.refreshOpenViews();
			return;
		}
		try {
			await appendTaskTimeLog(
				this.app.vault,
				file,
				log,
				this.settings.hoursPerManday,
			);
			if (!options?.silent) {
				new Notice(`Logged ${log.duration} h on “${session.trackingTaskTitle || session.trackingTaskId}”`);
			}
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			new Notice(`Could not save time log: ${message}`);
		}
		this.refreshOpenViews();
	}

	/** Clear the live timer without writing a time log. */
	public async discardTracking(): Promise<void> {
		if (!isTrackingActive(this.getTrackingSession())) {
			new Notice("No active timer");
			return;
		}
		Object.assign(this.settings, EMPTY_TRACKING_SESSION);
		await this.saveSettings();
		new Notice("Tracking discarded");
		this.refreshOpenViews();
	}

	/**
	 * Quick +N minutes on a task without starting the live timer.
	 */
	public async quickLogTaskMinutes(
		task: { filePath: string; title?: string; id?: string },
		minutes: number,
	): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(task.filePath);
		if (!(file instanceof TFile)) {
			new Notice("Task note not found");
			return;
		}
		try {
			const log = await quickLogMinutes(
				this.app.vault,
				file,
				minutes,
				this.settings.hoursPerManday,
			);
			new Notice(
				`Logged +${minutes}m (${log.duration} h) on “${task.title?.trim() || task.id || "task"}”`,
			);
			this.refreshOpenViews();
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			new Notice(`Could not quick log: ${message}`);
		}
	}

	/**
	 * After reload: resume banner if the note still exists; otherwise discard with Notice.
	 */
	private async validateTrackingSessionOnLoad(): Promise<void> {
		const session = this.getTrackingSession();
		if (!isTrackingActive(session)) {
			return;
		}
		const file = this.app.vault.getAbstractFileByPath(session.trackingFilePath);
		if (!(file instanceof TFile)) {
			Object.assign(this.settings, EMPTY_TRACKING_SESSION);
			await this.saveSettings();
			new Notice("Previous tracking session discarded — task note missing");
			return;
		}
		new Notice(
			`Resumed tracking “${session.trackingTaskTitle || session.trackingTaskId}” (use Stop to save)`,
		);
	}

	/**
	 * Called by the creation modal after a project note is written so the
	 * containment tree (Tasks / Initiation / Documents / Registers) is
	 * scaffolded, an optional task-list template is applied, and the router
	 * can open the new project.
	 */
	public async afterProjectCreated(
		file: TFile,
		governance: string,
		projectId: string,
		name: string,
	): Promise<void> {
		await scaffoldProjectTree({
			vault: this.app.vault,
			projectFile: file,
			projectId,
			projectName: name,
			governance: governance === "PRINCE2" ? "PRINCE2" : "Semplificato",
			settings: this.settings,
		});
		const applied = await applyAssignedTaskListTemplate({
			app: this.app,
			vault: this.app.vault,
			projectFile: file,
			projectId,
			settings: this.settings,
		});
		if (applied && applied.created > 0) {
			new Notice(`Applied task list template (${applied.created} tasks)`);
		}
		await this.router.openProjectLink(file.path);
	}

	/**
	 * Refresh every open Projects Engine leaf after a status / data mutation.
	 */
	public refreshOpenViews(): void {
		for (const leaf of this.app.workspace.getLeavesOfType(DASHBOARD_VIEW_TYPE)) {
			if (leaf.view instanceof DashboardView) {
				leaf.view.refresh();
			}
		}
		for (const leaf of this.app.workspace.getLeavesOfType(OVERVIEW_VIEW_TYPE)) {
			if (leaf.view instanceof ProjectOverviewView) {
				void leaf.view.refresh();
			}
		}
		for (const leaf of this.app.workspace.getLeavesOfType(WORKSPACE_VIEW_TYPE)) {
			if (leaf.view instanceof ProjectWorkspaceView) {
				void leaf.view.refresh();
			}
		}
		for (const leaf of this.app.workspace.getLeavesOfType(GLOBAL_DASHBOARD_VIEW_TYPE)) {
			if (leaf.view instanceof GlobalDashboardView) {
				leaf.view.refresh();
			}
		}
		for (const leaf of this.app.workspace.getLeavesOfType(PLANNER_VIEW_TYPE)) {
			if (leaf.view instanceof PlannerView) {
				leaf.view.refresh();
			}
		}
	}

	private registerEntityCommands(): void {
		const kinds: { id: string; kind: CustomFieldEntityKind; createName: string; viewName: string }[] = [
			{ id: "customer", kind: "customer", createName: "Create customer", viewName: "View customer entities" },
			{ id: "stakeholder", kind: "stakeholder", createName: "Create stakeholder", viewName: "View stakeholder entities" },
			{ id: "project-type", kind: "project-type", createName: "Create project type", viewName: "View project type entities" },
			{ id: "technology", kind: "project-technology", createName: "Create technology", viewName: "View technology entities" },
		];
		for (const item of kinds) {
			this.addCommand({
				id: `create-${item.id}`,
				name: item.createName,
				callback: () => openEntityModal(this, item.kind),
			});
			this.addCommand({
				id: `view-${item.id}`,
				name: item.viewName,
				callback: () => openViewEntityModal(this, item.kind),
			});
		}

		this.addCommand({
			id: "edit-active-entity",
			name: "Edit active entity note",
			checkCallback: (checking) => {
				const file = this.app.workspace.getActiveFile();
				if (!file) {
					return false;
				}
				const peType = this.app.metadataCache.getFileCache(file)?.frontmatter?.pe_type;
				const kind = peTypeToCustomKind(peType);
				if (!kind) {
					return false;
				}
				if (!checking) {
					openEntityModal(this, kind, file);
				}
				return true;
			},
		});
	}

	/**
	 * Quick-launch the Teams channel stored on the active project note.
	 */
	private async openTeamsChannel(file: TFile): Promise<void> {
		const markdown = await this.app.vault.cachedRead(file);
		const { data } = splitFrontmatter(markdown);
		const url = typeof data.teams_channel_url === "string" ? data.teams_channel_url.trim() : "";
		if (!url) {
			new Notice("This note has no teams_channel_url");
			return;
		}
		if (!isValidTeamsChannelUrl(url)) {
			new Notice("teams_channel_url is not a valid Teams link");
			return;
		}
		openExternalUrl(url);
	}
}

function peTypeToCustomKind(peType: unknown): CustomFieldEntityKind | null {
	switch (peType) {
		case "customer":
			return "customer";
		case "team-member":
			return "stakeholder";
		case "project-type":
			return "project-type";
		case "technology":
			return "project-technology";
		case "stakeholder":
			return "stakeholder";
		default:
			return null;
	}
}

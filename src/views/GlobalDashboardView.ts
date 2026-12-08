/**
 * @file GlobalDashboardView.ts
 * @purpose Global Tasks Dashboard — all tasks across projects with shared filters.
 * @dependencies taskIo, TableSubView / KanbanSubView / EisenhowerSubView,
 *   GlobalDashboardChrome, ProjectPickerModal, openTaskEditor, taskToday, quickAddTask
 * @usedBy main.ts, ViewRouter, DashboardView toolbar
 *
 * Reuses project Task section chrome (search, Today/All/Filter, view switchers) and the
 * same SubViews as Workspace — Table / Board / Eisenhower — without duplicating
 * filter or card/table rendering. Today scope filters by plan day (`scheduled`, else
 * `due`) and does not change All-mode behaviour. Project names render as clickable
 * text links; overdue rows keep `.pe-task-row--overdue` highlighting.
 */

import { ItemView, Notice, WorkspaceLeaf } from "obsidian";
import type ProjectsEnginePlugin from "../main";
import {
	toWikiLink,
	type Task,
	type TaskId,
	type TaskPriority,
} from "../models/types";
import { createQuickAddTask } from "../services/quickAddTask";
import { loadAllTasks } from "../services/taskIo";
import {
	countTodayScope,
	filterTodayScopeTasks,
	logicalDayIso,
} from "../services/taskToday";
import { collectWorkTags } from "../services/taskWorkTags";
import { EmptyState } from "../ui/EmptyState";
import {
	renderGlobalDashboardChrome,
	type GlobalDashboardListScope,
	type GlobalDashboardMode,
} from "../ui/GlobalDashboardChrome";
import { ProjectPickerModal } from "../ui/ProjectPickerModal";
import { mountQuickAddBar } from "../ui/QuickAddBar";
import {
	clearTrackingBanner,
	mountTrackingBanner,
} from "../ui/TrackingBanner";
import { isTrackingActive } from "../services/taskTracking";
import { loadActiveProjectRows, type ProjectRow } from "./projectRows";
import { openTaskEditor } from "./TaskEditor";
import type { SubView } from "./SubView";
import { EisenhowerSubView } from "./subviews/EisenhowerSubView";
import { KanbanSubView } from "./subviews/KanbanSubView";
import {
	TableSubView,
	type TaskDashboardFilters,
} from "./subviews/TableSubView";

/** Registered ItemView type id. */
export const GLOBAL_DASHBOARD_VIEW_TYPE = "projects-engine-global-dashboard";

const TASK_PRIORITY_FILTERS: Array<"all" | TaskPriority> = [
	"all",
	"none",
	"low",
	"medium",
	"high",
	"urgent",
];

interface GlobalDashboardState {
	listScope?: GlobalDashboardListScope;
	[key: string]: unknown;
}

/**
 * Leaf aggregating tasks from every project with Table / Board / Eisenhower.
 */
export class GlobalDashboardView extends ItemView {
	private tasks: Task[] = [];
	private projects: ProjectRow[] = [];
	private mode: GlobalDashboardMode = "table";
	private listScope: GlobalDashboardListScope = "all";
	private filters: TaskDashboardFilters = {
		text: "",
		status: "all",
		priority: "all",
		hideCompleted: false,
		workTag: "",
	};
	private showFilterPanel = false;
	private reloadTimer: number | null = null;
	private chromeEl!: HTMLElement;
	private trackingEl!: HTMLElement;
	private quickAddEl!: HTMLElement;
	private filterEl!: HTMLElement;
	private bodyEl!: HTMLElement;
	private subview: SubView | null = null;
	/** Survives TableSubView remounts across vault refresh. */
	private readonly tableCollapsedIds = new Set<TaskId>();
	/** Last project chosen in Quick Add (session-local). */
	private quickAddProjectId = "";

	constructor(
		leaf: WorkspaceLeaf,
		private readonly plugin: ProjectsEnginePlugin,
	) {
		super(leaf);
		this.navigation = false;
	}

	override getViewType(): string {
		return GLOBAL_DASHBOARD_VIEW_TYPE;
	}

	override getDisplayText(): string {
		return this.listScope === "today" ? "Today" : "Global Dashboard";
	}

	override getIcon(): string {
		return this.listScope === "today" ? "sun" : "layout-list";
	}

	override getState(): GlobalDashboardState {
		return { listScope: this.listScope };
	}

	override async setState(state: GlobalDashboardState, result: unknown): Promise<void> {
		if (state.listScope === "today" || state.listScope === "all") {
			this.listScope = state.listScope;
		}
		await super.setState(state, result as import("obsidian").ViewStateResult);
		if (this.chromeEl) {
			this.renderChrome();
			this.renderTrackingBanner();
			this.renderQuickAdd();
			this.renderCurrentView();
			this.leaf.view.app.workspace.requestSaveLayout();
		}
	}

	/**
	 * Switch list scope (All vs Today) and refresh chrome / body.
	 */
	public setListScope(scope: GlobalDashboardListScope): void {
		if (this.listScope === scope) {
			this.renderChrome();
			this.renderTrackingBanner();
			this.renderQuickAdd();
			this.renderCurrentView();
			return;
		}
		this.listScope = scope;
		if (scope === "today") {
			this.mode = "table";
			this.filters.hideCompleted = true;
		}
		this.app.workspace.requestSaveLayout();
		this.renderChrome();
		this.renderTrackingBanner();
		this.renderQuickAdd();
		this.renderCurrentView();
	}

	override async onOpen(): Promise<void> {
		this.containerEl.addClass("pe-view");
		const root = this.contentEl;
		root.empty();
		root.addClass("pe-root");
		root.addClass("pe-global-dashboard");
		this.chromeEl = root.createDiv({ cls: "pe-chrome-mount" });
		this.trackingEl = root.createDiv({ cls: "pe-tracking-banner-mount" });
		this.quickAddEl = root.createDiv({ cls: "pe-quick-add-mount" });
		this.filterEl = root.createDiv({ cls: "pe-chrome-filter-panel" });
		this.bodyEl = root.createDiv({ cls: "pe-content" });
		this.bodyEl.addClass("pe-shared-task-surface");
		this.registerVaultListeners();
		await this.reload();
	}

	override async onClose(): Promise<void> {
		if (this.reloadTimer !== null) {
			window.clearTimeout(this.reloadTimer);
			this.reloadTimer = null;
		}
		if (this.trackingEl) {
			clearTrackingBanner(this.trackingEl);
		}
		this.subview?.destroy?.();
		this.subview = null;
		this.contentEl.empty();
	}

	/** Public refresh for {@link ProjectsEnginePlugin.refreshOpenViews}. */
	public refresh(): void {
		void this.reload();
	}

	private registerVaultListeners(): void {
		const schedule = (): void => {
			if (this.reloadTimer !== null) {
				window.clearTimeout(this.reloadTimer);
			}
			this.reloadTimer = window.setTimeout(() => {
				this.reloadTimer = null;
				void this.reload();
			}, this.plugin.settings.indexerDebounceMs);
		};
		this.registerEvent(this.app.vault.on("create", schedule));
		this.registerEvent(this.app.vault.on("modify", schedule));
		this.registerEvent(this.app.vault.on("delete", schedule));
		this.registerEvent(this.app.vault.on("rename", schedule));
		this.registerEvent(this.app.metadataCache.on("resolved", schedule));
	}

	private async reload(): Promise<void> {
		this.plugin.indexer.rebuild();
		this.projects = loadActiveProjectRows(this.app, this.plugin.settings);
		const activeIds = new Set(this.projects.map((row) => row.id));
		const allTasks = await loadAllTasks(
			this.app,
			this.plugin.settings.tasksFolder,
			this.plugin.settings.hoursPerManday,
		);
		this.tasks = allTasks.filter((task) => activeIds.has(task.projectId));
		if (
			this.quickAddProjectId &&
			!this.projects.some((project) => project.id === this.quickAddProjectId)
		) {
			this.quickAddProjectId = "";
		}
		if (!this.quickAddProjectId && this.projects.length === 1) {
			this.quickAddProjectId = this.projects[0]!.id;
		}
		this.renderChrome();
		this.renderTrackingBanner();
		this.renderQuickAdd();
		this.renderCurrentView();
	}

	private renderTrackingBanner(): void {
		if (!this.trackingEl) {
			return;
		}
		const session = this.plugin.getTrackingSession();
		if (!isTrackingActive(session)) {
			clearTrackingBanner(this.trackingEl);
			return;
		}
		mountTrackingBanner({
			container: this.trackingEl,
			taskTitle: session.trackingTaskTitle || session.trackingTaskId,
			startedAtIso: session.trackingStartedAt,
			onStop: () => {
				void this.plugin.stopTracking();
			},
			onDiscard: () => {
				void this.plugin.discardTracking();
			},
		});
	}

	private logicalToday(): string {
		return logicalDayIso(new Date(), this.plugin.settings.logicalDayStartHour);
	}

	private scopedTasks(): Task[] {
		if (this.listScope !== "today") {
			return this.tasks;
		}
		return filterTodayScopeTasks(
			this.tasks,
			this.logicalToday(),
			this.plugin.settings.taskStatuses,
		);
	}

	private renderChrome(): void {
		const filterActive =
			this.filters.status !== "all" ||
			this.filters.priority !== "all" ||
			Boolean(this.filters.workTag?.trim()) ||
			this.showFilterPanel;

		let scopeBadgeText: string | undefined;
		if (this.listScope === "today") {
			const counts = countTodayScope(
				this.tasks,
				this.logicalToday(),
				this.plugin.settings.taskStatuses,
			);
			scopeBadgeText =
				counts.overdue > 0
					? `${counts.today} today · ${counts.overdue} overdue`
					: `${counts.today} today`;
		}

		renderGlobalDashboardChrome({
			container: this.chromeEl,
			mode: this.mode,
			listScope: this.listScope,
			searchText: this.filters.text,
			filterAll: !filterActive,
			scopeBadgeText,
			onModeChange: (mode) => {
				this.mode = mode;
				this.renderChrome();
				this.renderCurrentView();
			},
			onListScopeChange: (scope) => {
				this.setListScope(scope);
			},
			onSearchChange: (text) => {
				this.filters.text = text;
				this.renderCurrentView();
			},
			onAddTask: () => this.openNewTask(),
			onOpenPlanner: () => {
				void this.plugin.router.openPlanner();
			},
			onBackToProjects: () => {
				void this.plugin.router.openDashboard();
			},
			onAllClick: () => {
				this.filters = {
					text: this.filters.text,
					status: "all",
					priority: "all",
					hideCompleted: this.filters.hideCompleted,
					workTag: "",
				};
				this.showFilterPanel = false;
				this.renderChrome();
				this.renderCurrentView();
			},
			onFilterClick: () => {
				this.showFilterPanel = !this.showFilterPanel;
				this.renderChrome();
			},
			showHideCompleted: this.mode === "table",
			hideCompleted: this.filters.hideCompleted,
			onHideCompletedToggle: () => {
				this.filters.hideCompleted = !this.filters.hideCompleted;
				this.renderChrome();
				this.renderCurrentView();
			},
		});

		this.filterEl.empty();
		if (this.showFilterPanel) {
			this.filterEl.addClass("is-open");
			if (this.listScope === "all") {
				const status = this.filterEl.createEl("select", {
					cls: "pe-input pe-touch-target pe-header-filter",
					attr: { "aria-label": "Filter by status" },
				});
				status.createEl("option", {
					text: "All statuses",
					attr: { value: "all" },
				});
				const statusOptions = this.plugin.settings.taskStatuses;
				const knownIds = new Set(statusOptions.map((item) => item.id));
				for (const option of statusOptions) {
					status.createEl("option", {
						text: option.label,
						attr: { value: option.id },
					});
				}
				if (this.filters.status !== "all" && !knownIds.has(this.filters.status)) {
					status.createEl("option", {
						text: this.filters.status,
						attr: { value: this.filters.status },
					});
				}
				status.value = this.filters.status;
				status.addEventListener("change", () => {
					this.filters.status = status.value as TaskDashboardFilters["status"];
					this.renderChrome();
					this.renderCurrentView();
				});

				const priority = this.filterEl.createEl("select", {
					cls: "pe-input pe-touch-target pe-header-filter",
					attr: { "aria-label": "Filter by priority" },
				});
				for (const value of TASK_PRIORITY_FILTERS) {
					priority.createEl("option", {
						text: value === "all" ? "All priorities" : value,
						attr: { value },
					});
				}
				priority.value = this.filters.priority;
				priority.addEventListener("change", () => {
					this.filters.priority = priority.value as TaskDashboardFilters["priority"];
					this.renderChrome();
					this.renderCurrentView();
				});
			}

			const tagSelect = this.filterEl.createEl("select", {
				cls: "pe-input pe-touch-target pe-header-filter",
				attr: { "aria-label": "Filter by work tag" },
			});
			tagSelect.createEl("option", {
				text: "All work tags",
				attr: { value: "" },
			});
			for (const tag of collectWorkTags(this.tasks)) {
				tagSelect.createEl("option", {
					text: `#${tag}`,
					attr: { value: tag },
				});
			}
			tagSelect.value = this.filters.workTag ?? "";
			tagSelect.addEventListener("change", () => {
				this.filters.workTag = tagSelect.value;
				this.renderChrome();
				this.renderCurrentView();
			});
		} else {
			this.filterEl.removeClass("is-open");
		}
	}

	private renderQuickAdd(): void {
		this.quickAddEl.addClass("is-visible");
		const sorted = [...this.projects].sort((a, b) =>
			a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
		);
		mountQuickAddBar({
			container: this.quickAddEl,
			placeholder:
				this.listScope === "today"
					? "Quick add for today… (#tag optional)"
					: "Quick add task… (#tag optional)",
			projects: sorted.map((project) => ({
				id: project.id,
				label: `${project.id} — ${project.name}`,
			})),
			selectedProjectId: this.quickAddProjectId,
			onProjectChange: (id) => {
				this.quickAddProjectId = id;
			},
			onSubmit: async (title) => {
				await this.submitQuickAdd(title);
			},
		});
	}

	private async submitQuickAdd(title: string): Promise<void> {
		if (this.projects.length === 0) {
			new Notice("Create a project first");
			return;
		}
		const project =
			this.projects.find((row) => row.id === this.quickAddProjectId) ?? null;
		if (!project) {
			new Notice("Select a project for Quick Add");
			return;
		}
		try {
			await createQuickAddTask({
				app: this.app,
				settings: this.plugin.settings,
				project,
				title,
				scheduleDay: this.listScope === "today" ? this.logicalToday() : null,
			});
			new Notice(
				this.listScope === "today"
					? `Added “${title.trim()}” for today`
					: `Added “${title.trim()}”`,
			);
			await this.reload();
			this.plugin.refreshOpenViews();
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			new Notice(`Could not add task: ${message}`);
		}
	}

	private renderCurrentView(): void {
		this.subview?.destroy?.();
		this.subview = null;
		this.bodyEl.empty();

		if (this.projects.length === 0 && this.tasks.length === 0) {
			new EmptyState(this.bodyEl)
				.setIcon("◇")
				.setTitle("No projects yet")
				.setBody("Create a project first, then add tasks from Global Dashboard.")
				.setAction("Projects", () => {
					void this.plugin.router.openDashboard();
				});
			return;
		}

		const sourceTasks = this.scopedTasks();
		if (this.listScope === "today" && sourceTasks.length === 0) {
			new EmptyState(this.bodyEl)
				.setIcon("☀")
				.setTitle("Nothing for today")
				.setBody(
					"Quick Add a task above, or use Move to Today on a task in All / a project table.",
				);
			return;
		}

		const onChanged = (): void => {
			void this.reload();
			this.plugin.refreshOpenViews();
		};
		const onNewTask = (): void => this.openNewTask();

		const scopedTasks = sourceTasks.filter((task) => {
			if (this.filters.status !== "all" && task.status !== this.filters.status) {
				return false;
			}
			if (this.filters.priority !== "all" && task.priority !== this.filters.priority) {
				return false;
			}
			const workTag = this.filters.workTag?.trim() ?? "";
			if (workTag) {
				const tags = task.workTags ?? [];
				if (!tags.includes(workTag)) {
					return false;
				}
			}
			return true;
		});

		const showScheduleActions = true;

		if (this.mode === "table") {
			this.subview = new TableSubView({
				app: this.app,
				plugin: this.plugin,
				projects: this.projects,
				tasks: sourceTasks,
				filters: { ...this.filters },
				container: this.bodyEl,
				showProjectBadge: true,
				showScheduleActions,
				onNewTask,
				collapsedIds: this.tableCollapsedIds,
			});
		} else if (this.mode === "eisenhower") {
			this.subview = new EisenhowerSubView({
				app: this.app,
				plugin: this.plugin,
				projects: this.projects,
				tasks: scopedTasks,
				filterText: this.filters.text,
				container: this.bodyEl,
				onChanged,
				showProjectBadge: true,
				onNewTask,
			});
		} else {
			this.subview = new KanbanSubView({
				app: this.app,
				plugin: this.plugin,
				projects: this.projects,
				tasks: scopedTasks,
				filterText: this.filters.text,
				container: this.bodyEl,
				onChanged,
				showProjectBadge: true,
				onNewTask,
			});
		}
		this.subview.render();
	}

	/**
	 * New Task from Global Dashboard — project dropdown then existing task modal.
	 */
	private openNewTask(): void {
		if (this.projects.length === 0) {
			new Notice("Create a project first");
			return;
		}
		new ProjectPickerModal(this.app, {
			projects: this.projects,
			title: "New Task",
			message: "Select the project for this task.",
			initialProjectId: this.quickAddProjectId || undefined,
			onPick: (project) => {
				this.quickAddProjectId = project.id;
				void openTaskEditor(this.plugin, {
					projectId: project.id,
					projectLink: toWikiLink(project.file.basename),
					onSaved: () => void this.reload(),
				});
			},
		}).open();
	}
}

/**
 * Activate or reveal the Global Dashboard leaf.
 */
export async function activateGlobalDashboardView(
	plugin: ProjectsEnginePlugin,
	options?: { listScope?: GlobalDashboardListScope },
): Promise<void> {
	const { workspace } = plugin.app;
	const wantToday = options?.listScope === "today";
	for (const existing of workspace.getLeavesOfType(GLOBAL_DASHBOARD_VIEW_TYPE)) {
		if (existing.view instanceof GlobalDashboardView) {
			if (wantToday) {
				existing.view.setListScope("today");
			} else if (options?.listScope === "all") {
				existing.view.setListScope("all");
			}
		}
		workspace.revealLeaf(existing);
		return;
	}
	const leaf = workspace.getLeaf("tab");
	await leaf.setViewState({
		type: GLOBAL_DASHBOARD_VIEW_TYPE,
		active: true,
		state: wantToday ? { listScope: "today" } : {},
	});
	workspace.revealLeaf(leaf);
	if (wantToday && leaf.view instanceof GlobalDashboardView) {
		leaf.view.setListScope("today");
	}
}

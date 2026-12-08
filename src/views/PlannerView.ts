/**
 * @file PlannerView.ts
 * @purpose Planner — Daily / Weekly / Monthly day columns with drag-to-plan via moveTaskToDay.
 * @dependencies taskToday, taskPlanner, plannerDnD, loadAllTasks
 * @usedBy main.ts, ViewRouter, DashboardView
 *
 * Personal day assignment (SP Planner). Does not overload Gantt. No recurrence
 * projections in v1. Writes `scheduled` only through existing helpers.
 * Density: Daily = one centered day; Weekly/Monthly = readable min-width columns
 * with horizontal scroll (calendar-standard). Unplanned stays sticky/first.
 */

import { ItemView, Notice, TFile, WorkspaceLeaf, setIcon } from "obsidian";
import type ProjectsEnginePlugin from "../main";
import type { DateDisplayFormat, IsoDate, Task } from "../models/types";
import { formatDisplayDate } from "../services/dateFormat";
import { loadAllTasks } from "../services/taskIo";
import {
	dayCapacityPercent,
	filterPlannerDayTasks,
	filterUnplannedTasks,
	formatCapacityLabel,
	normalisePlannerDensityMode,
	plannerDayRange,
	plannerPlanForDayRange,
	plannerVisibleDayCount,
	sumEstimateHours,
	type PlannerDensityMode,
} from "../services/taskPlanner";
import { isTaskPlanOverdue, logicalDayIso, moveTaskToDay } from "../services/taskToday";
import { EmptyState } from "../ui/EmptyState";
import { mountHideCompletedChip } from "../ui/taskFilterChips";
import { findProjectRow, loadActiveProjectRows, type ProjectRow } from "./projectRows";
import {
	PLANNER_UNPLANNED_DAY,
	wirePlannerCardDnD,
	wirePlannerColumnDrop,
} from "./plannerDnD";
import { mountTaskNotesToggle } from "./taskNotesControls";
import { formatTaskContextLabel } from "../services/projectHeaderTitle";
import { mountTaskTitleControls } from "./taskTitleControls";

/** Registered ItemView type id. */
export const PLANNER_VIEW_TYPE = "projects-engine-planner";

const DENSITY_OPTIONS: ReadonlyArray<{ id: PlannerDensityMode; label: string }> = [
	{ id: "daily", label: "Daily" },
	{ id: "weekly", label: "Weekly" },
	{ id: "monthly", label: "Monthly" },
];

/**
 * Cross-project Planner leaf: Unplanned rail + day columns (density modes).
 */
export class PlannerView extends ItemView {
	private tasks: Task[] = [];
	private projects: ProjectRow[] = [];
	private hideCompleted = true;
	private reloadTimer: number | null = null;
	private chromeEl!: HTMLElement;
	private bodyEl!: HTMLElement;

	constructor(
		leaf: WorkspaceLeaf,
		private readonly plugin: ProjectsEnginePlugin,
	) {
		super(leaf);
		this.navigation = false;
	}

	override getViewType(): string {
		return PLANNER_VIEW_TYPE;
	}

	override getDisplayText(): string {
		return "Planner";
	}

	override getIcon(): string {
		return "calendar-range";
	}

	override async onOpen(): Promise<void> {
		this.containerEl.addClass("pe-view");
		const root = this.contentEl;
		root.empty();
		root.addClass("pe-root");
		root.addClass("pe-planner");
		this.chromeEl = root.createDiv({ cls: "pe-chrome-mount" });
		this.bodyEl = root.createDiv({ cls: "pe-content pe-planner-body" });
		this.registerVaultListeners();
		await this.reload();
	}

	override async onClose(): Promise<void> {
		if (this.reloadTimer !== null) {
			window.clearTimeout(this.reloadTimer);
			this.reloadTimer = null;
		}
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
		this.renderChrome();
		this.renderBoard();
	}

	private logicalToday(): IsoDate {
		return logicalDayIso(new Date(), this.plugin.settings.logicalDayStartHour);
	}

	private densityMode(): PlannerDensityMode {
		return normalisePlannerDensityMode(this.plugin.settings.plannerDensityMode);
	}

	private dayCount(): number {
		return plannerVisibleDayCount(this.densityMode(), this.plugin.settings.plannerDayCount);
	}

	private async setDensityMode(mode: PlannerDensityMode): Promise<void> {
		const next = normalisePlannerDensityMode(mode);
		if (next === this.densityMode()) {
			return;
		}
		this.plugin.settings.plannerDensityMode = next;
		await this.plugin.saveSettings();
		this.renderChrome();
		this.renderBoard();
		this.plugin.refreshOpenViews();
	}

	private renderChrome(): void {
		this.chromeEl.empty();
		const chrome = this.chromeEl.createDiv({ cls: "pe-chrome pe-planner-chrome" });
		const top = chrome.createDiv({ cls: "pe-chrome-top" });
		const identity = top.createDiv({ cls: "pe-chrome-identity" });
		const glyph = identity.createDiv({ cls: "pe-chrome-glyph pe-touch-target" });
		try {
			setIcon(glyph, "calendar-range");
		} catch {
			glyph.setText("▦");
		}
		identity.createEl("h1", { text: "Planner", cls: "pe-chrome-title" });
		const mode = this.densityMode();
		const days = this.dayCount();
		const modeLabel = DENSITY_OPTIONS.find((opt) => opt.id === mode)?.label ?? "Weekly";
		identity.createSpan({
			text: `${modeLabel} · ${days} day${days === 1 ? "" : "s"} · plan via scheduled`,
			cls: "pe-chrome-badge",
		});

		const actions = top.createDiv({ cls: "pe-chrome-actions" });
		const todayBtn = actions.createEl("button", {
			text: "Today",
			cls: "pe-secondary pe-touch-target",
			attr: { type: "button" },
		});
		todayBtn.addEventListener("click", () => {
			void this.plugin.router.openToday();
		});
		const globalBtn = actions.createEl("button", {
			text: "Global Dashboard",
			cls: "pe-secondary pe-touch-target",
			attr: { type: "button" },
		});
		globalBtn.addEventListener("click", () => {
			void this.plugin.router.openGlobalDashboard();
		});
		const projectsBtn = actions.createEl("button", {
			text: "Projects",
			cls: "pe-secondary pe-touch-target",
			attr: { type: "button" },
		});
		projectsBtn.addEventListener("click", () => {
			void this.plugin.router.openDashboard();
		});

		const densityRow = chrome.createDiv({ cls: "pe-chrome-search-row pe-planner-density-row" });
		const densityGroup = densityRow.createDiv({
			cls: "pe-segmented pe-planner-density",
			attr: { role: "radiogroup", "aria-label": "Planner density" },
		});
		for (const opt of DENSITY_OPTIONS) {
			const active = opt.id === mode;
			const button = densityGroup.createEl("button", {
				text: opt.label,
				cls: `pe-segment pe-touch-target${active ? " is-active" : ""}`,
				attr: {
					type: "button",
					"aria-pressed": String(active),
				},
			});
			button.addEventListener("click", () => {
				void this.setDensityMode(opt.id);
			});
		}

		const chips = chrome.createDiv({ cls: "pe-chrome-search-row" });
		chips.createDiv({ cls: "pe-chrome-filter-chips" });
		const chipRow = chips.querySelector(".pe-chrome-filter-chips") as HTMLElement;
		mountHideCompletedChip(chipRow, {
			active: this.hideCompleted,
			onToggle: () => {
				this.hideCompleted = !this.hideCompleted;
				this.renderChrome();
				this.renderBoard();
			},
		});
	}

	private renderBoard(): void {
		this.bodyEl.empty();

		if (this.projects.length === 0) {
			new EmptyState(this.bodyEl)
				.setIcon("▦")
				.setTitle("No projects yet")
				.setBody("Create a project first, then plan tasks here.")
				.setAction("Projects", () => {
					void this.plugin.router.openDashboard();
				});
			return;
		}

		const today = this.logicalToday();
		const mode = this.densityMode();
		const visibleCount = this.dayCount();
		const days = plannerDayRange(today, visibleCount);
		const planForDays = plannerPlanForDayRange(today, visibleCount);
		const statuses = this.plugin.settings.taskStatuses;
		const showCapacity = this.plugin.settings.plannerShowCapacity !== false;
		const workHours = this.plugin.settings.hoursPerManday;
		const unplanned = filterUnplannedTasks(this.tasks, statuses);
		const enableHtml5 = typeof window !== "undefined" && window.innerWidth >= 720;
		const dateFormat = this.plugin.settings.dateFormat;
		const byId = new Map(this.tasks.map((task) => [task.id, task] as const));

		const onDrop = (taskId: string, toDay: string): void => {
			const task = byId.get(taskId);
			if (!task) {
				new Notice("Task not found");
				return;
			}
			void this.assignTaskDay(task, toDay as IsoDate);
		};

		const board = this.bodyEl.createDiv({
			cls: `pe-planner-board pe-planner-board--${mode}`,
		});

		this.renderColumn(board, {
			dayKey: PLANNER_UNPLANNED_DAY,
			title: "Unplanned",
			subtitle: "No plan day",
			tasks: unplanned,
			today,
			showCapacity: false,
			workHours,
			enableHtml5,
			days: planForDays,
			dateFormat,
			onDrop,
			acceptDrops: false,
		});

		for (const day of days) {
			const columnTasks = filterPlannerDayTasks(
				this.tasks,
				day,
				today,
				statuses,
				this.hideCompleted,
			);
			const isTodayCol = day === today;
			this.renderColumn(board, {
				dayKey: day,
				title: isTodayCol ? "Today" : weekdayLabel(day),
				subtitle: formatDisplayDate(day, dateFormat),
				tasks: columnTasks,
				today,
				showCapacity,
				workHours,
				enableHtml5,
				days: planForDays,
				dateFormat,
				onDrop,
				acceptDrops: true,
			});
		}
	}

	private renderColumn(
		board: HTMLElement,
		opts: {
			dayKey: string;
			title: string;
			subtitle: string;
			tasks: Task[];
			today: IsoDate;
			showCapacity: boolean;
			workHours: number;
			enableHtml5: boolean;
			days: IsoDate[];
			dateFormat: DateDisplayFormat;
			onDrop: (taskId: string, toDay: string) => void;
			acceptDrops: boolean;
		},
	): void {
		const column = board.createDiv({
			cls: `pe-planner-column${opts.dayKey === opts.today ? " pe-planner-column--today" : ""}${
				opts.dayKey === PLANNER_UNPLANNED_DAY ? " pe-planner-column--unplanned" : ""
			}`,
		});
		column.dataset.day = opts.dayKey;
		if (opts.acceptDrops) {
			wirePlannerColumnDrop(column, opts.dayKey, opts.onDrop);
		} else {
			column.dataset.day = PLANNER_UNPLANNED_DAY;
		}

		const head = column.createDiv({ cls: "pe-planner-column-head" });
		head.createEl("h4", { text: opts.title, cls: "pe-planner-title" });
		head.createSpan({ text: opts.subtitle, cls: "pe-planner-subtitle" });
		head.createSpan({ text: String(opts.tasks.length), cls: "pe-planner-count" });

		if (opts.showCapacity && opts.acceptDrops) {
			const estimate = sumEstimateHours(opts.tasks);
			const percent = dayCapacityPercent(estimate, opts.workHours);
			const cap = head.createDiv({ cls: "pe-planner-capacity" });
			cap.createSpan({
				text: formatCapacityLabel(estimate, opts.workHours),
				cls: `pe-planner-capacity-label${percent > 100 ? " is-over" : ""}`,
			});
			const bar = cap.createDiv({ cls: "pe-planner-capacity-bar" });
			const fill = bar.createDiv({
				cls: `pe-planner-capacity-fill${percent > 100 ? " is-over" : ""}`,
			});
			fill.style.width = `${Math.min(100, Math.max(0, percent))}%`;
		}

		const cards = column.createDiv({ cls: "pe-planner-cards" });
		for (const task of opts.tasks) {
			this.renderCard(cards, column, task, opts);
		}
		if (opts.tasks.length === 0) {
			cards.createEl("p", {
				text: opts.acceptDrops ? "Drop tasks here" : "No unplanned tasks",
				cls: "pe-help pe-planner-empty",
			});
		}
	}

	private renderCard(
		cards: HTMLElement,
		column: HTMLElement,
		task: Task,
		opts: {
			dayKey: string;
			today: IsoDate;
			enableHtml5: boolean;
			days: IsoDate[];
			dateFormat: DateDisplayFormat;
			onDrop: (taskId: string, toDay: string) => void;
		},
	): void {
		const project = findProjectRow(this.projects, task.projectId);
		if (!project) {
			return;
		}
		const overdue =
			opts.dayKey === opts.today &&
			isTaskPlanOverdue(task, opts.today, this.plugin.settings.taskStatuses);
		const card = cards.createDiv({
			cls: `pe-planner-card pe-touch-target${overdue ? " is-overdue" : ""}`,
		});

		const contextLabel = formatTaskContextLabel(project);
		const link = card.createEl("button", {
			cls: "pe-project-link pe-task-context-line",
			attr: {
				type: "button",
				title: `Open project ${project.name}`,
				"aria-label": `Open project ${contextLabel}`,
			},
		});
		link.textContent = contextLabel;
		link.addEventListener("click", (event) => {
			event.stopPropagation();
			void this.plugin.router.openOverview(project.file.path);
		});

		const titleWrap = card.createDiv({ cls: "pe-planner-card-head" });
		mountTaskTitleControls(titleWrap, {
			plugin: this.plugin,
			project,
			task,
			titleClass: "pe-planner-card-title",
			titleAsButton: false,
		});
		mountTaskNotesToggle(titleWrap, task);

		if (typeof task.estimateHours === "number" && task.estimateHours > 0) {
			card.createSpan({
				text: `${task.estimateHours}h`,
				cls: "pe-planner-estimate",
			});
		}

		const actions = card.createDiv({ cls: "pe-planner-card-actions" });
		const select = actions.createEl("select", {
			cls: "pe-planner-day-fallback pe-input pe-touch-target",
			attr: { "aria-label": "Plan for day" },
		});
		select.createEl("option", {
			text: "Plan for…",
			attr: { value: "", disabled: "true" },
		});
		for (const day of opts.days) {
			const label =
				day === opts.today
					? `Today (${formatDisplayDate(day, opts.dateFormat)})`
					: `${weekdayLabel(day)} (${formatDisplayDate(day, opts.dateFormat)})`;
			select.createEl("option", {
				text: label,
				attr: { value: day },
			});
		}
		if (opts.dayKey !== PLANNER_UNPLANNED_DAY && opts.days.includes(opts.dayKey as IsoDate)) {
			select.value = opts.dayKey;
		} else {
			select.selectedIndex = 0;
		}
		select.addEventListener("change", () => {
			const next = select.value;
			if (next && next !== opts.dayKey) {
				opts.onDrop(task.id, next);
			}
		});

		wirePlannerCardDnD(card, column, null, {
			taskId: task.id,
			fromDay: opts.dayKey,
			onDrop: opts.onDrop,
			enableHtml5: opts.enableHtml5,
		});
	}

	private async assignTaskDay(task: Task, day: IsoDate): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(task.filePath);
		if (!(file instanceof TFile)) {
			new Notice("Task file missing");
			return;
		}
		try {
			await moveTaskToDay(this.app.vault, file, day);
			new Notice(`Planned for ${formatDisplayDate(day, this.plugin.settings.dateFormat)}`);
			await this.reload();
			this.plugin.refreshOpenViews();
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			new Notice(`Could not plan task: ${message}`);
		}
	}
}

/**
 * Activate or reveal the Planner leaf.
 */
export async function activatePlannerView(plugin: ProjectsEnginePlugin): Promise<void> {
	const { workspace } = plugin.app;
	for (const existing of workspace.getLeavesOfType(PLANNER_VIEW_TYPE)) {
		workspace.revealLeaf(existing);
		return;
	}
	const leaf = workspace.getLeaf("tab");
	await leaf.setViewState({ type: PLANNER_VIEW_TYPE, active: true });
	workspace.revealLeaf(leaf);
}

/** Short weekday label for column heads (local calendar). */
function weekdayLabel(iso: IsoDate): string {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
	if (!match) {
		return iso;
	}
	const date = new Date(
		Number(match[1]),
		Number(match[2]) - 1,
		Number(match[3]),
	);
	return date.toLocaleDateString("en-GB", { weekday: "short" });
}

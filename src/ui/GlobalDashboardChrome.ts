/**
 * @file GlobalDashboardChrome.ts
 * @purpose Shared chrome for Global Dashboard — mirrors project Task section graphics.
 * @dependencies ViewSwitcher
 * @usedBy GlobalDashboardView
 *
 * Structure matches project Task chrome: identity row + view switchers + add task,
 * then Search / Today / All / Filter (same `.pe-chrome` padding as Workspace). Modes:
 * Table | Board | Eisenhower (no Gantt / home). Today scope is additive — All keeps
 * prior cross-project behaviour.
 */

import { setIcon } from "obsidian";
import { captureSearchCaret, restoreSearchCaret } from "./searchCaret";
import { mountHideCompletedChip } from "./taskFilterChips";
import { ViewSwitcher } from "./ViewSwitcher";

/** Task surfaces hosted on the Global Dashboard. */
export type GlobalDashboardMode = "table" | "kanban" | "eisenhower";

/** Cross-project list scope: All (legacy) vs logical Today. */
export type GlobalDashboardListScope = "all" | "today";

/**
 * Props for {@link renderGlobalDashboardChrome}.
 */
export interface GlobalDashboardChromeProps {
	container: HTMLElement;
	mode: GlobalDashboardMode;
	listScope: GlobalDashboardListScope;
	searchText: string;
	filterAll: boolean;
	onModeChange: (mode: GlobalDashboardMode) => void;
	onListScopeChange: (scope: GlobalDashboardListScope) => void;
	onSearchChange: (text: string) => void;
	onAddTask: () => void;
	onAllClick?: () => void;
	onFilterClick?: () => void;
	onBackToProjects?: () => void;
	/** Open Planner day-columns view (navigation only). */
	onOpenPlanner?: () => void;
	/** Show “Hide completed” on Table mode. */
	showHideCompleted?: boolean;
	hideCompleted?: boolean;
	onHideCompletedToggle?: () => void;
	/** Optional subtitle for Today (e.g. overdue count). */
	scopeBadgeText?: string;
}

const SWITCHER_OPTIONS: Array<{
	id: GlobalDashboardMode;
	icon: string;
	label: string;
}> = [
	{ id: "table", icon: "table", label: "Table" },
	{ id: "kanban", icon: "columns", label: "Board" },
	{ id: "eisenhower", icon: "layout-grid", label: "Eisenhower" },
];

/**
 * Render Global Dashboard header chrome into `container` (emptied first).
 */
export function renderGlobalDashboardChrome(props: GlobalDashboardChromeProps): void {
	const {
		container,
		mode,
		listScope,
		searchText,
		filterAll,
		onModeChange,
		onListScopeChange,
		onSearchChange,
		onAddTask,
		onAllClick,
		onFilterClick,
		onBackToProjects,
		onOpenPlanner,
		showHideCompleted = false,
		hideCompleted = false,
		onHideCompletedToggle,
		scopeBadgeText,
	} = props;

	const caret = captureSearchCaret(container);
	container.empty();
	container.addClass("pe-chrome");
	container.addClass("pe-global-chrome");

	const top = container.createDiv({ cls: "pe-chrome-top" });
	const identity = top.createDiv({ cls: "pe-chrome-identity" });
	const glyph = identity.createDiv({ cls: "pe-chrome-glyph pe-touch-target" });
	const isToday = listScope === "today";
	try {
		setIcon(glyph, isToday ? "sun" : "layout-list");
	} catch {
		glyph.setText(isToday ? "☀" : "◇");
	}
	identity.createEl("h1", {
		text: isToday ? "Today" : "Global Dashboard",
		cls: "pe-chrome-title",
	});
	identity.createSpan({
		text: scopeBadgeText ?? (isToday ? "Logical today" : "All projects"),
		cls: "pe-chrome-badge",
	});

	const actions = top.createDiv({ cls: "pe-chrome-actions" });
	new ViewSwitcher<GlobalDashboardMode>(actions, {
		options: SWITCHER_OPTIONS,
		active: mode,
		onChange: onModeChange,
	});

	const add = actions.createEl("button", {
		text: "+ add task",
		cls: "pe-primary pe-chrome-add pe-touch-target",
		attr: { type: "button" },
	});
	add.addEventListener("click", onAddTask);

	if (onOpenPlanner) {
		const planner = actions.createEl("button", {
			text: "Planner",
			cls: "pe-secondary pe-touch-target",
			attr: { type: "button" },
		});
		planner.addEventListener("click", onOpenPlanner);
	}

	if (onBackToProjects) {
		const back = actions.createEl("button", {
			text: "Projects",
			cls: "pe-secondary pe-touch-target",
			attr: { type: "button" },
		});
		back.addEventListener("click", onBackToProjects);
	}

	const searchRow = container.createDiv({ cls: "pe-chrome-search-row" });
	const search = searchRow.createEl("input", {
		cls: "pe-chrome-search pe-touch-target",
		attr: {
			type: "search",
			placeholder: "Search tasks…",
			"aria-label": "Search tasks",
		},
	});
	search.value = searchText;
	search.addEventListener("input", () => onSearchChange(search.value));
	restoreSearchCaret(search, caret);

	const chips = searchRow.createDiv({ cls: "pe-chrome-filter-chips" });
	const todayBtn = chips.createEl("button", {
		text: "Today",
		cls: `pe-filter-chip pe-touch-target${isToday ? " is-active" : ""}`,
		attr: { type: "button", "aria-pressed": String(isToday) },
	});
	todayBtn.addEventListener("click", () => onListScopeChange("today"));

	const allBtn = chips.createEl("button", {
		text: "All",
		cls: `pe-filter-chip pe-touch-target${
			!isToday && filterAll ? " is-active" : ""
		}`,
		attr: {
			type: "button",
			"aria-pressed": String(!isToday && filterAll),
		},
	});
	allBtn.addEventListener("click", () => {
		onListScopeChange("all");
		onAllClick?.();
	});
	const filterBtn = chips.createEl("button", {
		text: "Filter",
		cls: `pe-filter-chip pe-touch-target${
			!isToday && !filterAll ? " is-active" : ""
		}`,
		attr: {
			type: "button",
			"aria-pressed": String(!isToday && !filterAll),
		},
	});
	filterBtn.addEventListener("click", () => {
		if (isToday) {
			onListScopeChange("all");
		}
		onFilterClick?.();
	});

	if (showHideCompleted) {
		mountHideCompletedChip(chips, {
			active: hideCompleted,
			onToggle: () => onHideCompletedToggle?.(),
		});
	}
}

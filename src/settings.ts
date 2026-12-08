/**
 * Settings tab — structured like [dotpm/obsidian-pm](https://github.com/dotpm/obsidian-pm)
 * Options (MIT © 2026 Stepan Kropachev and dotpm contributors): General → Style/views →
 * Table / Gantt / Board → Scheduling → Date & time → Paths → Scaffold → Statuses →
 * Custom fields → Performance.
 *
 * PE adaptations: Projects root + Entities under it, project ID pattern, hours↔days,
 * governance-aware scaffold folder names. English UI. Lone buttons stay flat (no card).
 * Date & time formats apply to editors and views (default DD/MM/YYYY + 24h).
 */

import { type App, Notice, PluginSettingTab, Setting } from "obsidian";
import type ProjectsEnginePlugin from "./main";
import type {
	CustomFieldEntityKind,
	CustomFieldSchema,
	CustomFieldType,
	DateDisplayFormat,
	TimeDisplayFormat,
} from "./models/types";
import { DEFAULT_PROJECT_STATUSES, DEFAULT_TASK_STATUSES } from "./models/types";
import {
	ensureDoneTaskStatus,
	isLockedDoneTaskStatus,
	LOCKED_DONE_TASK_STATUS_ID,
	lockedDoneStatusNotice,
} from "./models/types";
import { normalizeVaultFolder } from "./services/folderPaths";
import {
	metadataSyncNotice,
	syncAndRebuildNoteMetadata,
} from "./services/metadataSync";
import {
	DEFAULT_PLANNER_DAY_COUNT,
	DEFAULT_PLANNER_DENSITY_MODE,
	MAX_PLANNER_DAY_COUNT,
	MIN_PLANNER_DAY_COUNT,
	normalisePlannerDayCount,
	normalisePlannerDensityMode,
	type PlannerDensityMode,
} from "./services/taskPlanner";
import { ensureTaskListTemplatesFolder } from "./services/taskListTemplates";
import { openTaskListTemplateModal } from "./views/TaskListTemplateModal";

const ENTITY_KINDS: { id: CustomFieldEntityKind; label: string }[] = [
	{ id: "customer", label: "Customer" },
	{ id: "project-type", label: "Project type" },
	{ id: "project-technology", label: "Project technology" },
	{ id: "stakeholder", label: "Stakeholder" },
];

const FIELD_TYPES: CustomFieldType[] = [
	"text",
	"number",
	"date",
	"select",
	"multi-select",
	"person",
	"checkbox",
	"url",
];

/**
 * Projects Engine settings pane.
 */
export class ProjectsEngineSettingTab extends PluginSettingTab {
	constructor(
		app: App,
		private readonly plugin: ProjectsEnginePlugin,
	) {
		super(app, plugin);
	}

	/**
	 * Native Obsidian section heading (`.setting-item-heading`).
	 * Prefer over raw h2/h3/h4 so titles share the same left edge as setting
	 * rows / card backgrounds (Obsidian plugin guidelines).
	 */
	private addSectionHeading(title: string, description?: string): Setting {
		const setting = new Setting(this.containerEl).setName(title).setHeading();
		if (description) {
			setting.setDesc(description);
		}
		return setting;
	}

	override display(): void {
		const { containerEl } = this;
		containerEl.empty();
		containerEl.addClass("projects-engine-settings");

		this.addSectionHeading(
			"Projects Engine",
			"Project portfolio, governance, and delivery. Defaults keep catalogues under the Projects root.",
		);

		this.renderGeneral();
		this.renderDefaultPm();
		this.renderDateTime();
		this.renderTable();
		this.renderGantt();
		this.renderBoard();
		this.renderEisenhower();
		this.renderScheduling();
		this.renderPaths();
		this.renderMetadataSync();
		this.renderTaskListTemplates();
		this.renderScaffold();
		this.renderIdentifiers();
		this.renderTimeModel();
		this.renderProjectStatuses();
		this.renderPerformance();
		this.renderCustomFields();
	}

	/**
	 * Default PM — Team Member auto-added on new project creation.
	 * Role is “PM” unless Non PM is checked at create (then Settings “Default role for Non PM”).
	 */
	private renderDefaultPm(): void {
		const { containerEl } = this;
		this.addSectionHeading("Default PM");

		this.plugin.indexer.rebuild();
		const members = this.listDefaultPmCandidates();
		const current = this.plugin.settings.defaultPm.trim();

		new Setting(containerEl)
			.setName("Default PM")
			.setDesc(
				"Team Member automatically added to new projects with role “PM” (or the Non PM default role when that flag is checked at create). Leave unset for no auto-add.",
			)
			.addDropdown((dropdown) => {
				dropdown.addOption("", "— None —");
				for (const name of members) {
					dropdown.addOption(name, name);
				}
				// Keep a saved value visible even if the note was moved/deleted.
				if (current && !members.includes(current)) {
					dropdown.addOption(current, `${current} (missing)`);
				}
				dropdown.setValue(current);
				dropdown.onChange(async (value) => {
					this.plugin.settings.defaultPm = value.trim();
					await this.plugin.saveSettings();
				});
				dropdown.selectEl.addClass("pe-touch-target");
			});

		new Setting(containerEl)
			.setName("Default role for Non PM")
			.setDesc(
				"Role applied to the Default PM Team Member when Non PM is checked during Create project only. Leave empty for no role.",
			)
			.addText((text) => {
				text
					.setPlaceholder("e.g. Contributor")
					.setValue(this.plugin.settings.defaultNonPmRole)
					.onChange(async (value) => {
						this.plugin.settings.defaultNonPmRole = value.trim();
						await this.plugin.saveSettings();
					});
				text.inputEl.addClass("pe-touch-target");
			});
	}

	/** Basenames under the Team Members folder (plus indexed stakeholders as fallback). */
	private listDefaultPmCandidates(): string[] {
		const folder = (this.plugin.settings.teamMembersFolder || "").replace(/\/+$/, "");
		const names = new Set<string>();
		if (folder) {
			const prefix = `${folder}/`;
			for (const file of this.app.vault.getMarkdownFiles()) {
				if (file.path.startsWith(prefix) || file.path === `${folder}.md`) {
					names.add(file.basename);
				}
			}
		}
		// Fallback: same catalogue the Create project team picker uses.
		if (names.size === 0) {
			for (const entity of this.plugin.indexer.list("stakeholder")) {
				names.add(entity.name);
			}
		}
		return [...names].sort((a, b) => a.localeCompare(b));
	}

	/** General — open surfaces, defaults, release notes (dotpm General). */
	private renderGeneral(): void {
		const { containerEl } = this;
		this.addSectionHeading("General");

		new Setting(containerEl)
			.setName("Open projects in")
			.setDesc(
				"Where a project opens from the Projects pane: Overview (home + task table) or Workspace (Table / Gantt / Board / Eisenhower).",
			)
			.addDropdown((dropdown) => {
				dropdown
					.addOption("overview", "Overview")
					.addOption("workspace", "Workspace")
					.setValue(this.plugin.settings.projectSurface)
					.onChange(async (value) => {
						this.plugin.settings.projectSurface =
							value === "workspace" ? "workspace" : "overview";
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
				dropdown.selectEl.addClass("pe-touch-target");
			});

		new Setting(containerEl)
			.setName("Default tasks view")
			.setDesc("Choose the view a project’s tasks open in.")
			.addDropdown((dropdown) => {
				dropdown
					.addOption("table", "Table")
					.addOption("gantt", "Gantt")
					.addOption("kanban", "Board")
					.addOption("eisenhower", "Eisenhower")
					.setValue(this.plugin.settings.defaultView)
					.onChange(async (value) => {
						if (
							value === "gantt" ||
							value === "kanban" ||
							value === "table" ||
							value === "eisenhower"
						) {
							this.plugin.settings.defaultView = value;
							await this.plugin.saveSettings();
						}
					});
				dropdown.selectEl.addClass("pe-touch-target");
			});

		new Setting(containerEl)
			.setName("Open tasks in")
			.setDesc(
				"Modal overlay (Cancel closes only the dialog and stays on the current page), or a dedicated tab. Default: Modal.",
			)
			.addDropdown((dropdown) => {
				dropdown
					.addOption("modal", "Modal")
					.addOption("tab", "Tab")
					.setValue(this.plugin.settings.taskEditorSurface)
					.onChange(async (value) => {
						this.plugin.settings.taskEditorSurface =
							value === "tab" ? "tab" : "modal";
						await this.plugin.saveSettings();
					});
				dropdown.selectEl.addClass("pe-touch-target");
			});

		new Setting(containerEl)
			.setName("Save tasks on close")
			.setDesc("Save changes when the task editor is closed.")
			.addToggle((toggle) => {
				toggle.setValue(this.plugin.settings.saveTaskOnClose).onChange(async (value) => {
					this.plugin.settings.saveTaskOnClose = value;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName("Show release notes after updates")
			.setDesc("Open a tab with the release notes after the plugin updates.")
			.addToggle((toggle) => {
				toggle.setValue(this.plugin.settings.showReleaseNotes).onChange(async (value) => {
					this.plugin.settings.showReleaseNotes = value;
					await this.plugin.saveSettings();
				});
			});

		new Setting(containerEl)
			.setName("Show PRINCE2 register widgets")
			.setDesc(
				"On PRINCE2 project Overview/Dashboard, show Risk, Issue & Change, and Quality widgets (counts, recent entries, quick-add). Turn off if you prefer the Documents tree only — register notes stay in Registers/ either way.",
			)
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.showPrince2RegisterWidgets !== false)
					.onChange(async (value) => {
						this.plugin.settings.showPrince2RegisterWidgets = value;
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
			});

		this.renderProjectHeaderFields(containerEl);
	}

	/**
	 * Project view header field toggles (Dashboard / Workspace / Edit leaf titles).
	 * Project Name is always required.
	 */
	private renderProjectHeaderFields(containerEl: HTMLElement): void {
		this.addSectionHeading(
			"Project view headers",
			"Choose which fields appear in project Dashboard, Workspace, and Edit titles. Segments join with “ - ”. Empty values are skipped. Project Name is always included.",
		);

		const fields = this.plugin.settings.projectHeaderFields;

		new Setting(containerEl)
			.setName("Customer")
			.setDesc("Show the customer label before the project id.")
			.addToggle((toggle) => {
				toggle.setValue(fields.customer !== false).onChange(async (value) => {
					this.plugin.settings.projectHeaderFields.customer = value;
					await this.plugin.saveSettings();
					this.plugin.refreshOpenViews();
				});
			});

		new Setting(containerEl)
			.setName("Project ID")
			.setDesc("Show the project id (example: PRJ-2026-001).")
			.addToggle((toggle) => {
				toggle.setValue(fields.id !== false).onChange(async (value) => {
					this.plugin.settings.projectHeaderFields.id = value;
					await this.plugin.saveSettings();
					this.plugin.refreshOpenViews();
				});
			});

		new Setting(containerEl)
			.setName("Project Name")
			.setDesc("Always included in project headers (cannot be turned off).")
			.addToggle((toggle) => {
				toggle.setValue(true).setDisabled(true);
			});

		new Setting(containerEl)
			.setName("Project Type")
			.setDesc("Optionally append the project type after the name.")
			.addToggle((toggle) => {
				toggle.setValue(fields.projectType === true).onChange(async (value) => {
					this.plugin.settings.projectHeaderFields.projectType = value;
					await this.plugin.saveSettings();
					this.plugin.refreshOpenViews();
				});
			});

		new Setting(containerEl)
			.setName("Technology")
			.setDesc("Optionally append technology labels (comma-separated when several).")
			.addToggle((toggle) => {
				toggle.setValue(fields.technology === true).onChange(async (value) => {
					this.plugin.settings.projectHeaderFields.technology = value;
					await this.plugin.saveSettings();
					this.plugin.refreshOpenViews();
				});
			});
	}

	/** Date & time — PE default DD/MM/YYYY + 24h. */
	private renderDateTime(): void {
		const { containerEl } = this;
		this.addSectionHeading("Date & time");

		new Setting(containerEl)
			.setName("Date format")
			.setDesc(
				"How calendar dates appear and are entered (task editor, tables, board, Gantt). Default DD/MM/YYYY. Stored as ISO in YAML.",
			)
			.addDropdown((dropdown) => {
				dropdown
					.addOption("DD/MM/YYYY", "DD/MM/YYYY")
					.addOption("MM/DD/YYYY", "MM/DD/YYYY")
					.addOption("YYYY-MM-DD", "YYYY-MM-DD")
					.setValue(this.plugin.settings.dateFormat)
					.onChange(async (value) => {
						this.plugin.settings.dateFormat = value as DateDisplayFormat;
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
				dropdown.selectEl.addClass("pe-touch-target");
			});

		new Setting(containerEl)
			.setName("Time format")
			.setDesc("Clock style for due/scheduled times and displays (default 24-hour).")
			.addDropdown((dropdown) => {
				dropdown
					.addOption("24h", "24-hour")
					.addOption("12h", "12-hour")
					.setValue(this.plugin.settings.timeFormat)
					.onChange(async (value) => {
						this.plugin.settings.timeFormat = value as TimeDisplayFormat;
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
				dropdown.selectEl.addClass("pe-touch-target");
			});

		new Setting(containerEl)
			.setName("Logical day start hour")
			.setDesc(
				"Hour (0–23) when Today rolls to the next calendar day. Default 0 (midnight). Example: 4 keeps 03:30 on the previous day. Does not rewrite existing notes.",
			)
			.addText((text) => {
				text.inputEl.type = "number";
				text.inputEl.min = "0";
				text.inputEl.max = "23";
				text.inputEl.step = "1";
				text.inputEl.addClass("pe-touch-target");
				text
					.setPlaceholder("0")
					.setValue(String(this.plugin.settings.logicalDayStartHour ?? 0))
					.onChange(async (value) => {
						const parsed = Number.parseInt(value, 10);
						if (!Number.isFinite(parsed)) {
							return;
						}
						this.plugin.settings.logicalDayStartHour = Math.min(
							23,
							Math.max(0, Math.floor(parsed)),
						);
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
			});

		new Setting(containerEl)
			.setName("Planner density")
			.setDesc(
				"Daily = one day column; Weekly = 7 days; Monthly = horizon below. Columns keep a readable min-width with horizontal scroll (Weekly/Monthly). Default Weekly.",
			)
			.addDropdown((dropdown) => {
				dropdown
					.addOption("daily", "Daily")
					.addOption("weekly", "Weekly")
					.addOption("monthly", "Monthly")
					.setValue(
						normalisePlannerDensityMode(
							this.plugin.settings.plannerDensityMode ?? DEFAULT_PLANNER_DENSITY_MODE,
						),
					)
					.onChange(async (value) => {
						this.plugin.settings.plannerDensityMode = normalisePlannerDensityMode(
							value as PlannerDensityMode,
						);
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
			});

		new Setting(containerEl)
			.setName("Monthly Planner horizon")
			.setDesc(
				`Days from Today when density is Monthly. Default ${DEFAULT_PLANNER_DAY_COUNT}; range ${MIN_PLANNER_DAY_COUNT}–${MAX_PLANNER_DAY_COUNT}. Does not rewrite notes.`,
			)
			.addText((text) => {
				text.inputEl.type = "number";
				text.inputEl.min = String(MIN_PLANNER_DAY_COUNT);
				text.inputEl.max = String(MAX_PLANNER_DAY_COUNT);
				text.inputEl.step = "1";
				text.inputEl.addClass("pe-touch-target");
				text
					.setPlaceholder(String(DEFAULT_PLANNER_DAY_COUNT))
					.setValue(String(this.plugin.settings.plannerDayCount ?? DEFAULT_PLANNER_DAY_COUNT))
					.onChange(async (value) => {
						const parsed = Number.parseInt(value, 10);
						if (!Number.isFinite(parsed)) {
							return;
						}
						this.plugin.settings.plannerDayCount = normalisePlannerDayCount(parsed);
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
			});

		new Setting(containerEl)
			.setName("Planner capacity %")
			.setDesc(
				"Show capacity on Planner day columns as sum of task estimate hours vs Hours per day (Time model). Default on.",
			)
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.plannerShowCapacity !== false)
					.onChange(async (value) => {
						this.plugin.settings.plannerShowCapacity = value;
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
			});
	}

	/** Table — subtree lines + borders (dotpm Table). */
	private renderTable(): void {
		const { containerEl } = this;
		this.addSectionHeading("Table");

		new Setting(containerEl)
			.setName("Show subtree connections")
			.setDesc("Draw lines tying a subtask row back to its parent.")
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.showSubtreeConnections)
					.onChange(async (value) => {
						this.plugin.settings.showSubtreeConnections = value;
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
			});

		new Setting(containerEl)
			.setName("Line borders")
			.setDesc("Draw rules between rows, between columns, or both.")
			.addDropdown((dropdown) => {
				dropdown
					.addOption("none", "None")
					.addOption("horizontal", "Horizontal")
					.addOption("vertical", "Vertical")
					.addOption("both", "Both")
					.setValue(this.plugin.settings.lineBorders)
					.onChange(async (value) => {
						if (
							value === "none" ||
							value === "horizontal" ||
							value === "vertical" ||
							value === "both"
						) {
							this.plugin.settings.lineBorders = value;
							await this.plugin.saveSettings();
							this.plugin.refreshOpenViews();
						}
					});
				dropdown.selectEl.addClass("pe-touch-target");
			});
	}

	/** Gantt — granularity + week labels (dotpm Gantt). */
	private renderGantt(): void {
		const { containerEl } = this;
		this.addSectionHeading("Gantt");

		new Setting(containerEl)
			.setName("Default granularity")
			.setDesc("Choose the time unit for each column in the timeline.")
			.addDropdown((dropdown) => {
				dropdown
					.addOption("day", "Day")
					.addOption("week", "Week")
					.addOption("month", "Month")
					.addOption("quarter", "Quarter")
					.addOption("year", "Year")
					.setValue(this.plugin.settings.ganttGranularity)
					.onChange(async (value) => {
						if (
							value === "day" ||
							value === "week" ||
							value === "month" ||
							value === "quarter" ||
							value === "year"
						) {
							this.plugin.settings.ganttGranularity = value;
							await this.plugin.saveSettings();
						}
					});
				dropdown.selectEl.addClass("pe-touch-target");
			});

		new Setting(containerEl)
			.setName("Week label")
			.setDesc("Choose the text shown in weekly header cells.")
			.addDropdown((dropdown) => {
				dropdown
					.addOption("weekNumber", "Week number (W15)")
					.addOption("dateRange", "Date range")
					.addOption("both", "Both")
					.setValue(this.plugin.settings.ganttWeekLabel)
					.onChange(async (value) => {
						if (value === "weekNumber" || value === "dateRange" || value === "both") {
							this.plugin.settings.ganttWeekLabel = value;
							await this.plugin.saveSettings();
							this.plugin.refreshOpenViews();
						}
					});
				dropdown.selectEl.addClass("pe-touch-target");
			});
	}

	/** Board — subtasks + description preview + configurable columns. */
	private renderBoard(): void {
		const { containerEl } = this;
		this.addSectionHeading("Board");

		new Setting(containerEl)
			.setName("Show subtasks")
			.setDesc("Show subtasks as individual cards (otherwise only root tasks).")
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.kanbanShowSubtasks)
					.onChange(async (value) => {
						this.plugin.settings.kanbanShowSubtasks = value;
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
			});

		new Setting(containerEl)
			.setName("Show description preview")
			.setDesc("Show the first few lines of each task description on cards.")
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.kanbanShowDescriptionPreview)
					.onChange(async (value) => {
						this.plugin.settings.kanbanShowDescriptionPreview = value;
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
			});

		this.renderTaskStatuses();
	}

	/**
	 * Task board columns — add / rename / reorder / colour / archive
	 * (mirrors {@link renderProjectStatuses}).
	 * The Done column is locked: label may be renamed; id / archive / remove cannot.
	 */
	private renderTaskStatuses(): void {
		const { containerEl } = this;
		this.addSectionHeading(
			"Task board columns",
			"Statuses used by the Board, filters, and task editor. Drag to reorder. Archive hides a column from the Board without remapping existing notes. Defaults: Backlog → In Progress → Review → Done (Blocked / Cancelled archived). Done is required — you may rename its label (for example Completato) but cannot archive or remove it.",
		);

		const list = containerEl.createDiv({ cls: "pe-status-list pe-task-status-list" });
		this.renderTaskStatusRows(list);

		const actions = containerEl.createDiv({ cls: "pe-settings-actions pe-settings-actions--flat" });
		const add = actions.createEl("button", {
			text: "+ add column",
			cls: "pe-secondary pe-touch-target",
			attr: { type: "button" },
		});
		add.addEventListener("click", () => {
			void (async () => {
				const id = `status-${Date.now().toString(36)}`;
				this.plugin.settings.taskStatuses.push({
					id,
					label: "New column",
					color: "#94a3b8",
					archived: false,
				});
				this.plugin.settings.taskStatuses = ensureDoneTaskStatus(
					this.plugin.settings.taskStatuses,
				);
				await this.plugin.saveSettings();
				this.display();
			})();
		});
		const reset = actions.createEl("button", {
			text: "Reset defaults",
			cls: "pe-secondary pe-touch-target",
			attr: { type: "button" },
		});
		reset.addEventListener("click", () => {
			void (async () => {
				this.plugin.settings.taskStatuses = ensureDoneTaskStatus(
					DEFAULT_TASK_STATUSES.map((item) => ({ ...item })),
				);
				await this.plugin.saveSettings();
				this.display();
			})();
		});
	}

	private renderTaskStatusRows(list: HTMLElement): void {
		list.empty();
		const items = this.plugin.settings.taskStatuses;
		items.forEach((status, index) => {
			const lockedDone = isLockedDoneTaskStatus(status);
			const row = list.createDiv({
				cls: `pe-status-row pe-touch-target${lockedDone ? " pe-status-row--locked-done" : ""}`,
			});
			row.draggable = true;
			row.createSpan({ text: "⠿", cls: "pe-status-drag" });

			row.addEventListener("dragstart", (event) => {
				event.dataTransfer?.setData("text/plain", String(index));
				row.addClass("is-dragging");
			});
			row.addEventListener("dragend", () => row.removeClass("is-dragging"));
			row.addEventListener("dragover", (event) => event.preventDefault());
			row.addEventListener("drop", (event) => {
				event.preventDefault();
				const from = Number.parseInt(event.dataTransfer?.getData("text/plain") ?? "", 10);
				if (!Number.isFinite(from) || from === index) {
					return;
				}
				const [moved] = items.splice(from, 1);
				if (!moved) {
					return;
				}
				items.splice(index, 0, moved);
				void this.plugin.saveSettings().then(() => {
					this.display();
					this.plugin.refreshOpenViews();
				});
			});

			const label = row.createEl("input", {
				cls: "pe-input pe-status-label",
				attr: { type: "text", "aria-label": "Column label" },
			});
			label.value = status.label;
			label.addEventListener("change", () => {
				status.label = label.value.trim() || status.id;
				void this.plugin.saveSettings().then(() => this.plugin.refreshOpenViews());
			});

			const idInput = row.createEl("input", {
				cls: "pe-input pe-status-id",
				attr: {
					type: "text",
					"aria-label": lockedDone ? "Column id (locked Done)" : "Column id",
					spellcheck: "false",
					...(lockedDone ? { readonly: "true", title: lockedDoneStatusNotice() } : {}),
				},
			});
			idInput.value = status.id;
			if (lockedDone) {
				idInput.disabled = true;
			} else {
				idInput.addEventListener("change", () => {
					const next = idInput.value.trim().toLowerCase().replace(/\s+/g, "-");
					if (!next) {
						idInput.value = status.id;
						return;
					}
					if (next === LOCKED_DONE_TASK_STATUS_ID) {
						new Notice(
							"Id “done” is reserved for the required Done status. Rename the Done label instead.",
						);
						idInput.value = status.id;
						return;
					}
					if (items.some((item, i) => i !== index && item.id === next)) {
						new Notice("Column id must be unique");
						idInput.value = status.id;
						return;
					}
					status.id = next;
					void this.plugin.saveSettings().then(() => this.plugin.refreshOpenViews());
				});
			}

			const color = row.createEl("input", {
				attr: { type: "color", "aria-label": "Column colour" },
			});
			color.value = status.color ?? "#94a3b8";
			color.addEventListener("change", () => {
				status.color = color.value;
				void this.plugin.saveSettings().then(() => this.plugin.refreshOpenViews());
			});

			const archive = row.createEl("label", { cls: "pe-check-label pe-status-archive" });
			const checkbox = archive.createEl("input", { attr: { type: "checkbox" } });
			checkbox.checked = status.archived === true;
			archive.createSpan({ text: lockedDone ? "Required" : "Archive" });
			if (lockedDone) {
				checkbox.checked = false;
				checkbox.disabled = true;
				status.archived = false;
				archive.title = lockedDoneStatusNotice();
			} else {
				checkbox.addEventListener("change", () => {
					status.archived = checkbox.checked;
					void this.plugin.saveSettings().then(() => this.plugin.refreshOpenViews());
				});
			}

			const remove = row.createEl("button", {
				text: "Remove",
				cls: "pe-secondary pe-touch-target",
				attr: { type: "button" },
			});
			if (lockedDone) {
				remove.disabled = true;
				remove.title = lockedDoneStatusNotice();
			}
			remove.addEventListener("click", () => {
				if (isLockedDoneTaskStatus(status)) {
					new Notice(lockedDoneStatusNotice());
					return;
				}
				if (items.length <= 1) {
					new Notice("Keep at least one task column");
					return;
				}
				items.splice(index, 1);
				this.plugin.settings.taskStatuses = ensureDoneTaskStatus(items);
				void this.plugin.saveSettings().then(() => {
					this.display();
					this.plugin.refreshOpenViews();
				});
			});
		});
	}

	/**
	 * Eisenhower matrix — quadrant labels + Priority→Urgent mapping help.
	 */
	private renderEisenhower(): void {
		const { containerEl } = this;
		this.addSectionHeading(
			"Eisenhower",
			"Matrix placement: Important is a task checkbox; Urgent is derived from Priority (High or Urgent → Urgent; None / Low / Medium → Not urgent). Customise the four quadrant titles and legends below.",
		);

		const labels = this.plugin.settings.eisenhowerLabels;
		const rows: { id: keyof typeof labels; legend: string }[] = [
			{ id: "iu", legend: "Important + Urgent" },
			{ id: "inu", legend: "Important + Not urgent" },
			{ id: "niu", legend: "Not important + Urgent" },
			{ id: "ninu", legend: "Not important + Not urgent" },
		];

		for (const row of rows) {
			const current = labels[row.id];
			new Setting(containerEl)
				.setName(row.legend)
				.setDesc("Title (heading) and subtitle (legend under the heading).")
				.addText((text) => {
					text.inputEl.addClass("pe-touch-target");
					text.setPlaceholder("Title").setValue(current.title).onChange(async (value) => {
						const trimmed = value.trim() || current.title;
						this.plugin.settings.eisenhowerLabels = {
							...this.plugin.settings.eisenhowerLabels,
							[row.id]: {
								...this.plugin.settings.eisenhowerLabels[row.id],
								title: trimmed,
							},
						};
						await this.plugin.saveSettings();
						this.plugin.refreshOpenViews();
					});
				})
				.addText((text) => {
					text.inputEl.addClass("pe-touch-target");
					text
						.setPlaceholder("Subtitle")
						.setValue(current.subtitle)
						.onChange(async (value) => {
							const trimmed = value.trim() || current.subtitle;
							this.plugin.settings.eisenhowerLabels = {
								...this.plugin.settings.eisenhowerLabels,
								[row.id]: {
									...this.plugin.settings.eisenhowerLabels[row.id],
									subtitle: trimmed,
								},
							};
							await this.plugin.saveSettings();
							this.plugin.refreshOpenViews();
						});
				});
		}
	}

	/**
	 * Scheduling — gates the Task Editor **Auto-schedule project** button and
	 * its ASAP pull-forward option. There is no continuous on-save DAG cascade.
	 */
	private renderScheduling(): void {
		const { containerEl } = this;
		this.addSectionHeading("Scheduling");

		new Setting(containerEl)
			.setName("Enable Auto-schedule button")
			.setDesc(
				"Show Auto-schedule project on the task editor. Runs a manual DAG reschedule for that project (duration preserved). Dates are not cascaded automatically on every edit.",
			)
			.addToggle((toggle) => {
				toggle.setValue(this.plugin.settings.autoSchedule).onChange(async (value) => {
					this.plugin.settings.autoSchedule = value;
					await this.plugin.saveSettings();
					this.display();
				});
			});

		new Setting(containerEl)
			.setName("Pull dependents forward")
			.setDesc(
				"When Auto-schedule runs, pull dependents as early as predecessors allow. When off, Auto-schedule only pushes dates forward on conflict.",
			)
			.addToggle((toggle) => {
				toggle
					.setValue(this.plugin.settings.pullForwardOnEarlyFinish)
					.setDisabled(!this.plugin.settings.autoSchedule)
					.onChange(async (value) => {
						this.plugin.settings.pullForwardOnEarlyFinish = value;
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName("Reminder: minutes before scheduled time")
			.setDesc(
				"Show an Obsidian Notice this many minutes before a task’s Scheduled date-time. Uses the locked Done status to skip completed tasks. Date-only schedules (no time) are skipped. Non-negative integer; default 15.",
			)
			.addText((text) => {
				text.inputEl.type = "number";
				text.inputEl.min = "0";
				text.inputEl.step = "1";
				text.inputEl.addClass("pe-touch-target");
				text
					.setPlaceholder("15")
					.setValue(String(this.plugin.settings.reminderMinutesBefore ?? 15))
					.onChange(async (value) => {
						const parsed = Number.parseInt(value, 10);
						if (!Number.isFinite(parsed) || parsed < 0) {
							return;
						}
						this.plugin.settings.reminderMinutesBefore = Math.min(
							Math.floor(parsed),
							10_080,
						);
						await this.plugin.saveSettings();
					});
			});
	}

	/**
	 * Paths — Projects folder + archive + entity catalogues (default under Projects/Entities).
	 */
	private renderPaths(): void {
		this.addSectionHeading(
			"Folders",
			"Projects folder holds active project trees ({ID} - {Name}). Archived projects move to the archive folder. Entity catalogues default under Projects/Entities/. Paths are normalised with Obsidian normalizePath().",
		);

		this.addFolderSetting("Projects folder", "projectsFolder", "Projects");
		this.addFolderSetting(
			"Archived projects folder",
			"archivedProjectsFolder",
			"Projects_Archived",
			"Destination for Archive project. Hidden from active portfolio lists.",
		);
		this.addFolderSetting("Customers", "customersFolder", "Projects/Entities/Customers");
		this.addFolderSetting("Project types", "projectTypesFolder", "Projects/Entities/Project Types");
		this.addFolderSetting("Technologies", "technologiesFolder", "Projects/Entities/Technologies");
		this.addFolderSetting("Stakeholders", "stakeholdersFolder", "Projects/Entities/Stakeholders");
		this.addFolderSetting(
			"Legacy Team Members folder",
			"teamMembersFolder",
			"Projects/Entities/Team Members",
			"Deprecated path kept for Indexer / metadata sync / Default PM scans. New people notes use Stakeholders; leave as-is unless migrating old Team Member notes.",
		);
		this.addFolderSetting(
			"Templates folder",
			"templatesFolder",
			"Templates",
			"Markdown templates for New project note. Placeholders: {{project}}, {{title}}, {{date}} (YYYY-MM-DD).",
		);
		this.addFolderSetting(
			"Legacy tasks folder",
			"tasksFolder",
			"Projects/Tasks",
			"Fallback scan path for older task notes outside a project folder.",
		);
	}

	/**
	 * Flat button: scan plugin folders and repair pe_type / tags metadata.
	 */
	private renderMetadataSync(): void {
		const { containerEl } = this;
		this.addSectionHeading("Note metadata");
		new Setting(containerEl)
			.setName("Sync & Rebuild Note Metadata")
			.setDesc(
				"Recursively scan configured plugin folders and every note under each project tree (including nested folders and files moved in manually). Fills missing pe_type, project links, and tags (projects-engine, pe/<id>) without removing existing properties. Rebuilds the in-memory index.",
			)
			.addButton((button) => {
				button.setButtonText("Sync & Rebuild Note Metadata").onClick(() => {
					void (async () => {
						button.setDisabled(true);
						try {
							const result = await syncAndRebuildNoteMetadata({
								app: this.app,
								vault: this.app.vault,
								settings: this.plugin.settings,
								onIndexRebuild: () => {
									this.plugin.indexer.rebuild();
									this.plugin.refreshOpenViews();
								},
							});
							new Notice(metadataSyncNotice(result));
						} catch (error) {
							const message =
								error instanceof Error ? error.message : String(error);
							new Notice(`Metadata sync failed: ${message}`);
						} finally {
							button.setDisabled(false);
						}
					})();
				});
			});
	}

	/**
	 * Task-list template catalogue (Entity-as-a-Note) + create shortcut.
	 * Flat button row (no card) per PE settings UX.
	 */
	private renderTaskListTemplates(): void {
		const { containerEl } = this;
		this.addSectionHeading(
			"Task list templates",
			"Step 1: create a template here (or via the Create task list template command). Step 2: on Create / Edit project, assign it with “Assign task list template”. Step 3: on create it applies automatically; on edit use Apply template… Notes use pe_type: task-list-template under the folder below.",
		);

		this.addFolderSetting(
			"Task list templates folder",
			"taskListTemplatesFolder",
			"Projects/Entities/Task List Templates",
		);

		new Setting(containerEl)
			.setName("New task list template")
			.setDesc("Opens the template editor. Starter hierarchy is included; customise freely.")
			.addButton((button) => {
				button.setButtonText("Create template").onClick(() => {
					void ensureTaskListTemplatesFolder(
						this.app.vault,
						this.plugin.settings,
					).then(() => openTaskListTemplateModal(this.plugin));
				});
			});
	}

	/** Per-project scaffold subfolder names. */
	private renderScaffold(): void {
		this.addSectionHeading(
			"Project scaffold",
			"Created inside each new project folder. PRINCE2 also scaffolds lean Initiation and Registers Markdown templates (Business Case, registers, Work Package starter, Project Brief, PID, Stage Boundaries guide).",
		);

		this.addTextSetting("Tasks folder name", "scaffoldTasksFolder", "Tasks");
		this.addTextSetting("Initiation folder name", "scaffoldInitiationFolder", "Initiation");
		this.addTextSetting("Documents folder name", "scaffoldDocumentsFolder", "Documents");
		this.addTextSetting(
			"Registers folder name",
			"scaffoldRegistersFolder",
			"Registers",
			"Used when governance is PRINCE2.",
		);
	}

	private renderIdentifiers(): void {
		const { containerEl } = this;
		this.addSectionHeading("Project identifiers");

		new Setting(containerEl)
			.setName("ID pattern")
			.setDesc("Tokens: YYYY, YY, MM, DD, and a run of # for the counter. Example: PRJ-YYYY-###")
			.addText((text) => {
				text.inputEl.addClass("pe-touch-target");
				text
					.setPlaceholder("PRJ-YYYY-###")
					.setValue(this.plugin.settings.projectIdPattern)
					.onChange(async (value) => {
						this.plugin.settings.projectIdPattern = value.trim() || "PRJ-YYYY-###";
						await this.plugin.saveSettings();
					});
			});

		new Setting(containerEl)
			.setName("Next counter")
			.setDesc("Integer interpolated into the # run. Incremented after each successful create.")
			.addText((text) => {
				text.inputEl.type = "number";
				text.inputEl.min = "1";
				text.inputEl.addClass("pe-touch-target");
				text.setValue(String(this.plugin.settings.projectIdCounter)).onChange(async (value) => {
					const parsed = Number.parseInt(value, 10);
					if (Number.isFinite(parsed) && parsed >= 1) {
						this.plugin.settings.projectIdCounter = parsed;
						await this.plugin.saveSettings();
					}
				});
			});
	}

	private renderTimeModel(): void {
		const { containerEl } = this;
		this.addSectionHeading("Time model");

		new Setting(containerEl)
			.setName("Hours per day")
			.setDesc(
				"Task estimates and time logs use hours; project budget uses days. Default 1 day = 8 hours.",
			)
			.addText((text) => {
				text.inputEl.type = "number";
				text.inputEl.min = "1";
				text.inputEl.step = "0.25";
				text.inputEl.addClass("pe-touch-target");
				text.setValue(String(this.plugin.settings.hoursPerManday)).onChange(async (value) => {
					const parsed = Number.parseFloat(value);
					if (Number.isFinite(parsed) && parsed > 0) {
						this.plugin.settings.hoursPerManday = parsed;
						await this.plugin.saveSettings();
					}
				});
			});
	}

	private renderPerformance(): void {
		const { containerEl } = this;
		this.addSectionHeading("Performance");

		new Setting(containerEl)
			.setName("Indexer debounce (ms)")
			.setDesc("Quiet period before rebuilding the in-memory entity index after vault events.")
			.addText((text) => {
				text.inputEl.type = "number";
				text.inputEl.min = "50";
				text.inputEl.max = "5000";
				text.inputEl.addClass("pe-touch-target");
				text.setValue(String(this.plugin.settings.indexerDebounceMs)).onChange(async (value) => {
					const parsed = Number.parseInt(value, 10);
					if (Number.isFinite(parsed) && parsed >= 50 && parsed <= 5000) {
						this.plugin.settings.indexerDebounceMs = parsed;
						await this.plugin.saveSettings();
					}
				});
			});
	}

	private addFolderSetting(
		name: string,
		key:
			| "projectsFolder"
			| "archivedProjectsFolder"
			| "customersFolder"
			| "teamMembersFolder"
			| "projectTypesFolder"
			| "technologiesFolder"
			| "stakeholdersFolder"
			| "taskListTemplatesFolder"
			| "templatesFolder"
			| "tasksFolder",
		placeholder: string,
		desc?: string,
	): void {
		const setting = new Setting(this.containerEl).setName(name);
		if (desc) {
			setting.setDesc(desc);
		}
		setting.addText((text) => {
			text.inputEl.addClass("pe-touch-target");
			text.setPlaceholder(placeholder);
			text.setValue(this.plugin.settings[key]).onChange(async (value) => {
				this.plugin.settings[key] = normalizeVaultFolder(value, placeholder);
				await this.plugin.saveSettings();
			});
		});
	}

	private addTextSetting(
		name: string,
		key:
			| "scaffoldTasksFolder"
			| "scaffoldInitiationFolder"
			| "scaffoldDocumentsFolder"
			| "scaffoldRegistersFolder",
		placeholder: string,
		desc?: string,
	): void {
		const setting = new Setting(this.containerEl).setName(name);
		if (desc) {
			setting.setDesc(desc);
		}
		setting.addText((text) => {
			text.inputEl.addClass("pe-touch-target");
			text.setPlaceholder(placeholder);
			text.setValue(this.plugin.settings[key]).onChange(async (value) => {
				this.plugin.settings[key] = value.trim() || placeholder;
				await this.plugin.saveSettings();
			});
		});
	}

	private renderProjectStatuses(): void {
		const { containerEl } = this;
		this.addSectionHeading(
			"Project statuses",
			"Lifecycle statuses on the portfolio and project overview. Drag to reorder. Archive hides an option from new picks without remapping existing notes.",
		);

		const list = containerEl.createDiv({ cls: "pe-status-list" });
		this.renderStatusRows(list);

		// Flat action row — no card/background behind lone buttons (§7).
		const actions = containerEl.createDiv({ cls: "pe-settings-actions pe-settings-actions--flat" });
		const add = actions.createEl("button", {
			text: "+ add status",
			cls: "pe-secondary pe-touch-target",
			attr: { type: "button" },
		});
		add.addEventListener("click", () => {
			void (async () => {
				const id = `status-${Date.now().toString(36)}`;
				this.plugin.settings.projectStatuses.push({
					id,
					label: "New status",
					color: "#94a3b8",
					archived: false,
				});
				await this.plugin.saveSettings();
				this.display();
			})();
		});
		const reset = actions.createEl("button", {
			text: "Reset defaults",
			cls: "pe-secondary pe-touch-target",
			attr: { type: "button" },
		});
		reset.addEventListener("click", () => {
			void (async () => {
				this.plugin.settings.projectStatuses = DEFAULT_PROJECT_STATUSES.map((item) => ({
					...item,
				}));
				await this.plugin.saveSettings();
				this.display();
			})();
		});
	}

	private renderStatusRows(list: HTMLElement): void {
		list.empty();
		const items = this.plugin.settings.projectStatuses;
		items.forEach((status, index) => {
			const row = list.createDiv({ cls: "pe-status-row pe-touch-target" });
			row.draggable = true;
			row.createSpan({ text: "⠿", cls: "pe-status-drag" });

			row.addEventListener("dragstart", (event) => {
				event.dataTransfer?.setData("text/plain", String(index));
				row.addClass("is-dragging");
			});
			row.addEventListener("dragend", () => row.removeClass("is-dragging"));
			row.addEventListener("dragover", (event) => event.preventDefault());
			row.addEventListener("drop", (event) => {
				event.preventDefault();
				const from = Number.parseInt(event.dataTransfer?.getData("text/plain") ?? "", 10);
				if (!Number.isFinite(from) || from === index) {
					return;
				}
				const [moved] = items.splice(from, 1);
				if (!moved) {
					return;
				}
				items.splice(index, 0, moved);
				void this.plugin.saveSettings().then(() => this.display());
			});

			const label = row.createEl("input", {
				cls: "pe-input pe-status-label",
				attr: { type: "text", "aria-label": "Status label" },
			});
			label.value = status.label;
			label.addEventListener("change", () => {
				status.label = label.value.trim() || status.id;
				void this.plugin.saveSettings();
			});

			const idInput = row.createEl("input", {
				cls: "pe-input pe-status-id",
				attr: { type: "text", "aria-label": "Status id", spellcheck: "false" },
			});
			idInput.value = status.id;
			idInput.addEventListener("change", () => {
				const next = idInput.value.trim().toLowerCase().replace(/\s+/g, "-");
				if (!next) {
					idInput.value = status.id;
					return;
				}
				if (items.some((item, i) => i !== index && item.id === next)) {
					new Notice("Status id must be unique");
					idInput.value = status.id;
					return;
				}
				status.id = next;
				void this.plugin.saveSettings();
			});

			const color = row.createEl("input", {
				attr: { type: "color", "aria-label": "Status colour" },
			});
			color.value = status.color ?? "#94a3b8";
			color.addEventListener("change", () => {
				status.color = color.value;
				void this.plugin.saveSettings();
			});

			const archive = row.createEl("label", { cls: "pe-check-label pe-status-archive" });
			const checkbox = archive.createEl("input", { attr: { type: "checkbox" } });
			checkbox.checked = status.archived === true;
			archive.createSpan({ text: "Archive" });
			checkbox.addEventListener("change", () => {
				status.archived = checkbox.checked;
				void this.plugin.saveSettings();
			});

			const remove = row.createEl("button", {
				text: "Remove",
				cls: "pe-secondary pe-touch-target",
				attr: { type: "button" },
			});
			remove.addEventListener("click", () => {
				if (items.length <= 1) {
					new Notice("Keep at least one project status");
					return;
				}
				items.splice(index, 1);
				void this.plugin.saveSettings().then(() => this.display());
			});
		});
	}

	private renderCustomFields(): void {
		this.addSectionHeading(
			"Custom field schemas",
			"Dynamic fields for Customer, Team Member, Project Type, Project Technology, and Stakeholder notes.",
		);

		for (const schema of this.plugin.settings.customFieldSchemas) {
			this.renderSchemaRow(schema);
		}

		this.addSectionHeading("Add field");
		this.renderAddSchemaForm();
	}

	private renderSchemaRow(schema: CustomFieldSchema): void {
		const row = new Setting(this.containerEl)
			.setName(schema.name)
			.setDesc(`${schema.entity} · ${schema.type}${schema.required ? " · required" : ""}`);

		row.addButton((button) => {
			button.setButtonText("Remove");
			button.buttonEl.addClass("pe-touch-target");
			button.onClick(async () => {
				this.plugin.settings.customFieldSchemas = this.plugin.settings.customFieldSchemas.filter(
					(item) => item.id !== schema.id,
				);
				await this.plugin.saveSettings();
				this.display();
			});
		});
	}

	private renderAddSchemaForm(): void {
		let name = "";
		let entity: CustomFieldEntityKind = "customer";
		let type: CustomFieldType = "text";
		let required = false;
		let optionsCsv = "";

		new Setting(this.containerEl).setName("Name").addText((text) => {
			text.inputEl.addClass("pe-touch-target");
			text.setPlaceholder("Industry").onChange((value) => {
				name = value;
			});
		});

		new Setting(this.containerEl).setName("Entity").addDropdown((dropdown) => {
			for (const kind of ENTITY_KINDS) {
				dropdown.addOption(kind.id, kind.label);
			}
			dropdown.setValue(entity);
			dropdown.selectEl.addClass("pe-touch-target");
			dropdown.onChange((value) => {
				entity = value as CustomFieldEntityKind;
			});
		});

		new Setting(this.containerEl).setName("Type").addDropdown((dropdown) => {
			for (const fieldType of FIELD_TYPES) {
				dropdown.addOption(fieldType, fieldType);
			}
			dropdown.setValue(type);
			dropdown.selectEl.addClass("pe-touch-target");
			dropdown.onChange((value) => {
				type = value as CustomFieldType;
			});
		});

		new Setting(this.containerEl).setName("Required").addToggle((toggle) => {
			toggle.setValue(required).onChange((value) => {
				required = value;
			});
		});

		new Setting(this.containerEl)
			.setName("Select options")
			.setDesc("Comma-separated labels, used when type is select or multi-select.")
			.addText((text) => {
				text.inputEl.addClass("pe-touch-target");
				text.setPlaceholder("Low, Medium, High").onChange((value) => {
					optionsCsv = value;
				});
			});

		// Flat CTA — no Setting card wrapper for a lone button.
		const actions = this.containerEl.createDiv({
			cls: "pe-settings-actions pe-settings-actions--flat",
		});
		const add = actions.createEl("button", {
			text: "Add custom field",
			cls: "pe-primary pe-touch-target",
			attr: { type: "button" },
		});
		add.addEventListener("click", () => {
			void (async () => {
				const trimmed = name.trim();
				if (!trimmed) {
					new Notice("Custom field name is required");
					return;
				}
				const options = optionsCsv
					.split(",")
					.map((item) => item.trim())
					.filter((item) => item.length > 0)
					.map((label, index) => ({
						id: `opt_${index + 1}_${label.toLowerCase().replace(/\s+/g, "-")}`,
						label,
					}));
				const schema: CustomFieldSchema = {
					id: `cf_${Date.now().toString(36)}`,
					name: trimmed,
					type,
					entity,
					required,
					options,
					defaultValue: type === "checkbox" ? false : type === "multi-select" ? [] : "",
				};
				this.plugin.settings.customFieldSchemas.push(schema);
				await this.plugin.saveSettings();
				new Notice(`Added custom field “${trimmed}”`);
				this.display();
			})();
		});
	}
}

/**
 * @file QuickAddBar.ts
 * @purpose Title-first Quick Add bar (Enter creates). Optional project select.
 * @usedBy GlobalDashboardView, ProjectWorkspaceView, ProjectOverviewView
 *
 * English UI. Touch-friendly. Shared renderer: always builds an inner
 * `.pe-quick-add` so mount wrappers (`.pe-quick-add-mount`) cannot override
 * flex with `display: block`. Input + Add stay on one nowrap row.
 */

/**
 * Props for {@link mountQuickAddBar}.
 */
export interface QuickAddBarProps {
	container: HTMLElement;
	/** Placeholder for the title input. */
	placeholder?: string;
	/** Optional project options (Global / Today). Omit on Workspace. */
	projects?: Array<{ id: string; label: string }>;
	/** Currently selected project id (when projects provided). */
	selectedProjectId?: string;
	onProjectChange?: (projectId: string) => void;
	/**
	 * Called with trimmed title on Enter / Add.
	 * Return a promise; bar clears title only on success.
	 */
	onSubmit: (title: string) => void | Promise<void>;
}

/**
 * Mount a Quick Add row into `container` (emptied first).
 *
 * DOM (shared across Global / Overview / Workspace):
 * ```
 * container
 *   .pe-quick-add
 *     [select.pe-quick-add-project]?
 *     .pe-quick-add-main
 *       input.pe-quick-add-input
 *       button.pe-quick-add-btn
 * ```
 */
export function mountQuickAddBar(props: QuickAddBarProps): void {
	const {
		container,
		placeholder = "Add task… (#tag optional)",
		projects,
		selectedProjectId,
		onProjectChange,
		onSubmit,
	} = props;

	container.empty();
	// Never put `.pe-quick-add` on a `.pe-quick-add-mount` host — mount uses
	// `display: block` when visible and would beat flex (Add stacked under input).
	const bar = container.createDiv({ cls: "pe-quick-add" });

	if (projects && projects.length > 0) {
		const select = bar.createEl("select", {
			cls: "pe-input pe-touch-target pe-quick-add-project",
			attr: { "aria-label": "Project for new task" },
		});
		select.createEl("option", {
			text: "Project…",
			attr: { value: "" },
		});
		for (const project of projects) {
			select.createEl("option", {
				text: project.label,
				attr: { value: project.id },
			});
		}
		if (selectedProjectId && projects.some((p) => p.id === selectedProjectId)) {
			select.value = selectedProjectId;
		}
		select.addEventListener("change", () => {
			onProjectChange?.(select.value);
		});
	}

	const main = bar.createDiv({ cls: "pe-quick-add-main" });
	const input = main.createEl("input", {
		cls: "pe-input pe-touch-target pe-quick-add-input",
		attr: {
			type: "text",
			placeholder,
			"aria-label": "Quick add task title",
			autocomplete: "off",
		},
	});

	const button = main.createEl("button", {
		text: "Add",
		cls: "pe-primary pe-touch-target pe-quick-add-btn",
		attr: { type: "button" },
	});

	let busy = false;
	const submit = async (): Promise<void> => {
		const title = input.value.trim();
		if (!title || busy) {
			return;
		}
		busy = true;
		button.disabled = true;
		try {
			await onSubmit(title);
			input.value = "";
			input.focus();
		} finally {
			busy = false;
			button.disabled = false;
		}
	};

	input.addEventListener("keydown", (event) => {
		if (event.key === "Enter") {
			event.preventDefault();
			void submit();
		}
	});
	button.addEventListener("click", () => {
		void submit();
	});
}

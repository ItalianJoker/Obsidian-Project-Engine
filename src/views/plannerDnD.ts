/**
 * @file plannerDnD.ts
 * @purpose Pointer- and HTML5 DnD for Planner day columns.
 * @dependencies none (DOM only)
 * @usedBy PlannerView
 *
 * Mirrors {@link kanbanDnD} but targets plan-day columns (`data-day`) instead
 * of Board status. Persistence is the caller's job (`moveTaskToDay`).
 */

const DRAG_MIME = "application/x-projects-engine-planner-task";

/** Sentinel for the Unplanned rail (no plan day). */
export const PLANNER_UNPLANNED_DAY = "";

/**
 * Payload carried while dragging a Planner card.
 */
export interface PlannerDragPayload {
	taskId: string;
	fromDay: string;
}

/**
 * Options for wiring a card + day column pair.
 */
export interface PlannerDnDOptions {
	taskId: string;
	/** ISO day or {@link PLANNER_UNPLANNED_DAY}. */
	fromDay: string;
	onDrop: (taskId: string, toDay: string) => void;
	enableHtml5: boolean;
}

/**
 * Make `card` draggable and `column` a drop target for plan-day moves.
 */
export function wirePlannerCardDnD(
	card: HTMLElement,
	column: HTMLElement,
	handle: HTMLElement | null,
	options: PlannerDnDOptions,
): void {
	const day = column.dataset.day;
	if (day == null) {
		return;
	}

	card.dataset.taskId = options.taskId;
	card.dataset.fromDay = options.fromDay;

	if (options.enableHtml5) {
		card.draggable = true;
		card.addEventListener("dragstart", (event) => {
			const payload: PlannerDragPayload = {
				taskId: options.taskId,
				fromDay: options.fromDay,
			};
			event.dataTransfer?.setData(DRAG_MIME, JSON.stringify(payload));
			event.dataTransfer?.setData("text/plain", options.taskId);
			if (event.dataTransfer) {
				event.dataTransfer.effectAllowed = "move";
			}
			card.addClass("is-dragging");
		});
		card.addEventListener("dragend", () => {
			card.removeClass("is-dragging");
			clearColumnHighlights(column.parentElement);
		});
	}

	const grip = handle ?? card;
	let active = false;
	let ghost: HTMLElement | null = null;
	let startX = 0;
	let startY = 0;
	let pointerId: number | null = null;

	const onPointerDown = (event: PointerEvent): void => {
		if (event.button !== 0) {
			return;
		}
		const target = event.target;
		if (
			target instanceof HTMLElement &&
			(target.closest("button") ||
				target.closest("select") ||
				target.closest(".pe-task-title-row"))
		) {
			return;
		}
		active = true;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		grip.setPointerCapture(event.pointerId);
		card.addClass("is-dragging");
	};

	const onPointerMove = (event: PointerEvent): void => {
		if (!active || pointerId !== event.pointerId) {
			return;
		}
		const dx = event.clientX - startX;
		const dy = event.clientY - startY;
		if (!ghost && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) {
			ghost = card.cloneNode(true) as HTMLElement;
			ghost.addClass("pe-planner-ghost");
			ghost.style.width = `${card.offsetWidth}px`;
			document.body.appendChild(ghost);
		}
		if (ghost) {
			ghost.style.transform = `translate(${event.clientX - 20}px, ${event.clientY - 20}px)`;
		}
		highlightColumnUnder(event.clientX, event.clientY, column.parentElement);
	};

	const onPointerUp = (event: PointerEvent): void => {
		if (!active || pointerId !== event.pointerId) {
			return;
		}
		active = false;
		pointerId = null;
		card.removeClass("is-dragging");
		ghost?.remove();
		ghost = null;
		clearColumnHighlights(column.parentElement);

		const el = document.elementFromPoint(event.clientX, event.clientY);
		const targetColumn =
			el instanceof HTMLElement ? el.closest(".pe-planner-column") : null;
		const toDay =
			targetColumn instanceof HTMLElement
				? (targetColumn.dataset.day as string | undefined)
				: undefined;
		if (toDay != null && toDay !== options.fromDay && toDay !== PLANNER_UNPLANNED_DAY) {
			options.onDrop(options.taskId, toDay);
		}
		try {
			grip.releasePointerCapture(event.pointerId);
		} catch {
			// Pointer may already be released on some mobile WebViews.
		}
	};

	grip.addEventListener("pointerdown", onPointerDown);
	grip.addEventListener("pointermove", onPointerMove);
	grip.addEventListener("pointerup", onPointerUp);
	grip.addEventListener("pointercancel", onPointerUp);
}

/**
 * Register HTML5 drop handlers on a Planner day column.
 * Drops onto Unplanned are ignored (clear-schedule is a separate action).
 */
export function wirePlannerColumnDrop(
	column: HTMLElement,
	day: string,
	onDrop: (taskId: string, toDay: string) => void,
): void {
	column.dataset.day = day;

	column.addEventListener("dragover", (event) => {
		if (day === PLANNER_UNPLANNED_DAY) {
			return;
		}
		event.preventDefault();
		if (event.dataTransfer) {
			event.dataTransfer.dropEffect = "move";
		}
		column.addClass("is-drop-target");
	});
	column.addEventListener("dragleave", () => {
		column.removeClass("is-drop-target");
	});
	column.addEventListener("drop", (event) => {
		event.preventDefault();
		column.removeClass("is-drop-target");
		if (day === PLANNER_UNPLANNED_DAY) {
			return;
		}
		const raw =
			event.dataTransfer?.getData(DRAG_MIME) ||
			event.dataTransfer?.getData("text/plain") ||
			"";
		let taskId = raw;
		let fromDay: string | null = null;
		try {
			const parsed = JSON.parse(raw) as PlannerDragPayload;
			if (parsed?.taskId) {
				taskId = parsed.taskId;
				fromDay = parsed.fromDay;
			}
		} catch {
			// Plain text fallback: task id only.
		}
		if (!taskId) {
			return;
		}
		if (fromDay != null && fromDay === day) {
			return;
		}
		onDrop(taskId, day);
	});
}

function highlightColumnUnder(x: number, y: number, board: Element | null): void {
	if (!board) return;
	clearColumnHighlights(board);
	const el = document.elementFromPoint(x, y);
	const column = el instanceof HTMLElement ? el.closest(".pe-planner-column") : null;
	if (
		column instanceof HTMLElement &&
		column.dataset.day !== PLANNER_UNPLANNED_DAY
	) {
		column.addClass("is-drop-target");
	}
}

function clearColumnHighlights(board: Element | null): void {
	if (!board) return;
	board.querySelectorAll(".pe-planner-column.is-drop-target").forEach((el) => {
		el.removeClass("is-drop-target");
	});
}

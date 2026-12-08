/**
 * @file TrackingBanner.ts
 * @purpose Compact “Tracking…” bar with Stop / Discard when a live timer is on.
 * @usedBy GlobalDashboardView, ProjectWorkspaceView
 */

import { setIcon } from "obsidian";
import { formatElapsedClock } from "../services/taskTracking";

export interface TrackingBannerProps {
	container: HTMLElement;
	taskTitle: string;
	startedAtIso: string;
	onStop: () => void;
	onDiscard: () => void;
}

/**
 * Mount or refresh the live-tracking banner into `container`.
 */
export function mountTrackingBanner(props: TrackingBannerProps): void {
	const { container, taskTitle, startedAtIso, onStop, onDiscard } = props;
	container.empty();
	container.addClass("pe-tracking-banner");
	container.addClass("is-visible");

	const icon = container.createSpan({ cls: "pe-tracking-banner-icon" });
	try {
		setIcon(icon, "timer");
	} catch {
		icon.setText("⏱");
	}

	const label = container.createSpan({ cls: "pe-tracking-banner-label" });
	const title = taskTitle.trim() || "Task";
	const tick = (): void => {
		label.setText(`Tracking “${title}” · ${formatElapsedClock(startedAtIso)}`);
	};
	tick();

	const actions = container.createDiv({ cls: "pe-tracking-banner-actions" });
	const stop = actions.createEl("button", {
		text: "Stop",
		cls: "pe-primary pe-touch-target",
		attr: { type: "button" },
	});
	stop.addEventListener("click", onStop);
	const discard = actions.createEl("button", {
		text: "Discard",
		cls: "pe-secondary pe-touch-target",
		attr: { type: "button" },
	});
	discard.addEventListener("click", onDiscard);

	const timer = window.setInterval(tick, 15_000);
	container.setAttr("data-pe-tracking-timer", String(timer));
}

/**
 * Clear banner mount and any interval stored on the element.
 */
export function clearTrackingBanner(container: HTMLElement): void {
	const raw = container.getAttr("data-pe-tracking-timer");
	if (raw) {
		window.clearInterval(Number.parseInt(raw, 10));
		container.removeAttribute("data-pe-tracking-timer");
	}
	container.empty();
	container.removeClass("is-visible");
}

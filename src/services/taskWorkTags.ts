/**
 * @file taskWorkTags.ts
 * @purpose Task work-context tags (`pe_work_tags`) — separate from Graph `tags`.
 * @usedBy taskIo, Quick Add, TaskEditor, Global Dashboard filters, Vitest
 *
 * // [EXTENSIBILITY]: Never merge into Obsidian `tags` / ensurePeFrontmatterTags.
 * // Missing YAML → `[]` so old notes load safely.
 */

/**
 * Normalise one work-tag token (strip `#`, collapse spaces to `-`, lowercase).
 */
export function normaliseWorkTag(raw: string): string {
	return raw
		.trim()
		.replace(/^#/, "")
		.replace(/\s+/g, "-")
		.toLowerCase()
		.replace(/[^a-z0-9_./-]+/g, "")
		.replace(/^-+|-+$/g, "");
}

/**
 * Parse YAML `pe_work_tags` (or missing) into a deduped string[].
 */
export function parseWorkTags(raw: unknown): string[] {
	const out: string[] = [];
	const seen = new Set<string>();
	const push = (value: string): void => {
		const tag = normaliseWorkTag(value);
		if (!tag || seen.has(tag)) {
			return;
		}
		seen.add(tag);
		out.push(tag);
	};
	if (Array.isArray(raw)) {
		for (const item of raw) {
			if (typeof item === "string") {
				push(item);
			}
		}
		return out;
	}
	if (typeof raw === "string" && raw.trim()) {
		for (const part of raw.split(/[\s,]+/)) {
			push(part);
		}
	}
	return out;
}

/**
 * Pull `#tag` tokens from Quick Add title text.
 * Returns cleaned title (tags removed) + tags list.
 */
export function extractWorkTagsFromTitle(title: string): {
	title: string;
	tags: string[];
} {
	const tags: string[] = [];
	const seen = new Set<string>();
	const cleaned = title.replace(/(^|\s)#([^\s#]+)/g, (_full, space: string, raw: string) => {
		const tag = normaliseWorkTag(raw);
		if (tag && !seen.has(tag)) {
			seen.add(tag);
			tags.push(tag);
		}
		return space;
	});
	return {
		title: cleaned.replace(/\s+/g, " ").trim(),
		tags,
	};
}

/**
 * True when the task has every required tag (AND). Empty required → always true.
 */
export function taskHasAllWorkTags(
	taskTags: readonly string[] | null | undefined,
	required: readonly string[],
): boolean {
	if (required.length === 0) {
		return true;
	}
	const set = new Set((taskTags ?? []).map(normaliseWorkTag).filter(Boolean));
	return required.every((tag) => set.has(normaliseWorkTag(tag)));
}

/**
 * Collect unique work tags across tasks (sorted).
 */
export function collectWorkTags(
	tasks: readonly { workTags?: readonly string[] | null }[],
): string[] {
	const seen = new Set<string>();
	for (const task of tasks) {
		for (const tag of task.workTags ?? []) {
			const n = normaliseWorkTag(tag);
			if (n) {
				seen.add(n);
			}
		}
	}
	return [...seen].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
}

/**
 * Merge tag lists (dedupe, normalised).
 */
export function mergeWorkTags(
	existing: readonly string[],
	extra: readonly string[],
): string[] {
	return parseWorkTags([...existing, ...extra]);
}

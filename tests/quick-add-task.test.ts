/**
 * Quick Add create — validation before vault I/O.
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../src/models/types";
import { createQuickAddTask } from "../src/services/quickAddTask";
import { TFile } from "./mocks/obsidian";

describe("createQuickAddTask", () => {
	it("rejects empty titles before writing", async () => {
		const projectFile = new TFile();
		projectFile.path = "Projects/Demo/Demo.md";
		projectFile.basename = "Demo";
		await expect(
			createQuickAddTask({
				app: {} as never,
				settings: DEFAULT_SETTINGS,
				project: {
					id: "P",
					name: "Demo",
					file: projectFile as never,
				} as never,
				title: "   ",
			}),
		).rejects.toThrow(/Title is required/);
	});
});

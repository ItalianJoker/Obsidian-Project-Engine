/**
 * Regression: Global Quick Add must stay `[input][Add]` on one flex row.
 * Root cause of 1.4.20/21 miss: `.pe-quick-add` on `.pe-quick-add-mount`
 * lost to `display: block` on `.is-visible`, stacking Add under the input.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "..");

describe("Quick Add + task title visual parity contracts", () => {
	it("builds an inner .pe-quick-add / .pe-quick-add-main (not on the mount)", () => {
		const source = readFileSync(resolve(root, "src/ui/QuickAddBar.ts"), "utf8");
		expect(source).toMatch(/createDiv\(\{\s*cls:\s*"pe-quick-add"\s*\}\)/);
		expect(source).toMatch(/createDiv\(\{\s*cls:\s*"pe-quick-add-main"\s*\}\)/);
		expect(source).toMatch(/Never put `\.pe-quick-add` on a `\.pe-quick-add-mount`/);
		expect(source).not.toMatch(/container\.addClass\("pe-quick-add"\)/);
	});

	it("locks Quick Add main row to horizontal nowrap flex", () => {
		const css = readFileSync(resolve(root, "styles.css"), "utf8");
		expect(css).toMatch(
			/\.pe-quick-add-main\s*\{[^}]*flex-direction:\s*row;[^}]*flex-wrap:\s*nowrap;/s,
		);
		expect(css).toMatch(/\.pe-quick-add\s+\.pe-input\s*\{[^}]*width:\s*auto;/s);
		// Mount host stays block; flex is on the inner bar only.
		expect(css).toMatch(
			/\.pe-quick-add-mount\.is-visible\s*\{[^}]*display:\s*block;/s,
		);
	});

	it("keeps task title / project link free of chip fills", () => {
		const css = readFileSync(resolve(root, "styles.css"), "utf8");
		expect(css).toMatch(
			/\.pe-task-title\s*\{[^}]*background:\s*transparent\s*!important;/s,
		);
		expect(css).toMatch(
			/\.pe-project-link\s*\{[^}]*background:\s*transparent\s*!important;/s,
		);
		expect(css).toMatch(
			/\.pe-task-title-row\s*\{[^}]*background:\s*transparent;/s,
		);
	});

	it("table project badge does not use pe-touch-target chip sizing", () => {
		const source = readFileSync(
			resolve(root, "src/views/subviews/TableSubView.ts"),
			"utf8",
		);
		expect(source).toMatch(/pe-project-link pe-task-context-line/);
		expect(source).not.toMatch(/cls:\s*"pe-project-link pe-touch-target"/);
	});

	it("table rows mount two-line identity (context + title)", () => {
		const source = readFileSync(
			resolve(root, "src/views/subviews/TableSubView.ts"),
			"utf8",
		);
		expect(source).toMatch(/formatTaskContextLabel/);
		expect(source).toMatch(/cls:\s*"pe-task-identity"/);
		expect(source).toMatch(/pe-task-context-line/);
	});

	it("Project Quick Add inset matches chrome separator rhythm", () => {
		const css = readFileSync(resolve(root, "styles.css"), "utf8");
		expect(css).toMatch(/--pe-chrome-inset-x:\s*16px/);
		expect(css).toMatch(
			/\.pe-quick-add-mount\.is-visible\s*\{[^}]*padding-top:\s*14px;/s,
		);
		expect(css).toMatch(
			/\.pe-quick-add-mount\s*\{[^}]*padding:\s*0\s+var\(--pe-chrome-inset-x,\s*16px\)\s+10px;/s,
		);
	});
});

/**
 * Bundled release-notes body for {@link ReleaseNotesView}.
 *
 * Kept as a TS module so the browser build does not need Node `fs` to read
 * RELEASE_NOTES.md at runtime. Update alongside RELEASE_NOTES.md for releases.
 */

/** Markdown shown in the Release notes leaf (summary; full file remains in repo). */
export const RELEASE_NOTES_MARKDOWN = `
## 1.4.23

### Fixed

- **Task row identity** — two lines: \`Client - Project\` then task title (project-only when client missing); shared table chrome on Global / Workspace / Overview.
- **Cross-project cards** — Board / Eisenhower / Planner use the same context label.
- **Project filter inset** — Quick Add Project matches Search/filter left inset after the chrome separator (\`--pe-chrome-inset-x\`) plus search-row top spacing.

## 1.4.22

### Fixed

- **Exact Quick Add parity** — Global / Overview / Workspace share one \`mountQuickAddBar\` DOM: inner \`.pe-quick-add\` + \`.pe-quick-add-main\` keeps \`[input] [Add]\` on one horizontal nowrap row.
- **Mount flex bug** — \`.pe-quick-add\` is no longer on \`.pe-quick-add-mount\` (block host was stacking Add under the field).
- **Task title cell** — no chip/card fill around titles; table project link stays flat underline text.

## 1.4.21

### Fixed

- **Final task-surface parity** — Global Dashboard task area now follows the same shared workspace wrapper/chrome path as project task surfaces.
- **Spacing consistency** — search/filter/task-table spacing uses shared chrome/table rules; Global-only spacing overrides removed.
- **Visual override cleanup** — removed Global-only container/chrome overrides that caused border/chrome drift.

## 1.4.20

### Fixed

- **Global Dashboard Quick Add** — available in both Today and All scopes.
- **Shared task chrome parity** — task surfaces now use a shared class path across Overview, Workspace, and Global Dashboard.
- **Global visual mismatch** — removed local overrides and aligned card chrome with single-project task views.

## 1.4.19

### Fixed

- **Projects toolbar** — keeps **Add** beside Search in the controls row; filters/actions still wrap responsively below the title row.
- **Projects toolbar spacing** — extra top margin above controls for clearer separation from the title/separator.
- **Overview Tasks** — Quick Add bar is now available inside the Tasks section.

## 1.4.18

### Fixed

- **Projects toolbar** — forced two rows: title alone, then Search / filters / actions wrapping below; Search stays left-aligned with the title.

## 1.4.17

### Added

- **Planner density** — Daily | Weekly | Monthly segmented control; Weekly/Monthly readable min-width columns + horizontal scroll; Daily centered Today; Settings + safe migration.
- **Monthly horizon** — Settings 14–31 days (default 28) when density is Monthly.

### Fixed

- **Projects Search inset** — aligns with Projects title left edge (\`padding-left: 12px\`).

## 1.4.16

### Fixed

- **Planner overflow** — day columns wrap via CSS grid \`auto-fit\` / \`minmax\` (≈2 rows on narrow screens); titles / capacity / cards truncate or line-clamp. CSS-only.
- **Projects toolbar** — title on top; filters/actions wrap below; Manage Entities chips wrap on narrow screens.

## 1.4.15

### Added

- **Planner** — rolling N-day columns + Unplanned rail; drag / Plan-for writes \`scheduled\` via \`moveTaskToDay\`. Optional capacity % vs Hours per day. No Gantt overload; no recurrence projections.

## 1.4.14

### Added

- **Optional recurrence** — root-only \`repeat\` (day/week/month); on complete spawns next note; no Auto-schedule on clones; missing \`repeat\` = no-op.

## 1.4.13

### Added

- **Work tags** — \`pe_work_tags\` (default \`[]\`); Task Editor chips; Quick Add \`#tag\`; Global/Today filter. Separate from Graph \`tags\`.

## 1.4.12

### Added

- **Live Start/Stop** — table / Task Editor / banner; Stop appends \`time_logs\` (≥1 minute). Session in \`data.json\`; one timer; survives reload.
- **Quick +15m / +30m** — without live timer. Manual time-log editor unchanged.

## 1.4.11

### Added

- **Today** — Global Dashboard Today scope / **Open Today** command. Plan day = \`scheduled\`, else \`due\`; overdue incomplete included. Hide completed; project badge; same complete/reopen as the table.
- **Quick Add** — title → Enter on Today (schedule=today) and Workspace Table.
- **Move to Today / Tomorrow** — row actions write \`scheduled\` only via \`vault.process\`.
- **Logical day start hour** — Settings → Date & time (default 0); safe migration.

## 1.4.10

### Fixed

- **Filter / chip shadows** — Manage Entities and filter chips are uniformly flat (no uneven theme button shadows); size/padding unchanged.
- **Settings title alignment** — section titles use Obsidian \`setHeading\` so they share the left edge with descriptions and setting cards.

## 1.4.9

### Fixed

- **Homepage Status polish** — Status dropdown is shorter (less vertical padding) with corner rounding like **Open**, not a full pill; theme contrast from 1.4.8 kept.
- **Project name chrome** — name is underline-only (no gray chip / button background).

## 1.4.8

### Added

- **Project name link** — underlined project name on the Projects homepage opens the project (same as **Open**); row click still does not.

### Fixed

- **Homepage Status contrast** — Status select uses theme CSS variables for readable light/dark text; chip keeps Settings status colour.

## 1.4.7

### Fixed

- **Homepage Status colour** — inline Status dropdown again shows Settings status colour (chip + \`--pe-status-color\`).

## 1.4.6

### Changed

- **Projects homepage** — row click no longer opens a project; only the **Open** button does.

### Added

- **Inline Status** — editable Status dropdown on the portfolio table (Settings project statuses).

## 1.4.5

### Added

- **Configurable project view headers** — Settings toggles for Customer / Project ID / Name (always on) / Type / Technology. Default header: Customer - ID - Name on Dashboard, Workspace, and Edit.

## 1.4.4

### Changed

- **Scheduling honesty** — Enable Auto-schedule button + Pull dependents forward (manual Task Editor DAG; no automatic on-save cascade).
- **Docs** — README / \`.cursorrules\` at 1.4.4; Manage Entities; Eisenhower Urgent from Priority.

### Fixes

- Confirm / Create / Save single-flight + busy labels; dirty Cancel discard confirm; table collapse + search caret across refresh; friendlier archive Notices.

### Performance

- Archive reconcile on rename (not every reload); reminder tick single-pass scan.

## 1.4.3

### Added

- **Show archived projects** — toggle at the bottom of the Projects homepage; Unarchive from the list.
- **Manage Entities** — homepage section (was View entity); **Delete Entity** on catalogue cards.

### Changed

- Removed duplicate homepage Create entity row; create via + New in Manage Entities.

### Fixes

- **Manual folder moves** — archive vs active follows Projects / Archived folder location; Sync & refresh normalise YAML \`archived\`.

## 1.4.2

### Added

- **Unarchive project** — Project Dashboard action restores an archived project to the Projects folder.
- **Quick Archive** — archive control next to **Open** on the Projects homepage table.

## 1.4.1

### Added

- **Add subtask** — \`+\` on table rows (Global / project Dashboard / Workspace Table); title prompt creates a child under the parent in the same project.

### Fixes

- **Sync & Rebuild Note Metadata** — nested project-folder notes (including files moved in manually) get \`pe_type\`, project links, and tags; existing properties preserved; notice reports updated count.

## 1.4.0

### Added

- **Task notes** — optional descriptive notes on Create/Edit; expandable in-place preview on Table, Board, Eisenhower, and Gantt.
- **Subtask hierarchy** — indentation, tree guide, and smaller type for nested tasks across all task views (including Global Dashboard).
- **Archive project** — Settings **Archived projects folder** (default \`Projects_Archived\`); Dashboard action moves the project folder and hides it from active lists.
- **Sync & Rebuild Note Metadata** — Settings button; notice \`Metadata synchronization complete: X files checked\`.
- **Hide completed** — table filter chip on Global Dashboard, project Dashboard, and Workspace Table.
- **Scheduled reminders** — Settings minutes-before (default 15); Notice for upcoming \`scheduled\` date-times (deduped; skips Done).

### Changed

- **Edit project** opens/saves in the current leaf (Project Dashboard refreshes in place; no new tab).
- Folder settings use Obsidian \`normalizePath()\`; label **Projects folder**.

## 1.3.4

### Added

- **Default role for Non PM** — Settings field near Default PM; on Create project, Non PM checked → that role; unchecked → **PM**. Edit project unchanged.

## 1.3.3

### Added

- **Remove ITSM Item** on Project Dashboard — confirm + \`vault.process\` (same chrome as Add ITSM Item).
- **Default PM** setting — Team Member auto-added with role PM on Create project (when set).

### Fixes & polish

- **Global Dashboard project label** — clickable text (not a pill); opens Project Dashboard.
- **Global Dashboard margins** — match single-project Task Workspace chrome.
- **Edit project Overview** breadcrumb padding; flag toggles no longer jump scroll.

## 1.3.2

### Fixes & polish

- **Work orders card padding** — Published build includes the Linked Entities Work orders padding fix (#37) that landed after the v1.3.1 asset cut.

## 1.3.1

### Added

- **Add ITSM Item** on Project Dashboard — same pattern as New note; persists Ticket / Change / Problem via \`vault.process\` without Edit project.

### Fixes & polish

- **ITSM / Projects alignment** — ITSM section padding matches Linked Entities; Projects title aligns with the ID column.
- **Work orders card padding** — Linked Entities Work orders card matches sibling entity cards.
- **Global Dashboard chrome** — Same Task structure as project views (search, All/Filter, Table | Board | Eisenhower) via shared SubViews.
- **New Task project picker** — \`<select>\` dropdown (no button chips); project badges and overdue highlight kept.

## 1.3.0

### Features

- **Global Tasks Dashboard** — All tasks across projects; shared filters; project badge → Overview; overdue highlight; New Task with project selector.
- **Budget modes** — Non PM → Assigned (Days); Technical intervention → Time & Materials (No Budget).
- **ITSM associations** — Ticket / Change / Problem on Edit + Dashboard; copy ID to clipboard.
- **Team role badges** — Roles persist and show next to member names on the Project Dashboard.
- **Note templates** — Templates folder setting; \`{{project}}\`, \`{{title}}\`, \`{{date}}\` on New project note.

### Fixes & Docs

- Safe legacy migration for roles / flags / ITSM; edit footer flex layout; Projects title padding; README architecture map + \`.cursorrules\`.

## 1.2.5

### Improvements & Polish

- **Table edit icon sizing** — Enlarged the edit button icon by 1x1 px in table views (17x17px / 12px SVG).
- **Table task title spacing** — Removed title padding to match Gantt view spacing (6px gap).
- **Hyperlink styling** — Replaced table title button overlay with clean hyperlink styling.

## 1.2.4

### Improvements & Polish

- **Task edit button sizing** — Scaled the task edit button down to 16x16px (11px icon) to match uppercase letter cap-height and removed touch target bloat.
- **Title vertical alignment** — Vertically centered task title text with the edit icon in Gantt, Kanban, and Eisenhower views.
- **Gantt refinements** — Removed tree bullet dots, balanced view padding to 16px, and aligned row labels to 100% height with zero vertical padding for clean centering in 40px lanes.

## 1.2.3

### Improvements & Polish

- **Table spacing & padding** — Unified cell padding (10px 12px) across tables, removed bloated min-width on Due/Scheduled, and aligned all data column gaps to 24px (matching Assignee to Due).
- **New task button styling** — Restyled "+ Add task" to a button matching "New note" with Lucide plus icon and theme styling.

## 1.2.2

### Fixes

- **Task table clean up** — Removed stray vertical line pseudo-element that was showing before the edit button on task rows.

## 1.2.1

### Fixes & Improvements

- **Auto-create referenced entities** — Creating or saving an entity (e.g. Customer in Stakeholder or Stakeholders in Customer) automatically creates the referenced notes in the vault and writes bidirectional wikilinks in both YAML and ## Links.
- **No auto-open note on entity create** — Creating or editing an entity from any menu saves cleanly without forcing the Markdown file open.
- **Task detail standardization** — Redesigned task detail view matching entity cards, with interactive internal link chips for Project, Assignee, Parent task, Subtasks, Blockers, and Time log members.
- **Table inline assignee auto-creation** — Setting an assignee inline in the task table automatically creates the Stakeholder note if new.

## 1.2.0

### Features

- **View entity dashboard section** — Added "View entity" under "Create entity" on the project dashboard (Customer, Stakeholder, Type, Tech) to inspect entity cards, custom fields, and associations.
- **View entity modal** — Touch-friendly catalogue viewer with tabs, live search, entity counts, project association chips, and quick actions to edit or open notes in Obsidian.
- **Stakeholder email field** — Added email/mail support to Stakeholder notes, forms, and indexing.
- **Team entity unification** — Removed separate "Team" entity and unified all team member and assignee selections onto Stakeholder across projects, tasks, and time logs.

## 1.0.9

### Fixes

- **Reorder / checkbox density** — smaller ↑/↓ and Complete checkbox; narrower check/reorder columns.
- **Due / Scheduled layout** — wider cells, nowrap controls, compact pickers; Table horizontal scroll.
- **Expired highlight** — overdue Due/Scheduled warning tint on incomplete rows.

## 1.0.8

### Features

- **Completed checkbox** — Done toggle with confirm; locked Done status column.
- **Task detail / edit** — name opens detail; pencil opens edit; no Markdown auto-open after save.
- **Inline fields + reorder** — Status/Priority/Assignees/Due/Scheduled inline; sibling up/down; Search spacing.
- **Last Update column** — portfolio list shows project last update (\`updated\` / mtime).

## 1.0.7

### Fixes

- **Template editor spacing** — clearer vertical rhythm on the task list template editor in Settings.

## 1.0.6

### Features

- **Task list templates** — assignable customizable templates from Settings / Create–Edit project / Apply template….
- **Settings spacing** — clearer vertical rhythm in the settings pane.
- **Eisenhower** — custom quadrant labels; Urgent from Priority only; Important as checkbox (legacy \`urgent\` YAML ignored for placement).

## 1.0.5

### Features

- **PRINCE2 operational registers** — Risk, Issue & Change, and Quality with lean Markdown templates in the project scaffold.
- **Overview widgets** — register summaries on the project Dashboard/Overview.
- **Settings toggle** — show or hide PRINCE2 register widgets from Settings.
- **Native Obsidian tags & properties** — every PE note with \`pe_type\` gets YAML \`tags\` (\`projects-engine\`, type, optional \`pe/<project-id>\` / register kind); tasks and stages use \`## Links\` for Graph View.

### Refactoring & tests

- **Safety-first (zero regression)** — unreachable stage-boundary null guard removed; README deps/AI guidelines + version **1.0.5**; Vitest coverage for task subtree helpers and Eisenhower defaults. **Breaking changes: none.**

## 1.0.4

### Features

- **Configurable Board columns** — task statuses add/rename/reorder/archive in Settings (Board + editor).
- **Board settings wired** — \`kanbanShowSubtasks\` and description preview apply on the Kanban Board.
- **Eisenhower matrix** — chrome switcher **Dashboard | Table | Gantt | Board | Eisenhower**; \`important\` / \`urgent\` on tasks (YAML); soft-default from priority for new drafts.

### Architecture & tests

- **Safety-first pass** — Vitest pure-module suite (\`npm test\`); zero-regression Scheduler/docs cleanup; no YAML key renames.

## 1.0.3

### Features

- **Dashboard switcher tab** — chrome order **Dashboard | Table | Gantt | Board**. Dashboard is the project Overview home; Table / Gantt / Board remain task-only Workspace views. Returning from Board/Gantt via Dashboard restores the project home (not only the task table).
- **Dashboard section order** — Governance → Status → Task summary → search + task list → Documents → Linked Entities → Actions.

## 1.0.2

### Features

- **New note from Overview Documents** — create a Markdown note in Documents, Initiation, or another project subfolder. Notes include YAML \`project: "[[…]]"\` and a body **Links** section so Graph View clusters them with the project.
- **Documents tree context menu** — Open, Open in new leaf, Reveal in navigation, Rename, Delete, Copy path, Copy Obsidian URL (Obsidian Menu API).
- **Edit Project spacing** — clearer vertical rhythm between field groups (and form footer separation).

## 1.0.1

### Features

- **Obsidian URL deep links** (\`obsidian://projects-engine?...\`) open the project Overview or Workspace leaf (not the raw Markdown editor).
- **Copy Obsidian URL** on project chrome for sharing / bookmarks.

## 1.0.0

### Features

- **Full view set** aligned with [dotpm/obsidian-pm](https://github.com/dotpm/obsidian-pm): Projects Dashboard, Project Overview, Project Edit (leaf), Workspace (Table / Gantt / Board), Task editor (modal or tab), Release notes.
- **Navigation**: ribbon + commands + in-leaf \`ViewRouter\` (Overview ↔ Workspace ↔ Edit).
- Entity-as-a-Note (Customer, Team, Type, Technology, **Stakeholder**), custom fields, Semplificato / PRINCE2, Teams URL, hours↔days (1 day = 8 h), \`vault.process\`.
- English UI; Settings date/time format (default DD/MM/YYYY + 24h) applies to task editor, tables, board, and Gantt.
- Project budget shown as days and hours on one line (1 day = 8 h).

### Attribution

UI architecture adapted from obsidian-pm (MIT). Branding and domain remain **Projects Engine**.
`;

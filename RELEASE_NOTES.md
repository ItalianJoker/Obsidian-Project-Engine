# Release notes — Projects Engine

## 1.4.23 — Task row context + Project filter inset

**EN:** Shared task table rows now show **two lines**: `Client - Project` then the task title (project-only when client is missing). Global Quick Add **Project** select keeps the same left inset as Search / filters after the chrome separator, with matching top spacing. Vault-safe UI/CSS only; no schema rewrites. Does not overwrite v1.4.22.

### Fixed

- **Task row identity** — line 1 `Client - Project` (safe omit when client blank), line 2 task title; Global / Workspace / Overview table surfaces share the layout.
- **Cross-project cards** — Board / Eisenhower / Planner project links use the same `Client - Project` label.
- **Project filter inset** — Quick Add Project select aligns with chrome Search/filter horizontal inset (`--pe-chrome-inset-x: 16px`) and search-row top rhythm after the separator.

### Notes

- No Scheduler / projects / budgets / ITSM / frontmatter changes.

---

## 1.4.22 — Exact Global ↔ Project Quick Add / title parity

**EN:** Fixes the remaining visual drift Luca flagged after 1.4.20/21: Global Dashboard Quick Add now keeps **`[input] [Add]` on one horizontal flex row** (same as project Overview Tasks), and task title cells no longer pick up chip/card fills around the name. Root cause: `.pe-quick-add` was applied on `.pe-quick-add-mount`, so `display: block` on `.is-visible` beat flex and stacked Add under the field. Shared `mountQuickAddBar` now always builds an inner `.pe-quick-add` + `.pe-quick-add-main` nowrap row. UI-only; no schema changes. Does not overwrite v1.4.21.

### Fixed

- **Quick Add row** — `[input] [Add]` locked via `.pe-quick-add-main { flex-direction: row; flex-wrap: nowrap }` on Global, Overview, and Workspace.
- **Mount vs flex** — Quick Add class no longer lives on `.pe-quick-add-mount` (block host); flex is on the inner bar only.
- **Task title cell** — transparent title / title-row / tree-inner; project link is flat text (no `pe-touch-target` chip sizing on the table badge).

### Notes

- No Scheduler / projects / budgets / ITSM / frontmatter changes.

---

## 1.4.21 — Final task-surface visual parity

**EN:** Final visual parity pass between **Project Tasks** and **Global Dashboard Tasks**. Global now uses the same shared workspace wrapper/chrome path and no longer applies Global-only visual overrides that caused border/chrome and spacing drift. UI-only patch; no behavior or schema changes. Does not overwrite v1.4.20.

### Fixed

- **Shared wrapper/chrome classes** — Global task surface now follows the same shared wrapper/chrome structure as project task surfaces.
- **Spacing parity** — search/filter/table spacing now relies on shared chrome/table spacing rules (no Global-specific overrides).
- **Override cleanup** — removed Global-only visual overrides that created extra container/chrome divergence.

### Notes

- No Scheduler / projects / budgets / ITSM / frontmatter changes.

---

## 1.4.20 — Global Quick Add + shared task chrome parity

**EN:** Quick Add is now available in both **Today** and **All** scopes on Global Dashboard. Task/card/chrome visual parity is normalized across Dashboard task surfaces, Global Dashboard, and single-project task views by reusing shared task-surface classes and reducing local overrides. Vault-safe additive UI patch; no schema changes. Does not overwrite v1.4.19.

### Fixed

- **Global Dashboard Quick Add parity** — Quick Add is always available (Today keeps today scheduling; All creates unscheduled tasks).
- **Shared task chrome parity** — Overview/Workspace/Global task surfaces now share the same `pe-shared-task-surface` class path.
- **Border mismatch** — removed Global-specific visual drift by using shared card chrome (no local border divergence on Global task cards).
- **Local override cleanup** — removed Global-only chrome title/filter-panel overrides so shared chrome styling stays consistent.

### Notes

- No Scheduler / projects / budgets / ITSM / frontmatter changes.
- Deferred: Focus, History/export, SP import; recurrence projections in Planner.

---

## 1.4.19 — Dashboard Add/Search pairing + Overview Quick Add

**EN:** Projects dashboard keeps **Add** beside **Search projects…** in the same controls row, with extra top spacing from the separator and responsive wrapping for the rest of controls. Project Overview now includes **Quick Add** inside the **Tasks** section. Vault-safe additive UI patch; no schema changes. Does not overwrite v1.4.18.

### Fixed

- **Dashboard controls row** — **Add** is grouped with Search so it stays beside Search (same row), while filters/actions still wrap safely.
- **Controls spacing** — added extra top margin above the controls row for clearer separation.
- **Overview Tasks Quick Add** — added in-body Quick Add bar under the Tasks heading (same safe task-creation path used in Workspace).

### Notes

- No Scheduler / projects / budgets / ITSM / frontmatter changes.
- Deferred: Focus, History/export, SP import; recurrence projections in Planner.

---

## 1.4.18 — Projects toolbar forced two-row layout

**EN:** Projects homepage toolbar always uses two rows: **Projects** title alone on row 1; Search / governance / customer filters and Today / Planner / Global Dashboard / New project on row 2 (wrap among themselves). Search stays left-aligned with the title. CSS/markup only; no vault/schema changes. Does not overwrite v1.4.17.

### Fixed

- **Projects toolbar wrap** — after the Search left-inset align, filters/actions no longer sit awkwardly beside the title; layout is forced to title-then-controls.
- **Controls wrap** — search, filter selects, and action buttons are siblings in one wrapping row under the title (mobile-safe; secondary actions stay visible on the dashboard).

### Notes

- No Scheduler / projects / budgets / ITSM / frontmatter changes.
- Deferred: Focus, History/export, SP import; recurrence projections in Planner.

---

## 1.4.17 — Planner density modes + Search align

**EN:** Planner Daily / Weekly / Monthly density (segmented control; persisted in Settings). Weekly/Monthly keep readable column min-width with horizontal scroll (calendar-standard); Daily centers Today. Unplanned sticky/first on multi-day. Projects Search aligns with the Projects title left edge. Vault-safe; no schema breaks. Does not overwrite v1.4.16.

### Added

- **Planner density** — Daily (1 day, centered) | Weekly (7 days) | Monthly (Settings horizon 14–31, default 28). Segmented control on Planner chrome; Settings dropdown; `plannerDensityMode` migration (default Weekly).
- **Readable columns** — Weekly/Monthly use ~200px min-width day columns + horizontal scroll (not cramped wrap). Unplanned rail sticky on the left.
- **Plan for…** — still offers at least a week of days even in Daily mode.

### Fixed

- **Projects Search inset** — Search projects… / filters row `padding-left: 12px` matches the Projects title text edge.

### Notes

- Capacity % / drag Plan-for unchanged. No Scheduler / projects / budgets / ITSM / frontmatter changes.
- Deferred: Focus, History/export, SP import; recurrence projections in Planner.

---

## 1.4.16 — Planner overflow + Projects toolbar

**EN:** Planner day columns wrap onto multiple rows on narrow viewports instead of one clipping horizontal strip. Projects homepage toolbar stacks title above wrapping filters/actions (Manage Entities chips wrap too). CSS/markup only; no vault/schema changes. Does not overwrite v1.4.15.

### Fixed

- **Planner overflow** — `pe-planner-board` uses CSS grid `auto-fit` / `minmax` so day columns wrap (≈2 per row on phones); removed mobile `flex-wrap: nowrap` + fixed column widths that forced horizontal cram.
- **Readable Planner text** — titles / subtitles / capacity / project links / card titles use ellipsis or 2-line clamp with `min-width: 0` overflow containment; touch targets unchanged.
- **Projects toolbar** — **Projects** title on its own row; search / governance / customer / Today / Planner / Global Dashboard / New project wrap below (no longer hidden or crammed beside the title on small screens).
- **Manage Entities** — Customer / Stakeholder / Type / Tech chips wrap cleanly on narrow widths.

### Notes

- No Scheduler / projects / budgets / ITSM / frontmatter changes.
- Deferred: Focus, History/export, SP import; recurrence projections in Planner.

---

## 1.4.15 — Planner day columns

**EN:** Rolling N-day Planner with Unplanned rail; drag or Plan-for actions write `scheduled` via existing `moveTaskToDay` (`vault.process`). Optional capacity % = sum(`estimate_hours`) vs Settings Hours per day. Reuses Today membership helpers; no Gantt overload; no recurrence projections. Additive — no required new frontmatter; Scheduler / projects / budgets / ITSM untouched. Does not overwrite v1.4.14.

### Added

- **Planner view** — command **Open Planner**, homepage **Planner**, Global Dashboard **Planner** button. Today + next days (Settings day count, default 7); Unplanned for tasks with no plan day.
- **Assign plan day** — HTML5 / pointer drag between columns, or **Plan for…** select; preserves existing scheduled time when present.
- **Capacity %** — optional day-head bar (Settings → Planner capacity %; default on).
- **Settings** — Planner day count (3–14); capacity toggle. Safe migration onto `DEFAULT_SETTINGS`.

### Notes

- Today / Global / Table / Board / Eisenhower / Gantt unchanged aside from navigation to Planner.
- Deferred: Focus, History/export, SP import; recurrence projections in Planner.

---

## 1.4.14 — Optional root-task recurrence

**EN:** Opt-in `repeat` on root tasks only (`every` day/week/month + `interval`). Completing a repeating root spawns the next note (dates shifted; logs/deps cleared); strips `repeat` from the completed note to prevent double-spawn. Missing `repeat` = no-op. No Auto-schedule / DAG on clones. Does not overwrite v1.4.13.

### Added

- **YAML `repeat` / `repeat_series_id`** — optional; invalid/missing → ignore.
- **Task Editor Repeat** — Does not repeat / Daily / Weekly / Monthly + interval (roots only).
- **Spawn on complete** — Table checkbox, Board column move, and Editor save → Done.

### Notes

- Subtasks never recur. Scheduler untouched.
- Deferred: Focus, History, SP import; weekday-aware weekly rules; Planner projections.

---

## 1.4.13 — Work tags (`pe_work_tags`)

**EN:** Cross-project work tags on tasks via YAML `pe_work_tags` (default `[]` on old notes). Chips in Task Editor; Quick Add `#tag`; Filter on Global Dashboard / Today. Separate from Obsidian Graph `tags` / `ensurePeFrontmatterTags`. Additive; Scheduler untouched. Does not overwrite v1.4.12.

### Added

- **`pe_work_tags`** — string array on task notes; missing → `[]` on load.
- **Task Editor chips** — add/remove work tags (Enter / Add).
- **Quick Add `#tag`** — tokens stripped from title and stored as work tags.
- **Filter** — Global Dashboard / Today Filter panel → work tag dropdown.

### Notes

- Does not write into Obsidian `tags` used for Graph.
- Deferred: recurrence, Planner, Focus, SP import.

---

## 1.4.12 — Live Start/Stop time tracking

**EN:** Live timer Start/Stop and +15m quick log append existing `time_logs` only. Session in plugin `data.json` (one active task); survives reload. Manual time-log editor unchanged. Additive — no new note schema; Scheduler untouched. Does not overwrite v1.4.11.

### Added

- **Start / Stop tracking** — table row play/stop, Task Editor Live tracking, Global/Workspace banner with Stop / Discard. Stop writes one `time_logs` row (≥1 minute) via `vault.process`.
- **Quick +15m** — row action (+30m in Task Editor) without starting the timer.
- **Command** — **Stop task time tracking**.
- Tracking fields on Settings (`trackingTaskId` / `trackingStartedAt` / path / title) migrate safely to empty idle defaults.

### Notes

- One timer at a time; starting another stops the previous (saving when long enough).
- Deferred: work tags, recurrence, Planner, Focus, SP import.

---

## 1.4.11 — Today view + Quick Add + Move to Today

**EN:** Daily execution loop: Today list (plan day = `scheduled`, else `due`), Quick Add, Move to Today / Tomorrow. Additive only — no required new frontmatter; does not rewrite projects, budgets, team, ITSM, or Scheduler semantics. Does not overwrite v1.4.10.

### Added

- **Today** — Global Dashboard **Today** chip / command **Open Today** / homepage **Today** button. Membership = date of `scheduled`, else `due` when `scheduled` is empty; incomplete overdue plan days included. Hide completed; project badge; same complete/reopen confirm as the table.
- **Quick Add** — title → Enter on Today (schedules for today) and project Workspace Table (no auto-schedule). Uses existing `taskIo` create path.
- **Move to Today / Tomorrow** — row actions write `scheduled` only via `vault.process` (preserves existing time when present).
- **Logical day start hour** — Settings → Date & time (default `0`); safe migration onto `DEFAULT_SETTINGS`.

### Notes

- Global Dashboard **All** and project Table / Board / Gantt / Eisenhower behaviour unchanged aside from optional schedule row actions and Workspace Quick Add.
- Deferred: live timer, work tags, recurrence, Planner, Focus, SP import, saved Today order.

---

## 1.4.10 — Flat filter chips + Settings title alignment

**EN:** Manage Entities / filter chips are flat (no uneven theme button shadows); Settings section titles use Obsidian `setHeading` so they share the left edge with descriptions and setting cards. Does not overwrite v1.4.9.

### Fixed

- **Filter / chip shadows** — `.pe-primary`, `.pe-secondary`, `.pe-filter-chip`, and `.pe-segment` reset Obsidian `--input-shadow` so Customer / Stakeholder / Type / Tech (and matching chips elsewhere) are equally flat; padding and size unchanged.
- **Settings title alignment** — replace raw `h2`/`h3`/`h4` with `Setting.setHeading()`; CSS keeps headings transparent with section dividers so titles align with description text and setting card backgrounds.

---

## 1.4.9 — Homepage Status + name polish

**EN:** Projects homepage: Status dropdown is shorter with corner rounding (not a pill); project name is underline-only with no gray chip background. Keeps v1.4.8 theme contrast. Does not overwrite v1.4.8.

### Fixed

- **Status control height / shape** — less vertical padding; `border-radius` matches Open (corner rounding), not a full pill.
- **Project name chrome** — remove theme button fill/padding so the name reads as plain underlined text.

---

## 1.4.8 — Homepage name link + Status contrast

**EN:** Projects homepage: underlined project name opens the project (same as Open); Status dropdown text/surfaces follow Obsidian theme variables for light/dark readability while the chip keeps status colour. Does not overwrite v1.4.7.

### Added

- **Project name link** — Name column is an underlined control that calls the same open path as **Open**; row click still does not navigate.

### Fixed

- **Status contrast** — `.pe-project-status-select` / chip use `--text-normal`, `--background-primary`, and `--interactive-accent` (theme-aware tint) so the editable Status control stays readable.

---

## 1.4.7 — Homepage Status colour restored

**EN:** Projects portfolio inline Status dropdown again shows the Settings status colour (same chip palette as before). Does not overwrite v1.4.6.

### Fixed

- **Status colour** — homepage Status control uses `.pe-status-chip` + `--pe-status-color` around the editable `<select>`.

---

## 1.4.6 — Homepage row click + inline Status

**EN:** Projects portfolio: row click no longer opens a project (Open button only); Status is editable inline via dropdown. Does not overwrite v1.4.5.

### Changed

- **Row click** — portfolio table rows no longer navigate; use **Open** (or context menu).

### Added

- **Inline Status** — `<select>` on the homepage Status column using Settings project statuses; saves with `setProjectStatus`.

---

## 1.4.5 — Configurable project view headers

**EN:** Project Dashboard / Workspace / Edit headers default to Customer - Project ID - Project Name; Settings toggles control which fields appear (Name always on). Does not overwrite v1.4.4.

### Added

- **Project view headers** — Settings section with toggles for Customer, Project ID, Project Name (locked on), Project Type, Technology.
- Shared `formatProjectHeaderTitle` used by project chrome and leaf display text.

---

## 1.4.4 — Audit honesty + UX quick wins

**EN:** Docs and Settings match real scheduling/Eisenhower behaviour; Confirm/Create/Save single-flight + busy; dirty Cancel; table collapse and search caret preserved; friendlier archive Notices. Does not overwrite v1.4.3.

### Changed

- **Scheduling** — Enable Auto-schedule button + Pull dependents forward (manual Task Editor DAG; no automatic on-save cascade).
- **Docs** — README / `.cursorrules` at 1.4.4; Manage Entities; Eisenhower Priority-derived Urgent.

### Fixed

- ConfirmModal / Create / Save double-submit guards and busy labels; dirty discard confirm; collapse + search caret across refresh; archive collision Notices.

### Performance

- Conditional archive reconcile; single-pass reminder scan.

---

## 1.4.3 — Archived projects on homepage

**EN:** Projects homepage can show archived projects and Unarchive them; lists reconcile after manual folder moves between Projects and Archived. Does not overwrite v1.4.2.

### Added

- **Show archived projects** — bottom toggle on the portfolio homepage; list with Unarchive (reuses 1.4.2 path).
- **Manage Entities** — homepage section (was View entity); **Delete Entity** on each catalogue card with confirmation.

### Changed

- Removed duplicate homepage **Create entity** buttons; create via **+ New** inside Manage Entities.

### Fixed

- **Path-based archive state** — folder under Archived → archived; under Projects → active (clears stale `archived: true`); metadata sync + refresh heal YAML mismatches.

---

## 1.4.2 — Unarchive + quick Archive

**EN:** Unarchive archived projects from Project Dashboard; compact Archive next to Open on the Projects homepage table. Does not overwrite v1.4.1.

### Added

- **Unarchive project** — confirm → move folder back to Projects, clear `archived`, refresh lists.
- **Quick Archive** — archive icon beside **Open** on the portfolio table (same behaviour as Dashboard Archive).

---

## 1.4.1 — Metadata sync for nested project notes

**EN:** Fix Sync & Rebuild Note Metadata so notes in project subfolders (including OS-moved files) receive pe_type, project links, and tags. Does not overwrite v1.4.0.

### Added

- **Add subtask** — compact `+` on each task table row (Global Dashboard, project Dashboard, Workspace Table); prompts for title and creates a child under that parent (same project).

### Fixed

- **Metadata sync** — resolve owning project by folder path; nested docs → `project-document`, Tasks/ → `task`; merge missing keys only; Graph `## Links` when needed; notice `X files checked (Y updated)`.

---

## 1.4.0 — Task notes, archive folders, metadata sync

**EN:** Feature release: task descriptive notes with in-place preview; stronger subtask hierarchy in all task views; Edit project save stays in the active leaf; configurable Projects / Archived folders with Archive project; Settings Sync & Rebuild Note Metadata. Does not overwrite v1.3.4.

### Added

- **Task notes** — Create/Edit field; expandable preview icon on Table / Board / Eisenhower / Gantt (and Global Dashboard shared SubViews).
- **Subtask hierarchy** — indentation, tree guide, scaled type/badges for nested tasks in all task surfaces.
- **Projects folder** + **Archived projects folder** settings (defaults `Projects` / `Projects_Archived`); **Archive project** on Project Dashboard with confirm, `createFolder`, `renameFile`, YAML `archived: true`.
- **Sync & Rebuild Note Metadata** — Settings action; notice `Metadata synchronization complete: X files checked`.

### Changed

- Edit project navigates in the same leaf back to Project Dashboard (no `getLeaf("tab")` from Overview/Workspace).
- Folder paths normalised via Obsidian `normalizePath()` on load and in Settings.

---

## 1.3.4 — Default role for Non PM on project create

**EN:** Configurable **Default role for Non PM** in Settings; on Create project, the auto-added Default PM member gets that role when Non PM is checked, otherwise **PM**. Edit project unchanged. Does not overwrite v1.3.3.

### Added

- **Default role for Non PM** — Settings text field (near Default PM); default empty string; safe migrate.
- **Create project role** — Non PM checked → use Default role for Non PM; unchecked → role **PM**. Team list UI updates immediately when toggling Non PM.

---

## 1.3.3 — Remove ITSM + Global Dashboard polish + Default PM

**EN:** Remove ITSM Item on Project Dashboard; Global Dashboard project names as clickable text; margins aligned with single-project Task chrome; Edit Overview padding; no scroll jump on flag toggles; Default PM setting. Does not overwrite v1.3.2.

### Added

- **Remove ITSM Item** — trash control on each Dashboard association (same button chrome as Add ITSM Item); confirm before delete; saves via `vault.process`.
- **Default PM** — Settings section to pick a Team Member; **Create project** auto-adds them with role **PM** when set.

### Fixes & polish

- **Global Dashboard project label** — plain clickable text (no pill/badge); still opens that Project Dashboard.
- **Global Dashboard margins** — left/top padding and search/filters alignment match the single-project Task view chrome.
- **Edit project Overview** breadcrumb padding matches other sections.
- **Flag toggles** (Non PM / Technical intervention) update budget fields without resetting scroll.

---

## 1.3.2 — Work orders Linked Entities padding (release build)

**EN:** Rebuild of current `main` so the published plugin assets include the Work orders card padding fix (#37) that landed after the v1.3.1 asset cut. Does not overwrite v1.3.1.

### Fixes & polish

- **Work orders** Linked Entities card padding matches Customer / Project type / Technologies / Team / Stakeholders (same as #37 on main).

---

## 1.3.1 — Global Dashboard UX + ITSM/Projects alignment

**EN:** Align ITSM and Projects title padding; Global Dashboard matches project Task chrome (Table / Board / Eisenhower) with a dropdown project picker for New Task; Add ITSM Item on Project Dashboard.

### Added

- **Add ITSM Item** on the Project Dashboard — same button chrome as **New note**; modal for Type / ID / Title / Short description; saves to `itsm_items` via `vault.process` and refreshes the ITSM section (no Edit project required).

### Fixes & polish

- **ITSM section** on Project Dashboard uses the same horizontal padding as Linked Entities.
- **Projects** portfolio title left edge aligns with the ID column.
- **Work orders** Linked Entities card uses the same padding as Customer / Project type / Technologies / Team / Stakeholders.
- **Global Dashboard** reuses project Task chrome (search, All/Filter, view switchers **Table | Board | Eisenhower**) and shared SubViews — no duplicated filter/table logic.
- **New Task** project selector is a `<select>` dropdown (Continue / Cancel), not button chips.
- Project name badges and overdue highlighting remain on global tasks.

---

## 1.3.0 — Feature pack: budget modes, ITSM, Global Dashboard, note templates

**EN:** Cross-project Global Dashboard, Non PM / Technical intervention budget modes, ITSM associations, team role badges, New note templates, docs + `.cursorrules`.

### Features

- **Global Tasks Dashboard** — All tasks across projects with shared status/priority/search filters; clickable project badge opens Overview; overdue rows highlighted; **New Task** prompts for a project then reuses the task editor.
- **Budget modes** — **Non PM** relabels Budget (Days) → Assigned (Days) in forms and stats. **Technical intervention** hides the days input and shows **Time & Materials (No Budget)**; progress math never divides by zero.
- **ITSM associations** — Ticket / Change / Problem list on Create/Edit project; Project Dashboard cards show ID / Title / Short description; click ID copies to clipboard.
- **Team member roles** — Role field persists correctly and renders as a badge next to the member name on the Project Dashboard.
- **New note templates** — Settings → **Templates folder** (default `Templates`). New project note modal offers a Template dropdown; placeholders `{{project}}`, `{{title}}`, `{{date}}` (YYYY-MM-DD).

### Fixes & polish

- Legacy project notes migrate missing `role` / flags / `itsm_items` safely.
- Edit project footer is a flex row (`justify-content: flex-end; gap: 8px; margin-top: 16px`).
- Projects header padding aligned with the portfolio grid.
- Days inputs use `min="0"`.

### Docs

- README Architecture & codebase map; root `.cursorrules` for agents; CHANGELOG; expanded TSDoc on models and helpers.

---

## 1.2.5 — Table edit icon enlargement & hyperlink task title styling

**IT:** Nelle visualizzazioni a tabella, ingrandita l'icona di modifica del task di 1x1 pixel, azzerato il padding del titolo per allinearlo alla distanza della vista Gantt e rimosso l'overlay stile pulsante trasformandolo in un hyperlink pulito.

**EN:** In table views, enlarged the task edit icon by 1x1 pixel, eliminated title padding to match the Gantt view spacing, and replaced the button-like overlay with clean hyperlink styling.

### Improvements & Polish

- **Table edit icon (+1x1 px)** — Enlarged `.pe-task-table .pe-task-edit-icon` to 17x17px with a 12x12px SVG pencil specifically in table views (while keeping 16x16px / 11px in Gantt, Kanban, and Eisenhower).
- **Task title distance matching Gantt** — Rendered task titles in table view as accessible `<span>` elements (`titleAsButton: false`) and removed internal title padding (`padding: 0; margin: 0`), bringing the distance to the edit icon to exactly 6px (matching Gantt).
- **Hyperlink styling (no button overlay)** — Removed button pill background, border-radius, and fixed min-height from `.pe-task-title`, applying clean hyperlink hover styling (`color: var(--interactive-accent)` and underline) and accessible keyboard focus outlines.

---

## 1.2.4 — Task edit button sizing, vertical alignment & Gantt refinements

**IT:** Ridotta la dimensione del tasto di modifica del Task (altezza pari a una lettera maiuscola) e allineato verticalmente il testo al centro dell'icona nelle viste Gantt, Kanban ed Eisenhower; rimossi i punti elenco e perfezionati i padding nella vista Gantt.

**EN:** Resized the task edit button (scaled to cap-height) and vertically centered task titles with the icon across Gantt, Kanban, and Eisenhower views; removed bullet dots and refined padding in Gantt view.

### Improvements & Polish

- **Task edit button sizing** — Reduced `.pe-task-edit-icon` to 16x16px with an 11px SVG pencil, matching standard uppercase cap-height, and removed forced 44px touch target overrides.
- **Vertical title-icon alignment** — Removed `pe-touch-target` from card and timeline titles in Kanban, Eisenhower, and Gantt subviews. Enforced `align-items: center` and reset title min-heights so task names are precisely centered along the icon's horizontal axis.
- **Gantt view polish** — Removed tree bullet dots (`.pe-gantt-tree-dot`), balanced container padding to a uniform 16px, and aligned label column rows to 100% height with zero top/bottom padding for clean vertical centering within 40px timeline lanes.

---

## 1.2.3 — Table spacing optimization & New task button styling

**IT:** Ottimizzazione e uniformazione dei padding e spazi nelle tabelle (allineati allo spazio tra Assignee e Due); adeguato il pulsante "New task" allo stile visivo di "New note".

**EN:** Optimized and unified padding and spacing across table views (matching the spacing between Assignee and Due); restyled "New task" button to match "New note".

### Improvements & Polish

- **Table spacing & padding** — Unified all table cells across views (`.pe-table`, `.pe-project-list`, `.pe-task-tree-cell`) to `10px 12px` padding. Removed obsolete `min-width: 18rem` on Due and Scheduled columns, eliminating dead space and establishing equal ~24px spacing between all data controls.
- **Root task tree alignment** — Removed unnecessary 18px chevron spacer on root tasks without children, bringing checkbox and edit icon into consistent ~24px spacing.
- **New task button styling** — Replaced plain text "+ Add task" with a structured button matching "New note" (`.pe-docs-tree-add`), complete with Lucide `plus` icon, border, theme background, and rounded corners.

---

## 1.2.2 — Remove stray vertical line in task table

**IT:** Rimossa la linea verticale spuria che appariva prima dell'icona di modifica nelle righe della tabella dei task.

**EN:** Removed stray vertical line pseudo-element appearing before the edit icon on task table rows.

### Fixes

- **Task table tree rendering** — Removed leftover `.pe-task-tree-inner::before` connector line that erroneously rendered a stray vertical mark before the edit button on root tasks from the second row onwards.

---

## 1.2.1 — Entity auto-creation, no auto-open on entity create & task detail standardization

**IT:** Creazione automatica delle entità referenziate fuori dalla creazione del progetto; soppressione apertura automatica nota su creazione entità; uniformazione della vista dettaglio task con layout card e link interni.

**EN:** Auto-creation of referenced entities outside project creation; suppressed automatic note opening on entity creation; standardized task detail view with card layout and interactive internal links.

### Fixes & Improvements

- **Auto-create referenced entities** — Creating or saving a Stakeholder with a new Customer (or Customer with new Stakeholders) automatically creates the referenced note in the vault and writes bidirectional wikilinks in both YAML frontmatter and the `## Links` section.
- **No auto-open note on entity create** — Creating or editing an entity from any menu saves the note, refreshes the index, and notifies without forcing the Markdown file open in the Obsidian workspace.
- **Task detail standardization** — Standardized `TaskDetailModal` with the entity card design (`ViewEntityModal`), featuring status/priority badges, quick Edit and Open note actions, clickable Project chip, clickable Assignee chip, and interactive chip navigation for Parent task, Subtasks, Blocked by, and Blocking dependencies.
- **Table inline assignee auto-creation** — Setting an assignee directly from the task table inline input ensures the Stakeholder note exists in the vault.
- **Codebase refactoring** — Consolidated link target resolution onto canonical `wikiLinkTarget` and unified entity note creation on `ensureEntityNote`.

---

## 1.2.0 — View Entity in Dashboard, Stakeholder email & Team entity unification

**IT:** Nuova sezione "View entity" nella dashboard di progetto; eliminazione entità Team e unificazione su Stakeholder; aggiunto campo email a Stakeholder.

**EN:** New "View entity" section in project dashboard; Team entity elimination and unification into Stakeholder; added email field to Stakeholder.

### Features

- **View entity dashboard section** — Added "View entity" under "Create entity" on the project dashboard with actions for Customer, Stakeholder, Type, and Tech to view detailed entity cards, custom fields, and associations.
- **View entity modal** — Touch-friendly catalogue viewer with tabs, live search, entity counts, project association chips, and quick actions to edit or open notes in Obsidian.
- **Stakeholder email field** — Added email/mail support to Stakeholder notes, forms, and indexing.
- **Team entity unification** — Removed separate "Team" entity and unified all team member and assignee selections onto Stakeholder across projects, tasks, and time logs.

### Breaking Changes

- The standalone `team-member` entity kind is removed in favor of `stakeholder`. Existing notes and queries for `team-member` automatically route to `stakeholder`.

---

## 1.1.2 — Lucide calendar/clock buttons for Due/Scheduled pickers

**IT:** Pulsanti Lucide calendario/orologio per i picker Due/Scheduled su Dashboard/Table.

**EN:** Lucide calendar/clock buttons for Due/Scheduled pickers on Dashboard/Table.

### Fixes

- **Due/Scheduled Lucide pickers** — explicit Lucide `calendar` / `clock` buttons open the native date/time picker (`showPicker()` with focus+click fallback); natives stay visually hidden so dark themes no longer show a low-contrast empty square.

### Breaking Changes

- **None.**

---

## 1.1.1 — Task table header alignment + Due/Scheduled picker icons

**IT:** Allineamento header/righe tabella task; icone Due/Scheduled di nuovo visibili.

**EN:** Task table header/row alignment fixed; Due/Scheduled picker icons visible again.

### Fixes

- **Table header alignment** — thead columns match body (reorder/checkbox/actions cells kept visible) so labels no longer shift left on Dashboard and Table.
- **Due/Scheduled picker icons** — calendar/clock glyphs use muted text color again (v1.1.0 centering had made WebKit indicators invisible).

### Breaking Changes

- **None.**

---

## 1.1.0 — Centered Due/Scheduled picker icons

**IT:** Icone calendario/orologio centrate nei picker Due/Scheduled compatibili.

**EN:** Centered calendar/clock icons on compact Due/Scheduled day and time pickers.

### Fixes

- **Picker icon centering** — WebKit calendar-picker indicator centered in compact Due/Scheduled day and time controls; ISO edit segments and spin buttons hidden so only the glyph shows.

### Breaking Changes

- **None.**

---

## 1.0.9 — Task table controls polish

**IT:** Controlli reorder/checkbox più piccoli; Due/Scheduled senza clipping; evidenziazione scaduti su Dashboard/Table.

**EN:** Smaller reorder/checkbox controls; Due/Scheduled layout without clipping; expired date highlight on Dashboard/Table.

### Fixes

- **Reorder / checkbox density** — smaller ↑/↓ and Complete checkbox (no 44px touch-target floor); narrower check/reorder columns.
- **Due / Scheduled layout** — wider cells, nowrap controls, compact pickers sized to Settings date/time formats; horizontal scroll on Table subview.
- **Expired highlight** — incomplete rows with overdue Due/Scheduled get warning tint; date-only uses UTC calendar day, date-time uses local wall clock.

### Breaking Changes

- **None.**

---

## 1.0.8 — Completed tasks, detail/edit, Last Update

**IT:** Checkbox Completed funzionante con conferma e Done bloccato; dettaglio task al click sul nome e matita per edit; campi inline su Dashboard/Table; riordino sibling; colonna Last Update sul portfolio.

**EN:** Working Completed checkbox with confirm and locked Done; task detail on name click and pencil for edit; inline Dashboard/Table fields; sibling reorder; Last Update column on the portfolio list.

### Features

- **Completed checkbox** — enable Done toggle on Dashboard/Table; confirm before complete; Done status locked as required.
- **Task detail / edit** — name opens read-only detail; pencil opens edit; no auto-open of Markdown after save.
- **Inline task fields** — Status, Priority, Assignees, Due, Scheduled editable on Dashboard/Table; Search row spacing.
- **Sibling reorder** — up/down controls persist `sort_order` (and parent `child_ids`).
- **Last Update column** — portfolio Dashboard shows project last update from YAML `updated` (fallback file mtime).

### Breaking Changes

- **None.**

---

## 1.0.7 — Template editor spacing

**IT:** Spacing più arioso nell’editor dei template di lista task (Settings).

**EN:** Clearer spacing on the task list template editor (Settings).

### Fixes

- **Template editor spacing** — improved vertical rhythm and field separation in the task list template editor UI.

### Breaking Changes

- **None.**

---

## 1.0.6 — Task list templates, Settings, Eisenhower

**IT:** Template di lista task assegnabili e personalizzabili; spacing Settings più chiaro; etichette Eisenhower personalizzabili; Urgent derivato solo da Priority (Important resta checkbox).

**EN:** Assignable customizable task list templates; clearer Settings spacing; custom Eisenhower quadrant labels; Urgent derived from Priority only (Important remains a checkbox).

### Features

- **Task list templates** — create templates (Settings / command), assign on Create / Edit project, apply on create or via Apply template….
- **Eisenhower** — custom quadrant titles/legends in Settings; Urgent from Priority (`high` | `urgent`); Important only as explicit flag (no YAML `urgent` for placement).
- **Settings spacing** — improved vertical rhythm in the settings pane.

### Breaking Changes

- **None** for existing notes. Eisenhower placement ignores legacy `urgent` YAML; Urgency follows Priority.

---

## 1.0.5 — PRINCE2 operational registers

**IT:** Registri operativi PRINCE2 (Risk, Issue & Change, Quality) con template lean nello scaffold; widget Overview + toggle in Settings. **Tag e proprietà YAML** nativi su ogni nota PE (`tags` + `pe_type` + **Links**) per Graph / Properties / Bases. Pass safety-first + copertura Vitest.

**EN:** PRINCE2 operational registers (Risk, Issue & Change, Quality) with lean scaffold templates; Overview widgets + Settings toggle. Native Obsidian **tags and YAML properties** on every PE note (`tags` + `pe_type` + **Links**) for Graph / Properties / Bases. Safety-first pass + Vitest coverage.

### Performance

- No behavioural runtime changes beyond additive frontmatter. Scheduler stage-boundary adjacency drops an unreachable null guard after the existing prefilter (identical edges).

### Dependencies

- Stack unchanged: `obsidian`, `esbuild`, `typescript`, `vitest` (dev-only). **No removals**; no new runtime deps. Removable candidates: **none proven safe**.

### Refactoring

- `buildAdjacency` implicit-boundary loop: remove dead `boundaryStage == null` continue (filter already guarantees non-null).
- README version strings aligned to **1.0.5**; Dependencies & Libraries Stack + AI Context guidelines (IT/EN).
- Central `ensurePeFrontmatterTags` in `buildMarkdownNote`; tasks/stages emit `## Links` for Graph View.

### Tests

- Extended Vitest: task subtree helpers; Eisenhower soft-defaults; register kind guard; PE tags injection; task Markdown Links. Existing suites remain green (no weakened assertions).

### Documentation

- README Quickstart + library/AI policy tables; RELEASE_NOTES Keep a Changelog sections for this patch; in-app release notes summary updated.
- Graph View docs: every PE note carries Obsidian `tags` + YAML properties (+ body **Links**).

### Breaking Changes

- **None.** Additive `tags` on write; existing notes gain tags on next PE save/rebuild of that note.

---

## 1.0.4 — Board columns, Eisenhower, safety suite

**IT:** Colonne Board configurabili in Settings; toggle `kanbanShowSubtasks` / anteprima descrizione collegati al Board; vista **Eisenhower** (importante × urgente) nello switcher (**Dashboard | Table | Gantt | Board | Eisenhower**). Pass di safety-first: suite Vitest sui moduli puri, cleanup a zero regressione, `npm test` in README.

**EN:** Configurable Board columns in Settings; Board wires `kanbanShowSubtasks` / description preview; **Eisenhower** matrix (important × urgent) in the chrome switcher (**Dashboard | Table | Gantt | Board | Eisenhower**). Safety-first pass: Vitest pure-module suite, zero-regression cleanup, `npm test` documented in README.

---

## 1.0.3 — Dashboard as first-class switcher surface

**IT:** Tab **Dashboard** a sinistra di Table nello switcher progetto (**Dashboard | Table | Gantt | Board**). Table/Gantt/Board restano viste solo-task; Dashboard è la home Overview. Ordine sezioni Dashboard: **Governance → Status → Task summary → search + task list → Documents → Linked Entities → Actions**.

**EN:** **Dashboard** tab left of Table in the project chrome switcher (**Dashboard | Table | Gantt | Board**). Table/Gantt/Board stay task-only; Dashboard is the Overview home. Dashboard section order: **Governance → Status → Task summary → search + task list → Documents → Linked Entities → Actions**.

---

## 1.0.2 — Create note, context menu, Edit spacing

**IT:** Da Overview → Documents: **New note** in Documents/Initiation/… con wikilink Graph (`project` YAML + sezione Links); menu contestuale sulle note; spacing Edit Project più arioso.

**EN:** From Overview → Documents: **New note** in Documents/Initiation/… with Graph wikilinks (YAML `project` + Links section); note context menu; clearer Edit Project vertical spacing.

---

## 1.0.1 — Obsidian URL deep links

**IT:** Deep link Obsidian (`obsidian://projects-engine?...`) apre Overview/Workspace del progetto; **Copy Obsidian URL** nella chrome di progetto.

**EN:** Obsidian deep links (`obsidian://projects-engine?...`) open the project Overview/Workspace leaf; **Copy Obsidian URL** on project chrome.

---

## 1.0.0 — Visual parity + containment (§8–§10 overwrite)

**IT / EN (summary):** Shared dotpm-like chrome; Overview task table; Gantt Day–Year + today marker; Kanban counts/due pills; project icon/color/parent/editable ID; `Projects/{ID} - {Name}/` + Entities under Projects root; scaffold + Delete project; task `due`/`scheduled` (optional time); Settings date/time format (default DD/MM/YYYY + 24h) wired through editors and views; budget days · hours on one line; auto-refresh; **English UI**; lean file-based scaffold (folders only, PRINCE2 registers when needed).

---

## 1.0.0 — Full product + UX rebase + Dotpm-parity overhaul (§7)

### Italiano

#### Usabilità (§7) — Dotpm-parity

- **Spacing / chrome** — densità toolbar/header/content allineata a obsidian-pm; meta/tag compacti (chip) che non dominano la vista.
- **Modello tempo** — stime task e time log in **ore** (anche frazionarie); budget progetto in **giorni**; conversione **1 g = 8 h** (Settings → Hours per day); chip duali su una riga (es. `5 d · 40 h`).
- **Formato data/ora** — Settings applicato a editor task, campi custom, tabelle, Kanban e Gantt (default DD/MM/YYYY + 24h). UI in inglese.
- **Filtri portfolio** — **Governance** e **Customer** combinabili, touch-friendly.
- **Status progetto** — palette configurabile in Settings (add/rename/reorder/archive); visibile in portfolio; editabile in Overview e Edit project.
- **Overview stile dotpm** — glyph, meta compact, metriche, CTA **Edit project** / Open workspace.
- **Task dashboard** — tabella con status, priority, assignee, estimate/remaining ore, filtri status/priority (non “solo una nota”).
- Form/chip/picker rifiniti (create/edit project e task).

#### Funzionalità / usabilità

- **Rebase UX** sullo schema di navigazione di [dotpm/obsidian-pm](https://github.com/dotpm/obsidian-pm) (MIT): **Projects (Dashboard) → Overview → Workspace**, con `ViewRouter`, switcher Table/Gantt/Board in una sola leaf, EmptyState, toolbar coerente.
- **Overview** di progetto: metriche, entità collegate, Teams/URL, governance Semplificato o PRINCE2 (stage/registri).
- **Workspace** unificato: Table (gerarchia), Board Kanban (DnD), Gantt (zoom + dipendenze SVG) come SubView.
- Settings: **Open projects in** (Overview | Workspace), **Default workspace view**.
- Dopo la creazione progetto, apertura automatica secondo la surface impostata.
- Identità: id `projects-engine`, nome Projects Engine. Attribuzione in `NOTICE` / `LICENSE`.
- **Wizard di creazione progetto** (modale touch-friendly): ID da pattern/contatore (`PRJ-YYYY-###`), nome, governance Semplificato o PRINCE2, autocomplete fuzzy su Cliente e Tipo, multi-select Tecnologie / Team (ruolo opzionale) / **Stakeholder** (progetto, cliente, o entrambi), chip per commesse, giorni assegnati, URL di progetto, `teams_channel_url` con avvio rapido.
- **Entity-as-a-Note** con wikilink `[[Nota]]`, sezione Links nel corpo per Graph View, CRUD per Customer, Team Member, Project Type, Technology, Stakeholder (sync bidirezionale Stakeholder ↔ Customer / Project).
- **Campi personalizzati** (Settings): schemi sulle cinque entità catalogo; tipi text, number, date, select, multi-select, person, checkbox, url; valori in `custom_fields`.
- **Editor task:** sotto-task ricorsivi, dipendenze `blocked_by` / `blocking` (anche cross-project) con cycle detection, time log `{ date, duration, member, note }`, estimate vs actual / remaining mandays.
- **Scheduler DAG:** topological sort, auto-schedule e cascade (durata conservata); milestone di fine stage PRINCE2 come blocchi formali.
- **Undo/Redo** (Command Pattern) su date, dipendenze e status board; scritture solo via `vault.process`.
- **Governance Semplificato:** Backlog → In Progress → Review → Done; board Kanban lean.
- **Governance PRINCE2:** Business Case, Risk Register, Issue & Change Log, Quality Register, Work Packages; Management Stage / Stage Boundary.
- **Kanban DnD:** HTML5 (desktop) e pointer-capture (touch) tra colonne; pulsanti status come fallback mobile.
- **Gantt interattivo:** barre da date/durata, zoom Day/Week/Month, curve SVG per dipendenze, filtro progetto.

#### Architettura e prestazioni (mobile-first)

- Chrome CSS theme-native (`pe-toolbar`, `pe-view-switcher`, `pe-root`); nessun branding dotpm.
- Dominio PE: Entity-as-a-Note, wizard, custom fields, scheduler DAG, `vault.process`, mobile-first.
- `isDesktopOnly: false` — stesso codice su desktop, iOS e Android.
- Scritture atomiche solo con `vault.process` (Obsidian Sync / iCloud).
- Indicizzatore in memoria debounce-ato (default 250 ms).
- Bundle browser (`platform: "browser"`): vietati i builtin Node (`fs`, `path`, `crypto`, …).
- UI: target touch ≥ 44×44 px; modale a pieno schermo sotto i 720 px; tabelle → card/accordion.

#### Vincoli noti

- Scheduling su **giorni calendario UTC**, non calendario lavorativo/festività.
- Undo/Redo a profondità limitata (stack in memoria, default 50 comandi).
- Campi personalizzati del catalogo sulle cinque entità Settings; la nota progetto non ha uno schema custom dedicato oltre i campi nativi.
- `vault.process` richiede un file esistente (create vuoto + process).
- **Gantt:** niente ridimensionamento barre via drag né editing inline delle date (click apre l’editor); zoom a preset Day/Week/Month.
- **Kanban DnD:** su alcuni WebView iOS può servire l’handle dedicato; i pulsanti status restano sempre disponibili come fallback.
- Compatibilità dichiarata da Obsidian 1.5.0+.

---

### English

#### Usability (§7) — Dotpm-parity

- **Spacing / chrome** — toolbar/header/content density closer to obsidian-pm; compact meta/tag chips that do not dominate the view.
- **Time model** — task estimates and time logs in **hours** (fractions OK); project budget in **days**; conversion **1 day = 8 h** (Settings → Hours per day); dual-unit chips on one line (e.g. `5 d · 40 h`).
- **Date/time format** — Settings formats apply to task create/edit, custom fields, tables, Kanban, and Gantt (default DD/MM/YYYY + 24h).
- **Portfolio filters** — combinable **Governance** and **Customer**, touch-friendly.
- **Project status** — configurable palette in Settings (add/rename/reorder/archive); shown on portfolio; editable on Overview and Edit project.
- **Dotpm-like Overview** — glyph, compact meta, metrics, **Edit project** / Open workspace CTAs.
- **Task dashboard** — table with status, priority, assignee, estimate/remaining hours, status/priority filters (not “just a note”).
- Polished forms/chips/pickers (create/edit project and task).

#### Features / usability

- **UX rebase** on the [dotpm/obsidian-pm](https://github.com/dotpm/obsidian-pm) (MIT) navigation model: **Projects (Dashboard) → Overview → Workspace**, with `ViewRouter`, Table/Gantt/Board switcher in one leaf, EmptyState, coherent toolbar.
- **Project Overview**: metrics, linked entities, Teams/URL, Semplificato or PRINCE2 governance (stages/registers).
- **Unified Workspace**: Table (hierarchy), Kanban board (DnD), Gantt (zoom + SVG deps) as SubViews.
- Settings: **Open projects in** (Overview | Workspace), **Default workspace view**.
- After project create, auto-open per the configured surface.
- Identity: id `projects-engine`, name Projects Engine. Attribution in `NOTICE` / `LICENSE`.
- **Project creation wizard** (touch-friendly modal): auto ID from settings pattern/counter (`PRJ-YYYY-###`), name, Semplificato or PRINCE2 governance, fuzzy autocomplete on Customer and Project Type, multi-select Technologies / Team (optional role) / **Stakeholders** (project, customer, or both), work-order chips, assigned days, project URL, and `teams_channel_url` with quick-launch.
- **Entity-as-a-Note** with `[[wikilinks]]`, Links section for Graph View, CRUD for Customer, Team Member, Project Type, Technology, Stakeholder (bidirectional Stakeholder ↔ Customer / Project sync).
- **Custom fields** (Settings): schemas on the five catalogue entities; types text, number, date, select, multi-select, person, checkbox, url; values under `custom_fields`.
- **Task editor:** recursive subtasks, intra- and cross-project `blocked_by` / `blocking` with cycle detection, time logs `{ date, duration, member, note }`, estimate vs actual / remaining mandays.
- **DAG scheduler:** topological sort, auto-schedule and cascade (duration preserved); PRINCE2 end-of-stage milestones as formal blocks.
- **Undo/Redo** (Command Pattern) for dates, dependencies, and board status; writes only through `vault.process`.
- **Semplificato governance:** Backlog → In Progress → Review → Done; lean Kanban board.
- **PRINCE2 governance:** Business Case, Risk Register, Issue & Change Log, Quality Register, Work Packages; Management Stages / Stage Boundaries.
- **Kanban DnD:** HTML5 (desktop) and pointer-capture (touch) across columns; status buttons as mobile fallback.
- **Interactive Gantt:** bars from dates/duration, Day/Week/Month zoom, SVG dependency curves, project filter.

#### Architecture & Performance (Mobile-first)

- Theme-native chrome CSS (`pe-toolbar`, `pe-view-switcher`, `pe-root`); no dotpm branding.
- PE domain: Entity-as-a-Note, wizard, custom fields, DAG scheduler, `vault.process`, mobile-first.
- `isDesktopOnly: false` — one codebase for desktop, iOS, and Android.
- Atomic writes only through `vault.process` (Obsidian Sync / iCloud).
- Debounced in-memory indexer (default 250 ms).
- Browser bundle (`platform: "browser"`): Node builtins (`fs`, `path`, `crypto`, …) banned.
- UI: ≥ 44×44 px touch targets; full-viewport modal below 720 px; dense tables → cards/accordions.

#### Known Constraints

- Scheduling uses **UTC calendar days**, not a working-day / holiday calendar.
- Undo/Redo is depth-limited (in-memory stack, default 50 commands).
- Catalogue custom fields apply to the five Settings entity kinds; the project note has no dedicated custom schema beyond native fields.
- `vault.process` requires an existing file (empty create + process).
- **Gantt:** no bar drag-resize or inline date editing (click opens the editor); zoom is preset-based (Day/Week/Month).
- **Kanban DnD:** some iOS WebViews may require the dedicated handle; status buttons remain available as fallback.
- Declared compatibility is Obsidian 1.5.0+.

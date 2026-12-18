## 0.3.18

- Shift-click a file in the file list (including search results), Recent Notes, or Bookmarks to open its containing folder in FJG Note Navigator Toolbar. On file rows, the context menu also offers **Browse containing folder**.
- A normal click, Cmd/Ctrl click, and existing combined-modifier gestures keep their normal behavior.

## 0.3.17 — Browse the folder from Talk to Vault

- Shift-click a search result or a cited source, or use its **Folder** button, to browse the exact containing folder in FJG Note Navigator Toolbar. A plain click still opens the file or objective card.
- A file selected inside the folder opens through the existing Talk to Vault result pane. Enable and update FJG Note Navigator Toolbar to use this action.

## 0.3.16 — Compact Talk to Vault controls

In Talk to Vault, use **Hide controls** to free chat space without ending the session or hiding the composer. **Show controls** brings back microphone, speech and session actions. **Copy answer** copies the displayed answer with numbered source names and quotes, without opening the sources.

## 0.3.15 — Separate Talk to Vault model settings

- **Find files** and **Answer with sources** now default to gpt-6.3-astra with High reasoning. The previous stock Terra Find files profile upgrades; other custom model choices survive. You can still choose Terra and Model default manually.
- Under **Settings → FJG File Focus → Talk to Vault**, change each model and effort independently. Higher reasoning can refine a lookup using the same tools and scope; it does not add new note or attachment access. Unsupported model/effort choices stop with an error instead of falling back.
- GPT-Live-1, the existing API key, and Answer mode's read-only source validation are unchanged. Verified request payloads with a synthetic HTTP/WebRTC boundary; no live API or microphone test.

## 0.3.14 — Answer with sources

- Add a Talk to Vault mode selector on the desktop chat and mobile presentation. **Find files** is the default and keeps current navigation. **Answer with sources** is read-only and shows a written answer with checked quotes and clickable source notes without opening them automatically.
- Pick the mode before speaking or sending a typed message. End the conversation to switch modes. The microphone and Speak replies controls are unchanged.
- Verified with synthetic note contents and browser fixtures only. These tools read supported text notes; searching for a binary attachment does not inspect its contents.

## 0.3.13 — Mobile More actions tap targets

- Replace the mobile File Focus toolbar’s coordinate-positioned overflow menu with a scrollable dialog and full-width buttons. Desktop and other context menus are unchanged.
- Verify the actual tap dispatch at compact and expanded widths in the mobile browser fixture. Physical Duo verification remains pending.

## 0.3.10 — Folder Navigator next to Home

- Move the existing Open Folder Navigator button directly to the right of Home in the regular folder toolbar.
- Keep the same Folder Navigator command and leave the optimized mobile toolbar unchanged.

## 0.3.7 — Folder Navigator toolbar button

- Add an Open Folder Navigator button to the folder toolbar, using FJG Note Navigator Toolbar.
- Show an actionable notice when the companion plugin or command is unavailable.
- Restore the source for the previously installed local 0.3.7 build.

## 0.3.6

- Show Obsidian .base files, including Universal Dashboard launchers, when supported-file filtering is enabled.

## 0.3.5 — Active-note toolbar toggle

- Added a target button to the folder toolbar that turns **Follow active note** on or off and saves the same setting used by the Settings tab.
- Kept the toolbar and Settings toggle synchronized across open File Focus views.
- Highlighted the toolbar button while following is on and immediately revealed the current note when following is enabled.
- Standardized every folder-toolbar action as an equal-size button with consistent icon dimensions, hover, focus, and active states.
- Preserved the existing mobile stability safeguard by disabling the follow control on mobile.

## 0.3.2 — Audio readiness

Readiness now waits for a live, unmuted microphone, connected WebRTC transport and outgoing audio packet flow. Mobile sessions then allow a conservative 3.5-second warm-up before showing Ready. This mitigates the reported missing opening phrase; packet flow does not prove server recognition, and physical phone confirmation remains pending. End during warm-up closes the started session and cancels readiness.

Validation: automated lifecycle tests cover absent audio flow, mobile warm-up and cancellation; required builds and tests pass.

## 0.3.1 — Voice readiness

Voice panels now distinguish microphone off, connecting, and ready to speak. The Start button displays Connecting while waiting, and the prominent status turns green only after session.started. Playback restrictions cannot prematurely mark the session ready. Startup network latency is unchanged.

Validation: builds and automated checks passed; idle, connecting, ready, and error controls were checked in running Obsidian using simulated UI state transitions. Physical phone audio was not retested.

# Releases

## 0.1.37

- Added a file-pane toolbar button that copies the selected Markdown note's page text without its YAML properties/frontmatter.
- Kept the existing adjacent copy-file-path button as a separate action.
- Added regression coverage for standard frontmatter, BOM/CRLF frontmatter, notes without frontmatter, and frontmatter-only notes.
- Fixed another mobile cold-launch path that could leave the restored File Focus tab blank by explicitly loading Obsidian's deferred workspace view.
- Extended mobile startup recovery checks across 15 seconds so large vault restoration cannot overwrite the first repair attempt.

## 0.1.36

- Fixed the File Focus mobile side panel remaining blank at launch until the open command was run.
- When **Open on Start** is enabled, Mobile performance mode now mounts the reduced, nonrecursive folder tree immediately instead of depending on a later visibility callback.
- Preserved deferred startup behavior when **Open on Start** is disabled, along with collapsed deep branches and batched mobile refreshes.

## 0.1.35

- Fixed File Focus remaining hidden after a full Obsidian Mobile restart even when **Open on Start** was enabled.
- Made **Open on Start** reveal the File Focus sidebar on mobile as well as desktop, independently of the Mobile performance mode toggle.
- Rehydrated hidden File Focus leaves that Obsidian restores as generic deferred views, preventing a blank native sidebar tab even when **Open on Start** is disabled.
- Retried deferred-leaf hydration across the mobile layout-restoration window and when native sidebar selection or layout changes occur.
- Added regression coverage showing that startup attachment and startup reveal follow the same setting.
- Retained the v0.1.34 deferred-tree and reduced-folder rendering safeguards when Mobile performance mode is enabled.

## 0.1.34

- Fixed the blank mobile sidebar that could occur with **Mobile performance mode** enabled when Obsidian restored the File Focus tab without explicitly running the plugin's open command.
- Kept a lightweight deferred File Focus leaf attached during mobile startup and automatically activated the React tree when the sidebar became visible.
- Added a visible **Load folders** fallback when automatic visibility activation is unavailable.
- Recreated stale restored leaves that have not finished binding to the updated plugin instead of leaving an unusable blank tab.
- Prevented restored expanded-folder state from recreating a desktop-sized tree during deferred mobile mounts; performance-mode sessions now start with branches collapsed.
- Preserved desktop behavior and the existing branch-by-branch mobile rendering path.

## 0.1.33

- Added a default-off **Mobile performance mode** setting. When off, the v0.1.32 mobile startup and navigation path remains in place.
- When enabled on mobile, saved-layout restoration and startup no longer mount the File Focus React tree. The view mounts only after a ribbon, command, or integration explicitly opens it.
- Deferred deeper folder-tree construction until a folder branch is expanded. Recursive file listing still occurs only after the relevant folder/file view is requested, and **Expand Folders** remains an explicit full-tree action.
- Debounced and coalesced repeated file-modify refreshes while the mobile panel is open; hidden or closed performance-mode views do not process UI refresh events.
- Strengthened the supported view lifecycle so closing or detaching File Focus unmounts React, removes its window listeners, and clears pending refresh work.
- Changing the setting is immediate on mobile: the current panel closes and can be reopened from the ribbon or command. No restart is required, and desktop behavior is unchanged.
- Added automated coverage for toggle ON/OFF policy, desktop isolation, startup versus explicit-open lifecycle, and refresh queue batching/cleanup.

## 0.1.32

- Restored the File Focus folder-navigation view to the mobile sidebar after the v0.1.31 startup safeguard made it unavailable there.
- Mobile now attaches the view quietly without revealing it or following the active file automatically.
- Preserved normal folder-click navigation on mobile and unchanged automatic startup/following on desktop.

## 0.1.31

- Kept automatic startup and active-note following unchanged on desktop.
- Disabled automatic File Focus sidebar mounting and file-open following on mobile to avoid startup render and memory pressure in large vaults.
- Preserved manual ribbon, command, and explicit file/folder reveal actions on mobile.

## 0.1.30

- Changed **Copy page text to clipboard** to omit the note's YAML properties/frontmatter block.
- The command still copies the live editor body so unsaved page text is included.
- Notes without a properties block continue to copy in full.

## 0.1.29

- Added mobile-toolbar commands for deleting the current file and copying the entire current note to the clipboard.
- The delete command uses the same solid trash icon as the File Focus file-pane toolbar and delegates to Obsidian's native delete action.
- The copy command reads the live editor buffer so unsaved text is included, then confirms when the note is on the clipboard.

## 0.1.28

- Added a public folder-reveal action for integrations such as FJG Task Manager.
- Revealing a folder opens the File Focus sidebar, resets folder focus to the vault root, expands every ancestor, selects the exact folder, and scrolls it into view after React finishes rendering.
- Revealed folders receive a temporary, screen-reader-announced yellow highlight without replacing normal selection.
- Preserved the separate Finder-opening workflow in FJG Task Manager.

## 0.1.27

- Removed the misplaced task Files-location icon from the compact File Focus toolbar.
- The clearly labeled Finder action now lives beside **Open folder** in the authoritative FJG Task Manager task card where the related-file workflow is rendered.

## 0.1.26

- Added an **Open File Location** button immediately beside the file pane's existing folder control on desktop.
- The button follows FJG Task Manager's workspace model instead of the selected item's containing folder: unassigned tasks open their matching `Inbox/Files/<task>` folder, while assigned tasks open `Projects/<project>/Files/<task>`.
- The same task Files destination is resolved when the selected item comes from the task's Tasks, Updates, or Files area.

## 0.1.24

- Added an Inbox Morning Brief ribbon button immediately after the second visible left-ribbon action.
- The sunrise button opens `Artifacts/Inbox Morning Brief/Inbox Morning Brief.html` in Obsidian.

## 0.1.23

- Added automatic active-note following on desktop and mobile.
- File Focus now opens the active note's parent folder, selects the note, and expands its folder path when notes change or the sidebar first loads.
- Added a **Follow active note** setting, enabled by default.

## 0.1.22

- Replaced the File Focus folder-tree toolbar button with a checklist button for FJG Task Manager.
- The button stays between Home and New Folder and opens the native Task Dashboard.

## 0.1.21

- Moved the File Focus folder-tree button between Home and New Folder in the top toolbar.

## 0.1.20

- Added the File Focus folder-tree icon to the top toolbar shown inside the plugin.
- Made the toolbar icon return the lower pane from Recent Notes or Bookmarks to the normal file list.

## 0.1.19

- Added a dedicated FJG File Focus folder-tree icon to Obsidian's ribbon.
- Replaced the unsupported legacy icon name so the ribbon button renders reliably.

## 0.1.18

- Added a top toolbar tags button that opens AI Task Tagger's folder review flow for the selected FJG File Focus folder.

## 0.1.17

- Cached colorful-folder assignments so file and folder rendering no longer repeatedly sorts every root folder.
- Updated folder counts incrementally for file creates, deletes, and moves instead of rescanning the entire vault.
- Kept a full recount for rare folder-structure changes where descendant paths can all change.

## 0.1.16

- Changed the Home button to open the native Vault Control Center plugin instead of the legacy HTML Viewer dashboard file.

## 0.1.15

- Changed the Home button to reuse the existing/current HTML Viewer tab instead of following HTML Viewer's new-tab setting.

## 0.1.14

- Added a Home button to the folder toolbar that opens `Artifacts/Vault Control Center/vault-control-center.html`.
- The Home button uses HTML Viewer when available, with a normal Obsidian file-open fallback.

## 0.1.13

- Strengthened the AI Quick Format prompt for pasted bullet symbols, hanging wrapped lines, and partially formatted notes.
- Replaced the misleading "already looks formatted" notice with a neutral no-change notice when the AI returns unchanged text.

## 0.1.12

- Added a note properties button that refreshes `title`, `location`, and `tags` properties for the active note.
- Automatically adds managed properties to new Markdown notes and refreshes `location` after Markdown files move or rename.
- Refreshes managed properties after the FJG Auto Title toolbar action runs.

## 0.1.11

- Changed Quick Format to use AI Grammar Corrector's configured AI provider, API key, and model for deeper Markdown formatting.
- Preserves frontmatter locally, formats the note body with AI, removes duplicate bullet artifacts, and avoids overwriting if the note changes while formatting runs.

## 0.1.10

- Added a Quick Format current note button between Delete current file and Move current file.
- The formatter preserves note content while adding Markdown headings and bullet points to plain text.

## 0.1.9

- Moved the Delete current file button to the left side of the lower toolbar next to the close/back control.

## 0.1.8

- Added lower toolbar buttons for Obsidian's native Move current file and Delete current file commands.

## 0.1.7

- Published the restored FJG File Focus toolbar build as the latest GitHub version.
- Added Omnisearch and Auto Title toolbar command buttons.
- Added Semantic Graph Builder and copy-path toolbar buttons for selected notes.
- Added the colorful folders setting with parent color carry-through to subfolders and files.
- Changed the new-folder toolbar action to create folders inside the current folder.
- Kept bookmarked folders drilling down inside FJG File Focus instead of opening the stock file explorer.

## 0.1.6

- Matched the approved compact preview for Recent Notes and Bookmarks rows with smaller fixed row text, smaller icons, and shorter row spacing.

## 0.1.5

- Reduced Recent Notes and Bookmarks row text by applying the file tree font-size settings directly to row titles and subtitles.

## 0.1.4

- Added `jpg`, `jpeg`, and `png` to the supported file type filter.

## 0.1.3

- Added a File Pane setting to only show supported document file types.
- Supported extensions are `pdf`, `doc`, `docx`, `rtf`, `txt`, `odt`, `ott`, `pages`, `xls`, `xlsx`, `xlsm`, `xlt`, `xltx`, `csv`, `tsv`, `html`, `htm`, `xhtml`, `mht`, `mhtml`, `md`, `epub`, and `excalidraw`.
- Applied the supported-type filter to file lists, search results, tag searches, and folder counts.

## 0.1.2

- Removed custom `file-open` Recent Notes tracking from the normal note-click path.
- Recent Notes now reads Obsidian's workspace recent-file history on demand, matching the original file tree's no-write behavior during file clicks.

## 0.1.1

- Fixed sidebar refresh churn when opening notes by ignoring `.obsidian` config/plugin writes in the file tree vault watcher.
- Debounced Recent Notes persistence and skipped no-op recent writes when reopening the current top recent file.
- Removed a save side effect from the Recent Notes render path.

## 0.1.0

- Created the standalone `FJG File Focus` plugin from `ozntel/file-tree-alternative`.
- Renamed plugin metadata, view type, local storage keys, and settings labels for the FJG File Focus repo.
- Added Recent Notes and Bookmarks toolbar buttons to the folder toolbar.
- Added sidebar-rendered Recent Notes and Bookmarks panels in place of the popup launcher pattern.
- Added recent-note tracking for Markdown and Canvas files.

## 0.3.4 — 2026-09-22

Add the Universal Dashboard toolbar action for the selected folder. Uses the companion plugin's public opener and reports when the companion is unavailable. Existing live voice and normal navigation are preserved.

Preserve the selected folder/note in voice sessions by using a context field distinct from Obsidian Modal’s internal selection snapshot. Live testing exposed this collision when opening the voice window from a dashboard.

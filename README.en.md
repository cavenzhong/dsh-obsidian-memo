<p align="center">
  <img src="icon.svg" width="52" height="52" alt="">
</p>

<h1 align="center">DSH Obsidian MEMO</h1>

<p align="center"><strong>Keep a useful DSH answer. Bring your notes into the next conversation.</strong></p>

<p align="center">Collect answers, images, and ideas on a sticky-note wall in DeepSeek Harness.<br>Open the same local Markdown files in Obsidian. No import or sync step.</p>

<p align="center">
  <img src="https://img.shields.io/badge/DeepSeek%20Harness-0.2.2%20to%200.4.x-111?style=flat-square" alt="DeepSeek Harness 0.2.2 to 0.4.x">
  <a href="https://www.npmjs.com/package/dsh-obsidian-memo"><img src="https://img.shields.io/npm/v/dsh-obsidian-memo?style=flat-square&amp;color=111" alt="dsh-obsidian-memo on npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-111?style=flat-square" alt="MIT license"></a>
</p>

<p align="center">
  <a href="#install"><ins>Install</ins></a> ·
  <a href="#everyday-use"><ins>Everyday use</ins></a> ·
  <a href="#workspaces"><ins>Workspaces</ins></a> ·
  <a href="#view-modes"><ins>View modes</ins></a> ·
  <a href="#ai-comments-four-perspectives"><ins>AI comments</ins></a> ·
  <a href="#between-chats-and-notes"><ins>Chats ↔ notes</ins></a> ·
  <a href="#faq"><ins>FAQ</ins></a> ·
  <a href="README.md"><ins>简体中文</ins></a>
</p>

## Install

You need **DeepSeek Harness 0.2.2-rc.1 through 0.4.x** and a local Obsidian vault or Markdown folder that Harness can access. No companion plugin in Obsidian is needed.

1. In Harness, go to **Plugins → Add Plugin**, enter `dsh-obsidian-memo`, then install and enable it. For DSH 0.3.x, confirm the plugin version is **0.19.7** or later; for DSH 0.4.x, confirm it is **0.19.8** or later.
2. If DSH asks you to restart, restart once. Then open the sticky notes panel in the sidebar. Under **Settings → Folders**, select your **vault folder** and **default workspace** (Main space). If you do not use Obsidian, choose Folder management.
3. Type a thought in the capture bar at the bottom and press `Enter` to save your first note.

You can also ask an agent to install it:

```text
action: install_bundle
target: dsh-obsidian-memo
```

`dsh-sticky-notes` on npm is a different DSH notes plugin and is unrelated to this one. Updates and uninstalling happen on the Plugins page; uninstalling only removes the plugin registration and never deletes your notes.

[Release notes](https://github.com/cavenzhong/dsh-obsidian-memo/releases)

## Everyday use

![Obsidian MEMO: workspace tabs above the sticky-note wall and the quick capture bar at the bottom](docs/assets/en/cover.png)

### Capture a thought and paste in an image

In the capture bar, press `Enter` to save a title, `Tab` to add a body, or `⌘ / Ctrl + Enter` to submit text and images. Paste or drag in images; they’re compressed to WebP by default.

![The capture bar with a title, a body, and two attached reference images](docs/assets/en/capture.png)

### Browse on the left, work on a note on the right

Each note uses the color of its deepest mounted workspace. Changing a parent workspace does not override a child workspace listed in the workspace bar; changing the child also updates its cards, tag backgrounds, and reader capsules when shown in the parent view. Subfolders without their own workspace inherit the nearest mounted parent color. Workspace tabs themselves keep a clean neutral background. Use the calendar in the header to filter by date. Open a card and pin the reader to browse and check off tasks side by side. Double-click the title or body to edit, and select multiple list items, then press `Cmd/Ctrl+L` to cycle their bullet or task markers in bulk. Opening a card smoothly brings it to the first row of its wall and briefly outlines it for reference. Select **Open in Obsidian** to keep writing there.

![The pinned reader beside the note wall, showing a checklist and an AI comment](docs/assets/en/reader.png)

### Between chats and notes

**0.19.3** connects both sides of the workflow. Save a conversation about a riverside listening route, refine the stops in your notes, then bring the route back to DSH to plan the day.

**From DSH to notes.** Click the note icon below an answer to save that exchange, or use the chat’s **More** menu to keep the whole conversation. Choose a note workspace. The local Markdown file keeps the questions and final answers, not tool logs.

![In Harness, use More actions for the whole chat or the note icon below one answer for that exchange.](docs/assets/en/harness-capture-entries.png)

**From notes to DSH.** Drag a note to **To DeepSeek** at the bottom, release, and choose a format and DSH workspace to place its title and body in a new chat or attach a Markdown copy. For a narrower follow-up, select just the passage you want. Either way, you review the draft before sending. The send format defaults to **Auto**: a title and body of up to 200 non-whitespace characters are copied as text; longer notes use an MD attachment, and attachment drops insert only the file with no extra title text. You can also drop a **single note** directly on the DSH sidebar: a project folder or the top **New session** button (using the current session's project) starts a separate session in that project, while an existing session under a project receives the full text appended to its draft or the MD attachment. Hold `⌘` during a drag to force an attachment, or `⌥` to force full text; the hint above the dragged note changes with the target and modifier keys. Existing drafts are kept, and nothing is sent automatically.

![The dragged note over the highlighted DeepSeek drop target at the bottom of the note wall.](docs/assets/en/harness-drag-send.png)

![Left: choosing where to save the riverside listening route in notes. Right: starting a DSH chat with the route as a Markdown attachment.](docs/assets/en/dsh-connection.png)

### Preserve internal links when moving notes

The **File operation engine** is above the vault picker in **Settings → Folders**. The default, **Obsidian CLI**, lets Obsidian update internal links when DSH moves a note between workspaces, moves archived files, or renames a note. This includes references in vault folders you have not mounted in DSH. Enable the Obsidian **Command line interface** under **Settings → General** and **Automatically update internal links** under **Settings → Files and links**.

If the CLI is unavailable, DSH explains why and does not move the note automatically. You can choose **Folder management** and save the setting if you manage a plain Markdown folder or prefer not to use the CLI. Direct moves do not update references: links can break or start pointing to another note with the same name. Reading, editing note content, and creating notes do not require the CLI. To register an existing or empty folder, select **Open as a vault in Obsidian…**, complete setup in Obsidian, enable link updates, then return and select Recheck.

### Archive notes without deleting them

Drag a card onto **Archive** or use the reader’s archive button. In English, this writes `archived: true` in the original file and hides the note from the wall. Use `⌘Z` to undo. Use **Display mode → Show archived notes** to view or unarchive marked notes. You can change the archive property under **Settings → Notes → Note archiving**. To move files, enable **Advanced archive migration**, choose a destination and folder structure, and save. The move button shows the number of eligible notes. Daily, weekly, and monthly schedules check when you first open the wall each period and ask before moving files.

## Workspaces

The tabs under the header let you switch between folders without changing settings. **Main space** is the **default workspace** and stays first. Click **+** to add another visible folder from the vault, including folders outside the default workspace. You can’t add the vault root, the default workspace itself, or a folder that already has a tab.

A custom tab shows notes in its folder and subfolders by default. The **Include subfolders** toggle affects only the active workspace. Adding a tab doesn’t move any files; removing it leaves the folder and its notes in place.

Select the magnifying glass at the right end of the workspace tab bar to filter notes by title or full body as you type. The count shows “Found X of Y notes.” Dual view remembers each workspace’s search and filters separately. In Zen, the search field opens above the title list.

![The Add workspace menu with search, a new-folder button, and available vault folders](docs/assets/en/workspace-picker.png)

- **Capture:** New notes are saved directly in the selected tab’s folder.
- **Select multiple notes:** Drag a selection box from a blank part of the wall, or `Cmd`-click the cards. Drag a selected card to archive, delete, or move the selection. If you release without a valid target, the cards return instantly. Copy and Send to DeepSeek are available for individual notes.
- **Merge into a new note:** Selecting at least two notes puts the capture bar in merge mode. Use the merge icon on the left to switch back to creating a note. Enter a title or leave it blank to use “Merged notes” and the current time. The new note is saved to the active workspace as a Markdown list with each source body in a blockquote. Source notes are archived by default; select Delete in **Settings → Notes → Source notes after merging** to change this. Press `⌘Z` on the wall to undo the entire merge.
- **Move:** Drag a card onto the destination tab to move its Markdown file. Duplicate filenames get a numeric suffix. Use `⌘Z` to undo the move.
- **Organize tabs:** Drag a custom tab sideways to reorder it. On a touchscreen, press and hold first. Use **…** to see all tabs when they don’t fit. Right-click any tab to choose one of nine paper colors. You can also remove custom tabs and undo the removal within 5 seconds.
- **View side by side:** Choose Dual panes under Display mode → Layout, or press `Cmd+;` to toggle it. Selecting a third workspace replaces only the focused pane. Drag the divider to resize the panes.

![Dragging the riverside listening route card onto the Field Archive workspace highlights the destination and shows the release-to-move hint](docs/assets/en/workspace-move.png)

*In this example, the card is headed to **Field Archive**, a folder outside Main space. The same file move is visible in Obsidian.*

## View modes

Hover over Display mode and choose Memo, Zen, Dual panes, or Fixed right sidebar from the Layout row. Memo is the default, and the active layout icon stays highlighted.

### Dual view

Keep two workspaces side by side: collect ideas on the left and review tasks or reference notes on the right, without repeatedly switching tabs. Add at least one custom workspace, then choose Dual panes in the Layout row, or press `Cmd+;` to toggle it.

![Dual view: Main space and Field Archive side by side, with two highlighted tabs and a shared capture bar](docs/assets/en/workspace-split.png)

- **Switch the focused side:** Click either wall to focus it; choosing a third workspace replaces only that side. The other workspace stays in place, and new notes go to the focused workspace.
- **Browse independently:** Each wall scrolls and loads more notes independently. Drag the divider to resize them, or double-click it to restore equal widths; the view state and width ratio are saved locally for this vault.
- **Use the keyboard:** Hold `Cmd` to see the first nine tabs’ `⌘1–⌘9` shortcuts. These shortcuts do not interrupt text entry. Turning dual view off keeps the focused workspace.

### Zen mode

Select the leaf in the Layout row. Zen shows a title list on the left and a reading and editing pane on the right. The divider can be adjusted temporarily and resets the next time Zen opens. Choose another layout to exit Zen.

### Fixed right sidebar

This layout keeps the wall and reading pane side by side. The pin in the reader locks the current note independently of the layout. Opening or creating another note leaves the locked note and its unsaved edits in place.

## AI comments: Four perspectives

No need to paste a note into chat. Open it and pick an emoji in the comments panel. AI leaves a comment from that perspective at the end of the original note, where you can also read it in Obsidian. With no comments yet, the section stays collapsed, but the emoji buttons are still available.

| Perspective | When to use it |
| --- | --- |
| 😈 **Devil’s take** (毒舌) | Use sharp humor to call out what you’re missing. |
| ✨ **Another angle** (另一面) | Get unstuck with an angle you hadn’t considered. |
| 🧭 **Practical next step** (落地) | Find one concrete step and a way to tell if it worked. |
| 😇 **Honest encouragement** (真心话) | See what you’re already doing right and find an easy place to start. |

![One note’s comments panel with four emoji presets and two example comments: Devil’s take and Practical next step](docs/assets/en/ai-comments.png)

*Two takes on the same audio-postcard idea: keep it simple, or test a rough version with three listeners.*

Customize the four presets under **Settings → AI**. AI comments use the DSH default model unless you choose another model under **Settings → AI → AI comment model**. To use a different model for one note, open the note and choose its model under **Current note** in the same settings section.

## FAQ

**How do I change the interface language?** Go to **Settings → Manage & about → Interface language** and choose Follow Harness (default), 简体中文, or English. The change takes effect immediately in this client and does not change your notes or AI prompts.

**Missing the sidebar entry, or seeing an empty wall?** Make sure the plugin is enabled and restart DSH if it asks you to — the desktop app usually needs one restart before the sidebar entry appears. If the wall is empty, check for `.md` files in the selected workspace and try turning off the date filter. If notes in Main space are in subfolders, enable **Include subfolders**. To show a folder outside Main space, add it with **+**.

**Do I need a separate AI key? What if generation fails?** No. Comments use the Harness default model. If generation fails, check your model setup and use the panel message to decide whether to retry or adjust the output budget.

**Do updates or uninstalling touch my notes?** Updates follow the npm version on the Plugins page; uninstalling only removes the plugin registration, and your notes and images stay in the vault.

**Which systems are supported?** Developed and verified on macOS. The path and “Open in Obsidian” code also covers Windows and Linux but is untested there. There’s no mobile-specific layout; it’s desktop-first.

**Are my notes uploaded?** Notes and images stay in the local vault. The plugin has no telemetry. Only when you request an AI comment is the selected note content sent to your configured model provider.

**What if I delete a note by accident?** With the wall focused, use `⌘Z` to undo or `⌘⇧Z` to redo. Creation, edits, moves, archiving, and deletion share a five-step history, even after the notification disappears. Memo keeps hidden, temporary backups outside the vault’s `.trash` for the current Host session. Text fields keep their own undo. In CLI mode, notes are deleted only through Obsidian CLI, with no fallback to direct deletion.

**Do workspaces sync across devices?** No. Tabs, single/dual-view state, and pane widths are local view preferences for this Harness profile (keyed by vault path); they are not written to the vault or the settings JSON. Re-add them on another device or after clearing app data; your notes are unaffected.

---

[Release notes](https://github.com/cavenzhong/dsh-obsidian-memo/releases) · [Report an issue](https://github.com/cavenzhong/dsh-obsidian-memo/issues) · [MIT license](LICENSE)

<sub>The Projects feature will return after a redesign.</sub>

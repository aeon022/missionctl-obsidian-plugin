# missionctl for Obsidian

Your terminal tools, live in Obsidian — plus local AI and study tools. Companion plugin to the [missionctl](https://missionctl.sh) CLI suite. **Runs on your machine by default** – cloud AI only if you choose it.

## Features

**Dashboard** (ribbon `>_` / “Open dashboard”) — your day in two columns, refreshed every 10 minutes:
- **To do** (`taskctl`): today and overdue, tick tasks off right there, quick add (“Milk tomorrow”, “Report 12.1.”), day progress bar.
- **Focus** (`timectl`): ▶ on a task starts the timer and writing mode; the running timer sits on top with a stop button.
- **Inquiries & deadlines** (`missionctl inquiries`): open requests from mail with the dates they ask for, free or booked in your calendar; one click makes a task and a reply draft (never sent).
- **Today & tomorrow** (`calctl`) with a ✎ button that creates a meeting note, **mail** with **→ task** (`mailctl`), **habits** to check off (`habctl`), **scheduled posts** (`postctl`), **writing progress** for a paper (words today, total, daily goal to the due date, 14-day sparkline) and your own **countdowns**.
- **Briefing** writes the daily note, **Debrief** adds what you did, the time you tracked and your habits to it.

Each section appears only if its CLI is installed. Mail access needs *Full Disk Access* for Obsidian (System Settings → Privacy & Security); without it, inquiries show “no mail access” and the rest keeps working.

**Writing mode** — closes the side panels for a narrow column and can switch to its own colour scheme of the [missionctl theme](https://github.com/aeon022/missionctl-obsidian-theme) (e.g. Washi, Zen, Paper).

**Daily note** — `Daily/YYYY-MM-DD.md` with today's events, open tasks as checkboxes, posts, unread count and a Notes section. If the note already exists (yours, Daily Notes, Periodic Notes), the briefing goes into a marked block below the frontmatter and is replaced there next time; nothing else in the note changes.

**Project log & weekly review** — append dated entries (`- 16.11.2026: …`) to any log file (e.g. `stage.md`, every `stage.md` in a projects folder is found automatically). The weekly review collects the week's entries and daily notes and adds a short summary by your local AI.

**Tasks out** — send all open `- [ ]` items of a note to Reminders (via `taskctl`), after a confirmation dialog.

**Local AI** (Ollama, default `mistral:latest`) — summarise, rewrite in plain language (CEFR A2), turn a note into an email draft (saved as a draft via `mailctl`, never sent). Works on the selection or the whole note. No text leaves your computer.

**Optional cloud AI** — instead of Ollama: OpenRouter (one account for Claude, Gemini, GPT …, **sign in with your browser**, no key to copy), Claude (Anthropic), Gemini (Google) or OpenAI with an API key (“Get key” opens the provider's page). The text is then sent to that provider. For texts that look like interviews, transcripts or minutes the plugin asks first and offers to run locally with Ollama. The weekly review always stays local.

**Study** (Zotero / CSL-JSON)
- *Insert citation* — search your library, add a page: `(Smith, 2020, p. 12)` or `[@key, p. 12]`.
- *Quote from PDF selection* — select text in a PDF in Obsidian → `“…” (Smith, 2020, p. 12)` in your note; the source is remembered per PDF.
- *Insert full reference* — formatted by pandoc + citeproc with your CSL style (e.g. APA 7).
- *Source check* — compares in-text citations with the reference list (also across `![[embedded chapters]]`) and lists what's cited but missing, and what's listed but never cited.
- Live from Zotero when it runs with Better BibTeX, otherwise from a CSL-JSON auto-export file.

**Templates & status bar** — built-in templates (meeting, project, literature note; German set when Obsidian runs in German) plus your own template folder. Status bar: words · version · updated · status from the frontmatter.

English and German interface (follows Obsidian's language).

## Install

- **With the suite:** `missionctl obsidian install` puts the plugin and the theme into every vault Obsidian knows (`--vault PATH` for one). Settings you already have are kept; enable it under *Settings → Community plugins*.
- **BRAT:** add `aeon022/missionctl-obsidian-plugin` in the BRAT plugin.
- **Manually:** copy `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/aeon022/missionctl-obsidian-plugin/releases/latest) to `<vault>/.obsidian/plugins/missionctl/`.

## Requirements

Desktop only (macOS tested). Optional, each feature works on its own:
- missionctl CLIs (`taskctl`, `calctl`, `mailctl`, `postctl`, `timectl`, `habctl`, `missionctl`) — https://missionctl.sh
- [Ollama](https://ollama.com) with a model, e.g. `ollama pull mistral`
- [pandoc](https://pandoc.org) for formatted references
- [Zotero 7](https://www.zotero.org) + [Better BibTeX](https://retorque.github.io/zotero-better-bibtex/)

## Privacy

No telemetry, no accounts. By default network access only to `localhost` (Ollama on port 11434, Zotero on 23119). If you pick a cloud AI provider, the selected text goes to that provider (openrouter.ai, api.anthropic.com, generativelanguage.googleapis.com or api.openai.com); browser sign-in for OpenRouter uses a one-time callback on `localhost`. Access keys are stored unencrypted in the plugin's `data.json` inside your vault – don't share a vault that contains a key. The plugin runs the CLIs listed above on your computer; it reads their output and only writes when you trigger an action (task, draft, log entry, note).

## Development

```bash
node test.js          # unit tests, no Obsidian needed
node test.js --live   # also queries installed CLIs, pandoc and Ollama (read-only)
python3 tools/embed-templates.py   # after editing templates/<lang>/*.md
```

## License

MIT © 2026 Gerwin Weiher

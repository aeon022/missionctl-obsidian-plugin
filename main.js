// missionctl for Obsidian — dashboard for the missionctl CLI suite, daily note, quick tasks, project log,
// weekly review, local AI (Ollama), study tools (Zotero / CSL-JSON, citations, source check), templates, status bar.
// Runs locally by default: CLIs on this machine, Ollama and Zotero on localhost. No telemetry. Optional cloud AI (OpenRouter, Claude, Gemini, OpenAI) only when chosen in settings.
const { Plugin, ItemView, Notice, Modal, Setting, PluginSettingTab, SuggestModal, FuzzySuggestModal, MarkdownView, MarkdownRenderer, Component,
  requestUrl, normalizePath } = require("obsidian");
const { execFile } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");

const HOME = os.homedir();
const BIN_DIRS = [`${HOME}/.local/bin`, "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"];
const ENV = { ...process.env, PATH: [...BIN_DIRS, process.env.PATH || ""].join(":") };
const VIEW = "missionctl-dashboard";

// ---------- i18n (English default, German if Obsidian runs in German) ----------
const STR = {
  en: {
    loading: "loading …", refresh: "refresh", daily: "Daily note", none: "none", nothingDue: "nothing due",
    unreachable: "unavailable", events: "Events today & tomorrow", tasks: "Tasks today & overdue", mails: "Unread mail",
    posts: "Scheduled posts (7 days)", today: "today", tomorrow: "tomorrow", allDay: "all day", toTask: "→ task",
    taskDone: "✓ task", taskCreated: "Task created (Reminders).", dailyTitle: "Daily note",
    secEvents: "Events", secTasks: "Tasks (today and overdue)", secPosts: "Posts today", secMail: "Mail", secNotes: "Notes",
    unread: n => `${n} unread`, due: d => `due ${d}`, building: "Building daily note …",
    aiWorking: m => `AI (${m}) is working …`, aiFail: "Is Ollama running? (ollama serve)", noText: "No text.",
    insertBelow: "Insert below selection", replaceSel: "Replace selection", copy: "Copy", copied: "Copied.", noSel: "No selection.",
    to: "To", cc: "CC", account: "Account (mailctl)", saveDraft: "Save as draft in Mail", needSubject: "Subject line and recipient required.",
    draftSaved: "Draft saved in Mail (not sent).", pickTemplate: "Choose a template …", desktopOnly: "Desktop only.",
    logPick: "Project log: choose file", logPrompt: (n, d) => `Entry for ${n} (date ${d} is added)`, logged: n => `Added to ${n}`,
    reviewWorking: "Weekly review: AI is summarising …", reviewTitle: (w, a, b) => `Weekly review W${w} (${a} – ${b})`,
    reviewSummary: "Summary (local AI — please check)", reviewLog: "Project log this week", reviewNone: "_(no entries)_",
    noLib: f => `No library: Zotero is not running and ${f || "no CSL-JSON file is set"}`, searchSrc: (s, n) => `Search sources … (${s}, ${n})`,
    pages: "Page(s) — leave empty if none", pdfPage: "Page in the book (PDF page pre-filled)", markPdf: "Select text in a PDF opened in Obsidian first.",
    noTarget: "No note to insert into — click into a note once, then back into the PDF.", inserted: n => `Quote inserted into “${n}”`,
    openMain: "Open the main file of the paper.", noRefs: "No “References”/“Literaturverzeichnis” heading found.",
    checkTitle: n => `Source check: ${n}`, citedCount: (a, b) => `**${a}** sources cited in the text, **${b}** in the reference list.`,
    missing: "Cited but not in the reference list", uncited: "In the reference list but not cited", ok: "none ✓",
    checkNote: "Matched by first author + year. Citations in captions/tables count; please double-check hits.",
    tasksOut: n => `${n} tasks to Reminders`, create: "Create", tasksCreated: n => `${n} tasks created.`, noTasks: "No open tasks (- [ ] …) in this note.",
    ok_: "OK", words: n => `${n} words`, st: d => `as of ${d}`,
    dbDone: "Done", dbTime: "Time", dbHabits: "Habits", nothing: "nothing", wrote: (a, b) => `Written: ${a} words (total ${b})`,
    mtParticipants: "Participants", mtDiscussed: "Discussed", mtDecisions: "Decisions", mtTasks: "Tasks", mtTag: "meeting", meeting: "Meeting",
    syncing: "syncing …", briefing: "Briefing", debrief: "Debrief", briefingTip: "Daily note with events, tasks, posts and mail", debriefTip: "Write the end-of-day summary into the daily note",
    summary: (dl, ev, due, iq) => { const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`; return [dl === null ? "" : pl(dl, "deadline"), pl(ev, "event"), `${due} due`, iq === null ? "" : pl(iq, "inquiry").replace(/ys$/, "ies")].filter(Boolean).join(" · "); },
    deadlines: "Deadlines", inquiries: "Inquiries", noneOpen: "none open", free: "free", busy: "booked", interested: n => `${n} interested`,
    noMailAccess: "no mail access", noMailAccessTip: "Allow Obsidian in System Settings → Privacy & Security → Full Disk Access, then restart Obsidian.",
    taskDraft: "Task + draft", created: "✓ created", exists: "already a task", createdNotice: draft => `Task created${draft ? " and draft saved in Mail (not sent)" : ""}.`, existsNotice: "There is already a task for this.",
    todo: "To do", todayN: n => `Today (${n})`, overdueN: n => `Overdue (${n})`, less: "less", more: n => `+ ${n} more`, doneTitle: t => `Done: ${t}`,
    focusTip: "Focus: track time and writing mode", focusOn: t => `Focus: ${t}`, stop: "■ stop", quickPh: "New task … (end with “tomorrow” or “12.1.”)", quickLabel: "New task", taskAdded: "Task created.",
    allDone: "All done. Lift-off.", writing: "Writing", wTotal: "total", w14: "14 days", wToday: (n, goal) => `${n} words${goal ? ` · daily goal ${goal}` : ""}`,
    wAll: (n, goal, left) => `${n}${goal ? ` of ${goal}` : ""}${left !== undefined ? ` · ${left} days left` : ""}`,
    evHead: "Today & tomorrow", noEvents: "no events", allDayShort: "all day", meetingTip: "Meeting note", dlNone: "none in 14 days", daysN: n => `${n} days`,
    allRead: "all read", noPosts: "none scheduled", postsN: n => `${n} ${n === 1 ? "post" : "posts"}`, postsHead: "Posts, 7 days", noneH: "none",
  },
  de: {
    loading: "lädt …", refresh: "aktualisieren", daily: "Tagesnotiz", none: "keine", nothingDue: "nichts fällig",
    unreachable: "nicht erreichbar", events: "Termine heute & morgen", tasks: "Aufgaben heute & überfällig", mails: "Mails ungelesen",
    posts: "Geplante Posts (7 Tage)", today: "heute", tomorrow: "morgen", allDay: "ganztägig", toTask: "→ Aufgabe",
    taskDone: "✓ Aufgabe", taskCreated: "Aufgabe angelegt (Erinnerungen).", dailyTitle: "Tagesnotiz",
    secEvents: "Termine", secTasks: "Aufgaben (heute und überfällig)", secPosts: "Posts heute", secMail: "Mails", secNotes: "Notizen",
    unread: n => `${n} ungelesen`, due: d => `fällig ${d}`, building: "Tagesnotiz wird gebaut …",
    aiWorking: m => `KI (${m}) arbeitet …`, aiFail: "Läuft Ollama? (ollama serve)", noText: "Kein Text.",
    insertBelow: "Unter Auswahl einfügen", replaceSel: "Auswahl ersetzen", copy: "Kopieren", copied: "Kopiert.", noSel: "Keine Auswahl.",
    to: "An", cc: "CC", account: "Konto (mailctl)", saveDraft: "Als Entwurf in Apple Mail", needSubject: "Betreff-Zeile und Empfänger nötig.",
    draftSaved: "Entwurf in Apple Mail gespeichert (nicht gesendet).", pickTemplate: "Vorlage wählen …", desktopOnly: "Nur in der Desktop-App.",
    logPick: "Projekt-Log: Datei wählen", logPrompt: (n, d) => `Eintrag für ${n} (Datum ${d} wird ergänzt)`, logged: n => `Eingetragen in ${n}`,
    reviewWorking: "Wochenrückblick: KI fasst zusammen …", reviewTitle: (w, a, b) => `Wochenrückblick KW ${w} (${a} – ${b})`,
    reviewSummary: "Kurzfassung (lokale KI – gegenlesen)", reviewLog: "Projekt-Log der Woche", reviewNone: "_(keine Einträge)_",
    noLib: f => `Keine Bibliothek: Zotero ist nicht offen und ${f || "keine CSL-JSON-Datei eingestellt"}`, searchSrc: (s, n) => `Quelle suchen … (${s}, ${n})`,
    pages: "Seite(n) – leer lassen, wenn keine", pdfPage: "Seite im Buch (PDF-Seite vorbelegt)", markPdf: "Im PDF (in Obsidian geöffnet) zuerst Text markieren.",
    noTarget: "Keine Notiz zum Einfügen offen – Notiz einmal anklicken, dann wieder ins PDF.", inserted: n => `Zitat eingefügt in „${n}“`,
    openMain: "Hauptdatei der Arbeit öffnen.", noRefs: "Kein Abschnitt „Literaturverzeichnis“/„References“ gefunden.",
    checkTitle: n => `Quellen-Check: ${n}`, citedCount: (a, b) => `**${a}** Quellen im Text zitiert, **${b}** im Literaturverzeichnis.`,
    missing: "Zitiert, aber nicht im Literaturverzeichnis", uncited: "Im Literaturverzeichnis, aber nicht zitiert", ok: "keine ✓",
    checkNote: "Abgleich über erste:n Autor:in + Jahr. Zitate in Bildunterschriften/Tabellen zählen mit; Treffer kurz gegenprüfen.",
    tasksOut: n => `${n} Aufgaben an Erinnerungen`, create: "Anlegen", tasksCreated: n => `${n} Aufgaben angelegt.`, noTasks: "Keine offenen Aufgaben (- [ ] …) in dieser Notiz.",
    ok_: "OK", words: n => `${n} Wörter`, st: d => `Stand ${d}`,
    dbDone: "Erledigt", dbTime: "Zeit", dbHabits: "Gewohnheiten", nothing: "nichts", wrote: (a, b) => `Geschrieben: ${a} Wörter (Stand ${b})`,
    mtParticipants: "Teilnehmende", mtDiscussed: "Besprochen", mtDecisions: "Beschlüsse", mtTasks: "Aufgaben", mtTag: "besprechung", meeting: "Besprechung",
    syncing: "synchronisiert …", briefing: "Briefing", debrief: "Debrief", briefingTip: "Tagesnotiz mit Terminen, Aufgaben, Posts und Mails", debriefTip: "Tagesabschluss in die Tagesnotiz schreiben",
    summary: (dl, ev, due, iq) => { const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`; return [dl === null ? "" : pl(dl, "Frist", "Fristen"), pl(ev, "Termin", "Termine"), `${due} fällig`, iq === null ? "" : pl(iq, "Anfrage", "Anfragen")].filter(Boolean).join(" · "); },
    deadlines: "Fristen", inquiries: "Anfragen", noneOpen: "keine offen", free: "frei", busy: "belegt", interested: n => `${n} Interessenten`,
    noMailAccess: "kein Mail-Zugriff", noMailAccessTip: "Obsidian unter Systemeinstellungen → Datenschutz & Sicherheit → Festplattenvollzugriff erlauben, dann Obsidian neu starten.",
    taskDraft: "Aufgabe + Entwurf", created: "✓ angelegt", exists: "gibt es schon", createdNotice: draft => `Aufgabe angelegt${draft ? " und Entwurf in Apple Mail gespeichert (nicht gesendet)" : ""}.`, existsNotice: "Dafür gibt es schon eine Aufgabe.",
    todo: "Zu tun", todayN: n => `Heute (${n})`, overdueN: n => `Überfällig (${n})`, less: "weniger", more: n => `+ ${n} weitere`, doneTitle: t => `Erledigt: ${t}`,
    focusTip: "Fokus: Zeit messen und Schreibmodus", focusOn: t => `Fokus: ${t}`, stop: "■ stopp", quickPh: "Neue Aufgabe … (am Ende „morgen“ oder „12.1.“ möglich)", quickLabel: "Neue Aufgabe", taskAdded: "Aufgabe angelegt.",
    allDone: "Alles erledigt. Abheben.", writing: "Schreiben", wTotal: "gesamt", w14: "14 Tage", wToday: (n, goal) => `${n} Wörter${goal ? ` · Tagesziel ${goal}` : ""}`,
    wAll: (n, goal, left) => `${n}${goal ? ` von ${goal}` : ""}${left !== undefined ? ` · noch ${left} Tage` : ""}`,
    evHead: "Heute & morgen", noEvents: "keine Termine", allDayShort: "ganzt.", meetingTip: "Besprechungsnotiz", dlNone: "keine in 14 Tagen", daysN: n => `${n} Tage`,
    allRead: "alles gelesen", noPosts: "keine geplant", postsN: n => `${n} ${n === 1 ? "Post" : "Posts"}`, postsHead: "Posts, 7 Tage", noneH: "keine",
  },
};
const LANG = (() => { try { return (window.localStorage.getItem("language") || "en").startsWith("de") ? "de" : "en"; } catch { return "en"; } })();
const T = STR[LANG];
const loc = LANG === "de" ? "de-AT" : "en-GB";

const DEFAULTS = {
  ollamaUrl: "http://localhost:11434", model: "mistral:latest",
  postProfile: "", dailyFolder: "Daily", openOnStart: false, refreshMin: 10,
  mailCc: "", mailAccount: "", mailSignature: "",
  bibFile: "", cslFile: "", citeStyle: "apa", pdfKeys: {},
  logFiles: "", projectsDir: "", templateFolder: "", reviewFolder: LANG === "de" ? "Wochenrückblick" : "Weekly review", taskList: "",
  eventCalendar: "", countdowns: "", writeFolder: "", writeGoal: 0, writeDue: "", writeLog: {}, focusScheme: "", statusNext: true,
  meetingFolder: LANG === "de" ? "Besprechungen" : "Meetings",
};

// <templates>
const BUILTIN_TEMPLATES = {
 "de": {
  "Besprechung": "---\ntitle: \"{{title}}\"\ndate: {{date}}\nstatus: Entwurf\ntags: [besprechung]\n---\n\n**Teilnehmende:** \n**Tagesordnung:**\n1. \n\n## Notizen\n\n\n## Beschlüsse\n- \n\n## Aufgaben\n- [ ] Wer: Was (bis wann)\n",
  "Interview": "---\ntitle: \"{{title}}\"\nversion: 0.1\nstand: {{date}}\nstatus: Arbeitstitel\ntags: [interview]\n---\n\n**Für:** \n**Thema:** \n**Interviewpartner:** \n\n## Frage 1\n\n\n## Frage 2\n\n\n## Offen / prüfen\n- \n",
  "Literaturnotiz": "---\ntitle: \"{{title}}\"\ncitekey: \ndate: {{date}}\ntags: [literatur]\n---\n\n**Quelle:** (mit „Studium: Literaturangabe einfügen“ einsetzen)\n\n## Kernaussagen\n- \n\n## Zitate\n> \n\n## Eigene Gedanken\n\n\n## Verwenden in\n- \n",
  "Projekt": "---\ntitle: \"{{title}}\"\nversion: 0.1\nstand: {{date}}\nstatus: Arbeitstitel\ntags: [projekt]\n---\n\n## Ziel\n\n\n## Stand\n- \n\n## Nächste Schritte\n- [ ] \n\n## Quellen / Links\n- \n\n## Offen / Entscheidungen\n- \n"
 },
 "en": {
  "Literature note": "---\ntitle: \"{{title}}\"\ncitekey: \ndate: {{date}}\ntags: [literature]\n---\n\n**Source:** (insert with “Study: insert full reference”)\n\n## Key ideas\n- \n\n## Quotes\n> \n\n## My thoughts\n\n\n## Use in\n- \n",
  "Meeting": "---\ntitle: \"{{title}}\"\ndate: {{date}}\nstatus: draft\ntags: [meeting]\n---\n\n**Participants:** \n**Agenda:**\n1. \n\n## Notes\n\n\n## Decisions\n- \n\n## Tasks\n- [ ] Who: What (by when)\n",
  "Project": "---\ntitle: \"{{title}}\"\nversion: 0.1\nupdated: {{date}}\nstatus: draft\ntags: [project]\n---\n\n## Goal\n\n\n## Status\n- \n\n## Next steps\n- [ ] \n\n## Sources / links\n- \n\n## Open questions / decisions\n- \n"
 }
};
// </templates>

// ---------- helpers ----------
const which = cmd => BIN_DIRS.some(d => fs.existsSync(path.join(d, cmd)));
function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const c = execFile(cmd, args, { env: ENV, timeout: 60000, maxBuffer: 20 << 20 }, (err, out, errOut) =>
      err ? reject(new Error((errOut || out || err.message).trim().split("\n").slice(-2).join(" "))) : resolve(out));
    c.stdin && c.stdin.end();
  });
}
const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hm = s => { const d = new Date(s); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const dm = s => { const d = new Date(s); return LANG === "de" ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.` : `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`; };
const dmy = d => LANG === "de" ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}` : ymd(d);
const stripFm = t => t.replace(/^---\n[\s\S]*?\n---\n?/, "");
const words = t => (stripFm(t).replace(/```[\s\S]*?```/g, " ").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
let VAULT = ""; // gesetzt in onload: relative Pfade gelten ab Vault-Ordner (Paket zum Weitergeben)
const expand = p => { p = (p || "").trim().replace(/^~/, HOME); return p && VAULT && !path.isAbsolute(p) ? path.join(VAULT, p) : p; };

// ---------- dashboard helpers ----------
const plain = t => String(t || "").replace(/\s+/g, " ").trim().replace(/[\\\[<`#%]/g, "\\$&");
// model output (fed with other people's titles) as a plain bullet list: no embeds, links, tags or HTML
const safeList = t => String(t || "").split("\n").map(l => plain(l.replace(/^\s*[-*]\s+/, ""))).filter(Boolean).map(l => `- ${l}`).join("\n");
// taskctl add with every option before "--", so a title from a note or mail is never read as an option
const addArgs = (title, notes, list, url) => ["add", "--notes", notes, ...(list ? ["--list", list] : []), ...(url ? ["--url", url] : []), "--", title];
// CLI output of the wrong shape becomes a rejected source instead of a crashed dashboard
const list = v => { if (!Array.isArray(v)) throw new Error("unexpected output"); return v; };
const object = v => { if (!v || typeof v !== "object") throw new Error("unexpected output"); return v; };
// "R/W50.md" → "R/W50 (2).md" … while the path is taken
function freePath(exists, p) {
  for (let i = 2, q = p; ; q = p.replace(/\.md$/, ` (${i++}).md`)) if (!exists(q)) return q;
}
// "--" keeps titles/subjects that start with "-" from being read as options
const doneArgs = t => ["done", ...(t.list ? ["--list", t.list] : []), "--", t.title];
const startArgs = t => ["start", ...(t.list ? ["--project", t.list] : []), "--", t.title];
const inquiryArgs = (q, s) => ["mailtask", "--open", "--draft", "--cal", s.eventCalendar || "",
  ...(s.mailAccount ? ["--account", s.mailAccount] : []), ...(q.address ? ["--from", q.address] : []), "--", q.subject];
// "Milk tomorrow" / "Report 12.1." → due date from the last word, otherwise today (so it shows on the dashboard)
function quickArgs(text, now, list) {
  let title = text.trim(), due = ymd(now);
  const m = title.match(/^(.*\S)\s+(today|tomorrow|heute|morgen|(\d{1,2})\.(\d{1,2})\.(\d{4})?)$/i);
  if (m) {
    const w = m[2].toLowerCase();
    let d = w === "morgen" || w === "tomorrow" ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) : now;
    if (m[3]) {
      d = new Date(+(m[5] || now.getFullYear()), m[4] - 1, +m[3]);
      if (!m[5] && ymd(d) < ymd(now)) d.setFullYear(d.getFullYear() + 1);
    }
    if (!m[3] || (d.getDate() === +m[3] && d.getMonth() === m[4] - 1)) { title = m[1]; due = ymd(d); }
  }
  return ["add", "--due", due, ...(list ? ["--list", list] : []), "--", title];
}
// lines "2027-01-15 Exam" → [{days, name}], past dates drop out
function countdowns(text, now) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return (text || "").split("\n").flatMap(l => {
    const m = l.trim().match(/^(\d{4})-(\d\d)-(\d\d)\s+(.+)$/);
    if (!m) return [];
    const days = Math.round((Date.UTC(+m[1], m[2] - 1, +m[3]) - today) / 864e5);
    return days < 0 ? [] : [{ days, name: m[4] }];
  }).sort((a, b) => a.days - b.days);
}
const bar = (done, total) => { const n = total ? Math.round(done / total * 10) : 0; return `[${"█".repeat(n)}${"░".repeat(10 - n)}] ${done}/${total}`; };
const clock = s => `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
// word count per day: {day: {start, end}}, keeps 60 days
function logWords(log, today, total) {
  const before = Object.keys(log).filter(d => d < today).sort();
  const start = log[today]?.start ?? (before.length ? log[before[before.length - 1]].end : total);
  return Object.fromEntries([...before.slice(-59).map(d => [d, log[d]]), [today, { start, end: total }]]);
}
function progress(log, total, goal, due, now) {
  const days = Object.keys(log).sort().slice(-14).map(d => log[d].end - log[d].start), max = Math.max(1, ...days);
  const left = due ? countdowns(`${due} x`, now)[0]?.days : undefined;
  return { total, goal, today: log[ymd(now)] ? total - log[ymd(now)].start : 0, left,
    perDay: goal && left !== undefined ? Math.ceil(Math.max(0, goal - total) / Math.max(1, left)) : undefined,
    spark: days.map(n => "▁▂▃▄▅▆▇█"[Math.max(0, Math.round(n / max * 7))]).join("") };
}
const fileName = t => String(t || "").replace(/[\x00-\x1f\\/:*?"<>|#^\[\]\s]+/g, " ").trim().replace(/^\.+/, "").slice(0, 80).trim() || T.meeting;
function meetingNote(e) {
  const day = e.start_time.slice(0, 10), people = [e.attendees || []].flat().flatMap(a => String(typeof a === "string" ? a : a?.name || a?.email || "").split(/[,;]/)).map(plain).filter(Boolean);
  return [`---`, `date: ${day}`, `tags: [${T.mtTag}]`, `---`, `# ${plain(e.title)}`, ``,
    `${dmy(new Date(`${day}T12:00:00`))}${e.all_day ? "" : `, ${hm(e.start_time)}–${hm(e.end_time)}`}${e.location ? ` · ${plain(e.location)}` : ""}`, ``,
    `## ${T.mtParticipants}`, ...(people.length ? people.map(p => `- ${p}`) : ["- "]), ``, `## ${T.mtDiscussed}`, ``, ``, `## ${T.mtDecisions}`, `- `, ``, `## ${T.mtTasks}`, `- [ ] `, ``].join("\n");
}
const dur = s => `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)} h`;
const CLOSE_START = "<!-- debrief:start -->", CLOSE_END = "<!-- debrief:end -->";
// done/time/habit are allSettled results: one dead source must not swallow the rest
function closing(done, time, habit, wrote, now) {
  const L = [CLOSE_START, `## ▲ Debrief · ${hm(now)}`];
  const part = (title, r, line) => { if (r) L.push(``, `### ${title}`, ...(!ok(r) ? [`- (${T.unreachable})`] : r.value.length ? r.value.map(line) : [`- ${T.nothing}`])); };
  part(T.dbDone, done, t => `- ${plain(t.title)}`);
  part(`${T.dbTime}${ok(time) && time.value.length ? ` (${dur(time.value.reduce((n, e) => n + (e.duration_seconds || 0), 0))})` : ""}`, time, e => `- ${dur(e.duration_seconds || 0)} ${plain(e.task)}`);
  part(T.dbHabits, habit, h => `- ${h.checked_today ? "●" : "○"} ${plain(h.name)}`);
  if (wrote) L.push(``, T.wrote(wrote.today, wrote.total));
  return [...L, CLOSE_END].join("\n");
}
// replaces the block from last time, everything else in the note stays
// (the last complete block counts: a start whose end was deleted is left alone, never used to cut text)
function putClosing(note, block) {
  const b = note.lastIndexOf(CLOSE_END), a = b >= 0 ? note.lastIndexOf(CLOSE_START, b) : -1;
  return a >= 0 && b >= 0 ? note.slice(0, a) + block + note.slice(b + CLOSE_END.length) : `${note.replace(/\n*$/, "")}\n\n${block}\n`;
}
const BRIEF_START = "<!-- briefing:start -->", BRIEF_END = "<!-- briefing:end -->";
// briefing into an existing note: replaces the last briefing, else goes right after the frontmatter; nothing else changes
function putBriefing(note, body) {
  const block = `${BRIEF_START}\n${body.replace(/\n*$/, "")}\n${BRIEF_END}`;
  const b = note.lastIndexOf(BRIEF_END), a = b >= 0 ? note.lastIndexOf(BRIEF_START, b) : -1;
  if (a >= 0 && b >= 0) return note.slice(0, a) + block + note.slice(b + BRIEF_END.length);
  const fm = note.match(/^---\n[\s\S]*?\n---\n/), at = fm ? fm[0].length : 0;
  return `${note.slice(0, at)}${block}\n\n${note.slice(at)}`;
}
// colour scheme = class "mc-<name>" on body (set by Style Settings / Style Manager). Swaps it, returns the undo.
const SCHEMES = /^mc-(?!focus$)[a-z-]+$/;
function swapScheme(list, name) {
  const want = String(name || "").trim().toLowerCase().replace(/\s+/g, "-");
  if (!/^[a-z-]+$/.test(want)) return () => {};
  const old = [...list].filter(c => SCHEMES.test(c));
  if (old.length) list.remove(...old);
  list.add(`mc-${want}`);
  return () => { list.remove(`mc-${want}`); if (old.length) list.add(...old); };
}
function statusLine(evs, tm, now) {
  const parts = [], short = v => { const t = String(v || ""); return t.length > 32 ? `${t.slice(0, 31)}…` : t; };
  if (tm?.running) parts.push(`▶ ${dur(Math.max(0, Math.floor((now - Date.parse(tm.started_at)) / 1000)))} ${short(String(tm.task || ""))}`);
  const e = (evs || []).find(x => !x.all_day && Date.parse(x.end_time) > now);
  if (e) parts.push(`${e.start_time.startsWith(ymd(new Date(now))) ? "" : `${T.tomorrow} `}${hm(e.start_time)} ${short(e.title)}`);
  return parts.join("  ·  ");
}

// ---------- data sources (each optional: missing CLI → section hidden) ----------
const SOURCES = {
  t: { cli: "taskctl", load: async () => list(object(JSON.parse(await run("taskctl", ["today", "--json"]))).data || []) },
  e: { cli: "calctl", load: async (s, now) => list(object(JSON.parse(await run("calctl", ["list", "--from", ymd(now), "--to", ymd(new Date(now.getTime() + 864e5)), "--format", "json"]))).data || [])
    .sort((a, b) => a.start_time.localeCompare(b.start_time)) },
  m: { cli: "mailctl", load: async () => list(JSON.parse(await run("mailctl", ["inbox", "--unread", "--count", "50", "--json"])) || []) },
  p: { cli: "postctl", load: async s => {
    const args = [...(s.postProfile ? ["--profile", s.postProfile] : []), "list", "--status", "scheduled", "--format", "json"], until = Date.now() + 7 * 864e5;
    return list(object(JSON.parse(await run("postctl", args))).posts || []).filter(p => p.scheduled_at && Date.parse(p.scheduled_at) <= until)
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  } },
  q: { cli: "missionctl", load: async s => object(JSON.parse(await run("missionctl", ["inquiries", ...(s.eventCalendar ? ["--cal", s.eventCalendar] : [])]))) },
  tm: { cli: "timectl", load: async () => object(JSON.parse(await run("timectl", ["status", "--json"]))) },
  h: { cli: "habctl", load: async () => list(object(JSON.parse(await run("habctl", ["today", "--json"]))).data || []) },
  done: { cli: "taskctl", load: async (s, now) => list(object(JSON.parse(await run("taskctl", ["list", "--all", "--json"]))).data || []).filter(t => (t.completed_at || "").startsWith(ymd(now))) },
  log: { cli: "timectl", load: async (s, now) => list(object(JSON.parse(await run("timectl", ["log", "--days", "2", "--json"]))).entries || []).filter(e => e.started_at.startsWith(ymd(now))) },
};
async function gather(s, has = which, keys = Object.keys(SOURCES)) {
  const now = new Date(), d = { now };
  await Promise.all(keys.map(async k => {
    const src = SOURCES[k];
    if (!has(src.cli)) { d[k] = null; return; }
    try { d[k] = { status: "fulfilled", value: await src.load(s, now) }; } catch (e) { d[k] = { status: "rejected", reason: e }; }
  }));
  return d;
}
// pull fresh data into the CLIs' local caches; one sync at a time, errors are reported, not thrown
let syncing;
function sync(has = which) {
  const tools = ["taskctl", "calctl", "mailctl"].filter(has);
  return syncing ||= Promise.allSettled(tools.map(t => run(t, ["sync"])))
    .then(rs => rs.flatMap((r, i) => r.status === "rejected" ? [`${tools[i]} sync: ${r.reason.message}`] : []))
    .finally(() => { syncing = null; });
}
// mailctl reads Mail's database: without Full Disk Access for Obsidian the read is refused
const inquiryState = err => /full disk|permitted|denied/i.test(String(err)) ? "noAccess" : "unreachable";
// writing progress: files of the paper, without cover, lists, appendix
const SKIP = /total|cover|title page|declaration|contents|references|bibliography|appendix|abstract|preface|gesamt|deckblatt|eidesstatt|inhaltsverzeichnis|literaturverzeichnis|anhang|vorwort/i;
const written = t => words(t.replace(/<!--[\s\S]*?-->|%%[\s\S]*?%%/g, " "));
const ok = r => r && r.status === "fulfilled";

// briefing sections; titles and places come from other people's calendars and mail, so they are defused
function briefingBody(d) {
  const today = ymd(d.now), L = [];
  if (d.e) { L.push(`## ${T.secEvents}`);
    if (ok(d.e)) { const ev = d.e.value.filter(x => x.start_time.startsWith(today));
      L.push(...(ev.length ? ev.map(x => `- ${x.all_day ? T.allDay : `${hm(x.start_time)}–${hm(x.end_time)}`} ${plain(x.title)}${x.location ? ` (${plain(x.location)})` : ""}`) : [`- ${T.none}`])); }
    else L.push(`- (${T.unreachable})`); L.push(""); }
  if (d.t) { L.push(`## ${T.secTasks}`);
    if (ok(d.t)) L.push(...(d.t.value.length ? d.t.value.map(x => `- [ ] ${plain(x.title)}${x.due_date ? ` (${T.due(dm(x.due_date))})` : ""}`) : [`- ${T.none}`]));
    else L.push(`- (${T.unreachable})`); L.push(""); }
  if (d.p && ok(d.p)) { const ps = d.p.value.filter(x => x.scheduled_at.startsWith(today));
    L.push(`## ${T.secPosts}`, ...(ps.length ? ps.map(x => `- ${hm(x.scheduled_at)} ${plain(x.platform)}: ${plain(x.title || x.id)}`) : [`- ${T.none}`]), ""); }
  if (d.m) L.push(`## ${T.secMail}`, ok(d.m) ? `- ${T.unread(d.m.value.length)}` : `- (${T.unreachable})`, "");
  return L.join("\n");
}
function dailyMarkdown(d) {
  const day = d.now.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return putBriefing(`---\ndate: ${ymd(d.now)}\ntags: [daily]\n---\n# ${day}\n\n## ${T.secNotes}\n\n`, briefingBody(d))
    .replace(/(---\n)(<!-- briefing:start -->[\s\S]*?<!-- briefing:end -->\n\n)(# .*\n\n)/, "$1$3$2");
}

// ---------- project log + weekly review ----------
function logFiles(s) {
  const list = s.logFiles.split("\n").map(expand).filter(Boolean), pd = expand(s.projectsDir);
  if (pd && fs.existsSync(pd)) for (const d of fs.readdirSync(pd)) { const f = path.join(pd, d, "stage.md"); if (fs.existsSync(f)) list.push(f); }
  return [...new Set(list)].filter(f => fs.existsSync(f));
}
const logLabel = f => f.replace(HOME + "/", "~/");
function appendLog(file, text, d = new Date()) {
  fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace(/\n*$/, "\n") + `- ${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}: ${text.trim()}\n`);
}
function logWeek(files, days = 7, now = new Date()) {
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1), out = [];
  for (const f of files) for (const line of fs.readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^- (\d{2})\.(\d{2})\.(\d{4})|^- (\d{4})-(\d{2})-(\d{2})/); if (!m) continue;
    const d = m[1] ? new Date(+m[3], +m[2] - 1, +m[1]) : new Date(+m[4], +m[5] - 1, +m[6]);
    if (d >= from && d <= now) out.push({ file: logLabel(f), date: d, line: line.slice(2) });
  }
  return out.sort((a, b) => a.date - b.date);
}
function isoWeek(d) { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); }
const openTasks = md => [...md.matchAll(/^\s*- \[ \] (.+)$/gm)].map(m => m[1].trim());

// ---------- local AI ----------
const PROMPTS = {
  summary: { name: { en: "AI: Summarise (bullet points)", de: "KI: Zusammenfassen (Stichpunkte)" },
    p: "Summarise the following text in 3 to 6 bullet points, in the same language as the text. Output only the Markdown list, no introduction. Do not add anything that is not in the text." },
  simple: { name: { en: "AI: Rewrite in plain language", de: "KI: In Einfache Sprache umschreiben" },
    p: "Rewrite the following text in plain language (CEFR level A2), in the same language as the text: short sentences, one idea per sentence, avoid or briefly explain jargon, keep facts, numbers and names unchanged, add nothing. Output only the rewritten text." },
  mail: { name: { en: "AI: Email draft from note", de: "KI: Mail-Entwurf aus Notiz" },
    p: "Write a friendly, concise email based on the following note, in the same language as the note. First line exactly: 'Subject: …' (in German notes: 'Betreff: …'). Then an empty line and the body. Do not invent facts, dates or commitments." },
};
async function ollama(s, prompt, text) {
  const r = await requestUrl({ url: `${s.ollamaUrl}/api/generate`, method: "POST", contentType: "application/json", throw: false,
    body: JSON.stringify({ model: s.model, prompt: `${prompt}\n\n---\n${text}`, stream: false, options: { temperature: 0.3 } }) });
  if (r.status !== 200) throw new Error(`Ollama ${r.status}: ${r.text.slice(0, 200)}`);
  return r.json.response.trim().replace(/^```(?:markdown|md)?\n([\s\S]*?)\n```$/, "$1").trim();
}

// ---------- AI providers: local (Ollama) or cloud (OpenRouter, Claude, Gemini, OpenAI) ----------
// Ollama bleibt Standard. Cloud-Anbieter bekommen den Text auf ihre Server; Schlüssel liegen unverschlüsselt in data.json des Vaults.
const AI = {
  ollama:     { label: "Ollama (lokal)", cloud: false },
  openrouter: { label: "OpenRouter (Claude, Gemini, GPT …)", cloud: true, base: "https://openrouter.ai/api/v1", model: "anthropic/claude-opus-5.5", keyUrl: "https://openrouter.ai/settings/keys" },
  anthropic:  { label: "Claude (Anthropic)", cloud: true, model: "claude-opus-5-5", keyUrl: "https://platform.claude.com/settings/keys" },
  gemini:     { label: "Gemini (Google)", cloud: true, base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-flash-latest", keyUrl: "https://aistudio.google.com/apikey" },
  openai:     { label: "OpenAI (ChatGPT)", cloud: true, base: "https://api.openai.com/v1", model: "", keyUrl: "https://platform.openai.com/api-keys" },
};
const aiProv = s => AI[s.aiProvider] ? s.aiProvider : "ollama";
const aiModel = s => { const p = aiProv(s); return p === "ollama" ? s.model : ((s.aiModels || {})[p] || AI[p].model); };
const aiLabel = s => { const p = aiProv(s); return p === "ollama" ? `${s.model}, ${LANG === "de" ? "lokal" : "local"}` : `${aiModel(s)}, ${AI[p].label.split(" (")[0]} – Cloud`; };
// Interviews, Transkripte, Protokolle: Personendaten – vor dem Senden an einen Server nachfragen
function looksSensitive(text, file, app) {
  const where = `${file?.path || ""} ${(file && app?.metadataCache?.getFileCache(file)?.frontmatter?.tags) || ""}`;
  if (/interview|transkript|transcript|protokoll|minutes|beratung|klient|patient|gutachten|beurteilung|betreuung|studierende|prüfung|pruefung|assessment|grading/i.test(where)) return true;
  return (text.match(/^\s*(?:\*\*)?(?:I|B\d*|IP\d*|Interviewer(?:in)?|Befragte[r]?|Interviewee|Sprecher(?:in)?\s*\d+|Speaker\s*\d+)(?:\*\*)?\s*:/gim) || []).length >= 3;
}
// Reine Request-Bauer (testbar ohne Netz)
function aiRequest(s, prompt, text) {
  const p = aiProv(s), model = aiModel(s), key = (s.aiKeys || {})[p] || "";
  if (p !== "ollama" && !key) throw new Error(LANG === "de" ? `Kein Zugang für ${AI[p].label}: Einstellungen → missionctl → KI.` : `No access for ${AI[p].label}: Settings → missionctl → AI.`);
  if (p !== "ollama" && !model) throw new Error(LANG === "de" ? "Kein Modell gewählt (Einstellungen → KI → Modelle laden)." : "No model selected (Settings → AI → Load models).");
  if (p === "ollama") return { url: `${s.ollamaUrl}/api/generate`, headers: {}, body: { model, prompt: `${prompt}\n\n---\n${text}`, stream: false, options: { temperature: 0.3 } } };
  if (p === "anthropic") {
    // Raw HTTP über Obsidians requestUrl (Plugin ohne Build/SDK). Fallback-Modell bei Ablehnung nur für Modelle, die es unterstützen.
    const fb = /^claude-(opus-5|fable-5|sonnet-5-5)/.test(model);
    return { url: "https://api.anthropic.com/v1/messages",
      headers: { "x-api-key": key, "anthropic-version": "2026-10-21", ...(fb ? { "anthropic-beta": "server-side-fallback-2026-07-01" } : {}) },
      body: { model, max_tokens: 16000, ...(fb ? { fallbacks: "default" } : {}), system: prompt, messages: [{ role: "user", content: text }] } };
  }
  return { url: `${AI[p].base}/chat/completions`, headers: { Authorization: `Bearer ${key}`, ...(p === "openrouter" ? { "HTTP-Referer": "https://missionctl.sh", "X-Title": "missionctl for Obsidian" } : {}) },
    body: { model, messages: [{ role: "system", content: prompt }, { role: "user", content: text }] } };
}
function aiParse(p, j) {
  if (p === "ollama") return j.response;
  if (p === "anthropic") {
    if (j.stop_reason === "refusal") throw new Error(LANG === "de" ? "Claude hat die Anfrage abgelehnt." : "Claude declined the request.");
    return (j.content || []).filter(b => b.type === "text").map(b => b.text).join("");
  }
  return j.choices?.[0]?.message?.content || "";
}
async function aiCall(s, prompt, text) {
  const p = aiProv(s), q = aiRequest(s, prompt, text);
  const r = await requestUrl({ url: q.url, method: "POST", contentType: "application/json", headers: q.headers, body: JSON.stringify(q.body), throw: false });
  if (r.status !== 200) throw new Error(`${AI[p].label} ${r.status}: ${(r.text || "").slice(0, 200)}`);
  return aiParse(p, r.json).trim().replace(/^```(?:markdown|md)?\n([\s\S]*?)\n```$/, "$1").trim();
}
async function aiModels(s, p) {
  const key = (s.aiKeys || {})[p] || "";
  if (p === "anthropic") { const r = await requestUrl({ url: "https://api.anthropic.com/v1/models?limit=100", headers: { "x-api-key": key, "anthropic-version": "2026-10-21" }, throw: false }); return (r.json?.data || []).map(m => m.id); }
  const r = await requestUrl({ url: `${AI[p].base}/models`, headers: p === "openrouter" ? {} : { Authorization: `Bearer ${key}` }, throw: false });
  return (r.json?.data || []).map(m => String(m.id).replace(/^models\//, "")).filter(id => !/:batch$/.test(id));
}
// OpenRouter: Anmeldung im Browser (OAuth PKCE, Rückruf an localhost) – kein Schlüssel kopieren nötig
function openRouterLogin() {
  const http = require("http"), crypto = require("crypto");
  const verifier = crypto.randomBytes(32).toString("base64url"), challenge = crypto.createHash("sha256").update(verifier).digest("base64url"), state = crypto.randomBytes(12).toString("hex");
  return new Promise((resolve, reject) => {
    const srv = http.createServer(async (req, res) => {
      const u = new URL(req.url, "http://127.0.0.1"); if (u.pathname !== "/callback") { res.writeHead(404); return res.end(); }
      const done = (ok, msg) => { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); res.end(`<meta charset="utf-8"><body style="font:16px system-ui;padding:3em"><h2>${ok ? "✓" : "✗"} ${msg}</h2><p>${LANG === "de" ? "Du kannst dieses Fenster schließen und zu Obsidian zurückkehren." : "You can close this window and return to Obsidian."}</p>`); clearTimeout(t); srv.close(); };
      if (u.searchParams.get("state") !== state || !u.searchParams.get("code")) { done(false, LANG === "de" ? "Anmeldung abgebrochen" : "Sign-in cancelled"); return reject(new Error("cancelled")); }
      try {
        const r = await requestUrl({ url: "https://openrouter.ai/api/v1/auth/keys", method: "POST", contentType: "application/json", throw: false,
          body: JSON.stringify({ code: u.searchParams.get("code"), code_verifier: verifier, code_challenge_method: "S256" }) });
        if (r.status !== 200 || !r.json?.key) throw new Error(`OpenRouter ${r.status}`);
        done(true, LANG === "de" ? "Mit OpenRouter verbunden" : "Connected to OpenRouter"); resolve(r.json.key);
      } catch (e) { done(false, e.message); reject(e); }
    });
    const t = setTimeout(() => { srv.close(); reject(new Error(LANG === "de" ? "Zeit abgelaufen (5 Min.)" : "Timed out (5 min)")); }, 5 * 60e3);
    srv.listen(0, "127.0.0.1", () => {
      const cb = `http://localhost:${srv.address().port}/callback`;
      window.open(`https://openrouter.ai/auth?callback_url=${encodeURIComponent(cb)}&code_challenge=${challenge}&code_challenge_method=S256&state=${state}&key_label=missionctl%20Obsidian`);
    });
  });
}
class SensitiveModal extends Modal {
  constructor(app, s, resolve) { super(app); Object.assign(this, { s, resolve }); }
  onOpen() {
    const de = LANG === "de", p = AI[aiProv(this.s)].label; this.titleEl.setText(de ? "Personenbezogene Daten?" : "Personal data?");
    this.contentEl.createEl("p", { text: de ? `Dieser Text sieht nach Interview, Transkript oder Protokoll aus. Mit ${p} geht er an die Server des Anbieters. Für Transkripte und Personendaten empfehlen wir die lokale KI (Ollama) – dann bleibt alles auf diesem Rechner.`
      : `This looks like an interview, transcript or minutes. With ${p} it is sent to the provider's servers. For transcripts and personal data we recommend local AI (Ollama) – everything stays on this computer.` });
    const row = new Setting(this.contentEl), pick = v => { this.choice = v; this.close(); };
    row.addButton(b => b.setButtonText(de ? "Lokal mit Ollama" : "Local with Ollama").setCta().onClick(() => pick("local")));
    row.addButton(b => b.setButtonText(de ? "Trotzdem senden" : "Send anyway").setWarning().onClick(() => pick("cloud")));
    row.addButton(b => b.setButtonText(de ? "Abbrechen" : "Cancel").onClick(() => pick(null)));
  }
  onClose() { this.contentEl.empty(); this.resolve(this.choice ?? null); }
}
// Einstellungen „KI“ – von beiden Settings-Tabs genutzt
function aiSettings(containerEl, s, save, redraw, app) {
  const de = LANG === "de";
  new Setting(containerEl).setName(de ? "KI" : "AI").setHeading();
  containerEl.createEl("p", { cls: "setting-item-description", text: de
    ? "Standard ist die lokale KI (Ollama): Der Text verlässt den Rechner nicht. Cloud-Anbieter sind oft besser und schneller, bekommen den Text aber auf ihre Server – für Interviews, Transkripte und Personendaten Ollama verwenden (bei solchen Texten fragt das Plugin vorher nach). Zugangsschlüssel liegen unverschlüsselt in den Plugin-Einstellungen dieses Vaults; Vault mit Schlüssel nicht weitergeben."
    : "Default is local AI (Ollama): the text never leaves this computer. Cloud providers are often better and faster but receive the text on their servers – use Ollama for interviews, transcripts and personal data (the plugin asks first for such texts). Access keys are stored unencrypted in this vault's plugin settings; don't share a vault containing a key." });
  new Setting(containerEl).setName(de ? "Anbieter" : "Provider").addDropdown(d => { for (const [k, v] of Object.entries(AI)) d.addOption(k, v.label); d.setValue(aiProv(s)).onChange(v => { s.aiProvider = v; save(); redraw(); }); });
  const p = aiProv(s);
  if (p === "ollama") {
    new Setting(containerEl).setName(de ? "Modell" : "Model").setDesc("z. B. mistral:latest · ollama.com").addText(t => t.setValue(s.model).onChange(v => { s.model = v.trim(); save(); }));
    new Setting(containerEl).setName("Ollama URL").addText(t => t.setValue(s.ollamaUrl).onChange(v => { s.ollamaUrl = v.trim(); save(); }));
    return;
  }
  s.aiKeys ||= {}; s.aiModels ||= {};
  const has = !!s.aiKeys[p];
  if (p === "openrouter") new Setting(containerEl).setName(de ? "Anmeldung" : "Sign in")
    .setDesc(has ? (de ? "✓ verbunden. Ein Konto für Claude, Gemini, GPT u. v. m.; Guthaben auf openrouter.ai aufladen." : "✓ connected. One account for Claude, Gemini, GPT and more; top up credit on openrouter.ai.")
                 : (de ? "Im Browser anmelden – kein Schlüssel kopieren nötig. Ein Konto für Claude, Gemini, GPT u. v. m." : "Sign in in the browser – no key to copy. One account for Claude, Gemini, GPT and more."))
    .addButton(b => b.setButtonText(has ? (de ? "Neu anmelden" : "Sign in again") : (de ? "Im Browser anmelden" : "Sign in with browser")).setCta().onClick(async () => {
      try { s.aiKeys.openrouter = await openRouterLogin(); await save(); new Notice(de ? "OpenRouter verbunden." : "OpenRouter connected."); redraw(); } catch (e) { new Notice(e.message, 8000); } }))
    .addExtraButton(b => b.setIcon("log-out").setTooltip(de ? "Abmelden" : "Sign out").onClick(async () => { delete s.aiKeys.openrouter; await save(); redraw(); }));
  else new Setting(containerEl).setName(de ? "Zugangsschlüssel (API-Key)" : "API key")
    .setDesc(de ? "„Schlüssel holen“ öffnet die Seite des Anbieters im Browser: anmelden, Schlüssel erstellen, hier einfügen. Abgerechnet wird nach Nutzung über das API-Konto (nicht über ein Abo wie Claude Pro / ChatGPT Plus)."
               : "“Get key” opens the provider's page: sign in, create a key, paste it here. Billed per use via the API account (not a subscription like Claude Pro / ChatGPT Plus).")
    .addText(t => { t.inputEl.type = "password"; t.setPlaceholder(has ? "••••••••" : "").onChange(v => { s.aiKeys[p] = v.trim(); save(); }); })
    .addButton(b => b.setButtonText(de ? "Schlüssel holen" : "Get key").onClick(() => window.open(AI[p].keyUrl)));
  const ms = new Setting(containerEl).setName(de ? "Modell" : "Model").setDesc(de ? `Standard: ${AI[p].model || "–"}` : `Default: ${AI[p].model || "–"}`)
    .addText(t => t.setPlaceholder(AI[p].model).setValue(s.aiModels[p] || "").onChange(v => { s.aiModels[p] = v.trim(); save(); }));
  ms.addButton(b => b.setButtonText(de ? "Modelle laden" : "Load models").onClick(async () => {
    try { const ids = await aiModels(s, p); if (!ids.length) throw new Error(de ? "Keine Modelle (Zugang prüfen)." : "No models (check access).");
      new (class extends FuzzySuggestModal { getItems() { return ids; } getItemText(i) { return i; } onChooseItem(i) { s.aiModels[p] = i; save(); redraw(); } })(app).open();
    } catch (e) { new Notice(e.message, 8000); } }));
}

// ---------- study: citations, references, source check ----------
// ein Wort (Bindestrich erlaubt), davor nur Namenszusätze – sonst würde „Wie Vahs (2020)“ als Name „Wie Vahs“ gelesen
const NAME = "(?:(?:von|van|de|der|den|du|da|di|le|la|ten|ter) )?[A-ZÄÖÜ][\\p{L}'’-]+";
const YEAR = "(?:19|20)\\d\\d[a-z]?|o\\. ?J\\.|n\\.d\\.";
const ETAL = "(?:et al\\.|u\\. ?a\\.)", AND = "(?:&|und|and)";
const norm = s => s.normalize("NFC").toLowerCase();
function inTextCitations(text) {
  const out = new Set(), add = (n, y) => out.add(`${norm(n)}|${y.replace(/\s/g, "")}`), body = text.replace(/<!--[\s\S]*?-->/g, "");
  for (const m of body.matchAll(new RegExp(`\\(([^()]*?(?:${YEAR})[^()]*)\\)`, "gu")))
    for (const part of m[1].split(";")) { const mm = part.match(new RegExp(`(${NAME})(?:,? ${ETAL}|,? ${AND} ${NAME})?,? (${YEAR})`, "u")); if (mm) add(mm[1], mm[2]); }
  for (const m of body.matchAll(new RegExp(`(${NAME})(?: ${ETAL}| ${AND} ${NAME})? \\((${YEAR})`, "gu"))) add(m[1], m[2]);
  return out;
}
function referenceEntries(text) {
  const out = new Map();
  for (const line of text.replace(/<!--[\s\S]*?-->/g, "").split("\n")) {
    // Person („Muster, M. (2023)“) oder Institution als Autor („Musterinstitut. (2025)“, letztes Wort zählt wie im Text)
    const m = line.match(new RegExp(`^\\s*(?:[-*] )?(${NAME}), [\\s\\S]*?\\((${YEAR})[^)]*\\)`, "u"))
      || line.match(new RegExp(`^\\s*(?:[-*] )?(?:[^,(]*? )?(${NAME})\\.\\s*\\((${YEAR})[^)]*\\)`, "u"));
    if (m) out.set(`${norm(m[1])}|${m[2].replace(/\s/g, "")}`, line.trim().slice(0, 140));
  }
  return out;
}
function checkSources(bodyText, refText) {
  const cited = inTextCitations(bodyText), refs = referenceEntries(refText);
  return { cited, refs, missing: [...cited].filter(k => !refs.has(k)).sort(), uncited: [...refs.keys()].filter(k => !cited.has(k)).sort() };
}
const cslYear = i => i.issued?.["date-parts"]?.[0]?.[0] || i.issued?.literal || (LANG === "de" ? "o. J." : "n.d.");
const cslAuthors = i => (i.author || i.editor || []).map(a => a.family || a.literal || "").filter(Boolean);
function apaShort(i) {
  const a = cslAuthors(i), y = cslYear(i);
  const n = a.length === 0 ? (i.title || "Anon.").split(" ").slice(0, 3).join(" ") : a.length === 1 ? a[0] : a.length === 2 ? `${a[0]} & ${a[1]}` : `${a[0]} et al.`;
  return { n, y };
}
function citation(s, item, page) {
  const pg = page ? `, ${LANG === "de" ? "S." : "p."} ${page}` : "";
  if (s.citeStyle === "pandoc") return `[@${item.id}${pg}]`;
  const { n, y } = apaShort(item); return `(${n}, ${y}${pg})`;
}
async function loadLibrary(s) {
  try {
    const r = await requestUrl({ url: "http://127.0.0.1:23119/better-bibtex/json-rpc", method: "POST", contentType: "application/json", throw: false,
      body: JSON.stringify({ jsonrpc: "2.0", method: "item.search", params: [""], id: 1 }) });
    if (r.status === 200 && Array.isArray(r.json?.result) && r.json.result.length) { // Better BibTeX: Schlüssel steht in „citation-key“; Einträge ohne Schlüssel sind Anhänge/Exporte, keine Quellen
        const items = r.json.result.map(i => ({ ...i, id: i["citation-key"] || i.citekey || i.citationKey })).filter(i => i.id);
        if (items.length) return { source: "Zotero", items };
      }
  } catch (e) { /* Zotero not running */ }
  // mehrere Orte möglich (mit | getrennt), der erste vorhandene gilt – z. B. macOS- und Linux-Pfad derselben Dropbox
  const f = (s.bibFile || "").split("|").map(expand).find(x => x && fs.existsSync(x)) || "";
  if (!f || !fs.existsSync(f)) throw new Error(T.noLib(s.bibFile));
  // Datei oder Ordner (z. B. ein Better-BibTeX-Export pro Modul): alle .json zusammenführen, doppelte Schlüssel einmal
  const files = fs.statSync(f).isDirectory() ? fs.readdirSync(f).filter(x => x.endsWith(".json")).map(x => path.join(f, x)) : [f];
  const seen = new Map(); for (const x of files) for (const i of JSON.parse(fs.readFileSync(x, "utf8"))) if (!seen.has(i.id)) seen.set(i.id, i);
  return { source: path.basename(f), items: [...seen.values()] };
}
async function fullReference(s, item) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mc-cite-"));
  try {
    fs.writeFileSync(path.join(dir, "b.json"), JSON.stringify([{ ...item, id: "ref" }])); // Schlüssel wie „…2020;2019;“ (unsauberes Jahr in Zotero) bricht nocite
    fs.writeFileSync(path.join(dir, "n.md"), `---\nnocite: '@ref'\nlang: ${LANG === "de" ? "de-AT" : "en-US"}\n---\n`);
    const args = [path.join(dir, "n.md"), "--citeproc", "--bibliography", path.join(dir, "b.json"), "-t", "markdown-citations", "--wrap=none"];
    const csl = (s.cslFile || "").split("|").map(expand).find(x => x && fs.existsSync(x)); if (csl) args.push("--csl", csl);
    return (await run("pandoc", args)).replace(/^:::.*$/gm, "").replace(/\\\n/g, "").trim();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
async function expandNote(app, file, depth = 0) {
  let t = await app.vault.cachedRead(file);
  if (depth > 3) return t;
  for (const m of [...t.matchAll(/!\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g)]) {
    const f = app.metadataCache.getFirstLinkpathDest(m[1], file.path);
    if (f && f.extension === "md") t = t.replace(m[0], await expandNote(app, f, depth + 1));
  }
  return t;
}

// ---------- UI ----------
class Dashboard extends ItemView {
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; }
  getViewType() { return VIEW; } getDisplayText() { return "missionctl"; } getIcon() { return "terminal-square"; }
  async onOpen() {
    this.render(null);
    this.registerInterval(window.setInterval(() => this.refresh(), Math.max(1, this.plugin.settings.refreshMin) * 60000));
    this.registerInterval(window.setInterval(() => this.tick(), 1000));
    this.refresh();
  }
  async refresh() {
    const s = this.plugin.settings, keys = Object.keys(SOURCES).filter(k => k !== "log"), w = await this.plugin.writing().catch(() => null);
    this.render({ ...await gather(s, which, keys), w, syncing: true }); // show the cache right away
    const errors = await sync();
    this.render({ ...await gather(s, which, keys), w, errors });
    this.plugin.updateNext();
  }
  section(root, title, count, cls) {
    const s = root.createDiv({ cls: `mc-section ${cls}` }), h = s.createDiv({ cls: "mc-head" }); h.createSpan({ text: title });
    if (count !== undefined) h.createSpan({ cls: "mc-count", text: String(count) });
    return s.createEl("ul");
  }
  // nothing there (or unreadable): one line instead of an empty card
  quiet(root, title, text, cls, detail) {
    const h = root.createDiv({ cls: `mc-section mc-quiet ${cls}` }).createDiv({ cls: "mc-head" });
    h.createSpan({ text: title }); const n = h.createSpan({ cls: "mc-note", text }); if (detail) n.title = detail;
  }
  block(root, title, cls, result, items, none) {
    if (!ok(result)) return this.quiet(root, title, T.unreachable, cls, String(result.reason?.message || result.reason));
    if (!items.length) return this.quiet(root, title, none, cls);
    return this.section(root, title, items.length, cls);
  }
  item(ul, left, text, cls) { const li = ul.createEl("li", { cls }); li.createSpan({ cls: "mc-time", text: left }); li.createSpan({ cls: "mc-text", text }); return li; }
  task(ul, x, late) {
    const li = ul.createEl("li", { cls: late ? "mc-late" : "" });
    const box = li.createEl("input", { type: "checkbox", cls: "mc-check" });
    box.setAttribute("aria-label", T.doneTitle(x.title)); box.onchange = () => this.complete(x, box);
    li.createSpan({ cls: "mc-date", text: late ? dm(x.due_date) : T.today }); li.createSpan({ cls: "mc-text", text: x.title });
    if (which("timectl")) {
      const go = li.createEl("button", { cls: "mc-play", text: "▶" });
      go.setAttribute("aria-label", T.focusOn(x.title)); go.title = T.focusTip; go.onclick = () => this.focusOn(x);
    }
  }
  tick() { if (this.clockEl && this.since) this.clockEl.setText(`▶ ${clock(Math.max(0, Math.floor((Date.now() - this.since) / 1000)))}`); }
  async focusOn(task) {
    try {
      await run("timectl", startArgs(task));
      if (!document.body.classList.contains("mc-focus")) { this.plugin.focusMode(); this.focused = true; }
      await this.refresh();
    } catch (e) { new Notice(`timectl: ${e.message}`, 10000); }
  }
  async focusOff() {
    try {
      await run("timectl", ["stop"]);
      if (this.focused && document.body.classList.contains("mc-focus")) this.plugin.focusMode();
      this.focused = false; await this.refresh();
    } catch (e) { new Notice(`timectl: ${e.message}`, 10000); }
  }
  async quickAdd(input) {
    if (!input.value.trim() || input.disabled) return;
    input.disabled = true;
    try { await run("taskctl", quickArgs(input.value, new Date(), this.plugin.settings.taskList)); new Notice(T.taskAdded); this.draft = ""; await this.refresh(); }
    catch (e) { input.disabled = false; new Notice(`taskctl: ${e.message}`, 10000); }
  }
  async checkHabit(name) {
    try { await run("habctl", ["check", "--", name]); await this.refresh(); } catch (e) { new Notice(`habctl: ${e.message}`, 10000); }
  }
  // head: running timer, quick add, day progress, countdowns
  deck(el, d) {
    this.since = 0; this.clockEl = null;
    if (ok(d.tm) && d.tm.value.running) {
      const row = el.createDiv({ cls: "mc-timer" });
      this.clockEl = row.createSpan({ cls: "mc-clock" }); this.since = Date.parse(d.tm.value.started_at);
      row.createSpan({ cls: "mc-text", text: d.tm.value.task });
      row.createEl("button", { cls: "mc-btn", text: T.stop }).onclick = () => this.focusOff();
      this.tick();
    }
    if (d.t) {
      const input = el.createEl("input", { type: "text", cls: "mc-quick" });
      input.placeholder = T.quickPh; input.setAttribute("aria-label", T.quickLabel);
      input.value = this.draft || ""; input.oninput = () => { this.draft = input.value; };
      input.onkeydown = e => { if (e.key === "Enter" && !e.isComposing) this.quickAdd(input); };
      if (this.typing) input.focus();
      input.onfocus = () => { this.typing = true; }; input.onblur = () => { if (input.isConnected) this.typing = false; };
    }
    const line = el.createDiv({ cls: "mc-line" });
    if (ok(d.done) && ok(d.t)) {
      const done = d.done.value.length, total = done + d.t.value.length;
      if (total) {
        line.createSpan({ cls: "mc-bar", text: bar(done, total) });
        // the same as segments; shown only where the colour scheme wants it
        const segs = line.createSpan({ cls: "mc-segs" }), n = Math.round(done / total * 16);
        for (let i = 0; i < 16; i++) segs.createSpan({ cls: i < n ? "mc-on" : "" });
        segs.createSpan({ cls: "mc-segs-n", text: `${done}/${total}` });
      }
    }
    for (const c of countdowns(this.plugin.settings.countdowns, d.now)) line.createSpan({ cls: c.days <= 7 ? "mc-count-near" : "mc-count-far", text: `T-${c.days} ${c.name}` });
    if (ok(d.done) && ok(d.t) && d.done.value.length && !d.t.value.length)
      el.createEl("pre", { cls: "mc-rocket", text: `    ▲\n   ╱ ╲\n   │m│\n   │c│\n  ╱└─┘╲\n    ░▒░\n     ░     ${T.allDone}` });
  }
  todo(root, d, today) {
    const all = ok(d.t) ? [...d.t.value].sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9")) : [];
    if (!ok(d.t) || !all.length) return this.block(root, T.todo, "mc-s-tasks", d.t, all, T.nothingDue);
    const ul = this.section(root, T.todo, all.length, "mc-s-tasks");
    const late = all.filter(x => x.due_date && x.due_date.slice(0, 10) < today), now = all.filter(x => !late.includes(x));
    if (now.length) { ul.createEl("li", { cls: "mc-group", text: T.todayN(now.length) }); for (const x of now) this.task(ul, x, false); }
    if (!late.length) return;
    ul.createEl("li", { cls: "mc-group", text: T.overdueN(late.length) });
    for (const x of this.allLate ? late : late.slice(0, 3)) this.task(ul, x, true);
    if (late.length > 3) {
      const b = ul.createEl("li").createEl("button", { cls: "mc-more", text: this.allLate ? T.less : T.more(late.length - 3) });
      b.onclick = () => { this.allLate = !this.allLate; this.render(d); };
    }
  }
  async complete(task, box) {
    box.disabled = true;
    try { await run("taskctl", doneArgs(task)); box.closest("li").addClass("mc-done"); new Notice(T.doneTitle(task.title)); await this.refresh(); }
    catch (e) { box.checked = false; box.disabled = false; new Notice(`taskctl: ${e.message}`, 10000); }
  }
  async answer(q, btn) {
    btn.disabled = true; btn.setText("…");
    try {
      const out = await run("missionctl", inquiryArgs(q, this.plugin.settings)), made = out.includes("task created");
      btn.setText(made ? T.created : T.exists);
      new Notice(made ? T.createdNotice(out.includes("draft saved")) : T.existsNotice);
    } catch (e) { btn.disabled = false; btn.setText(T.taskDraft); new Notice(`missionctl: ${e.message}`, 10000); }
  }
  // one broken section must not leave an empty dashboard
  render(d) {
    try { this.draw(d); } catch (e) { this.contentEl.createDiv({ cls: "mc-err", text: `${T.unreachable}: ${e.message}` }); }
  }
  draw(d) {
    const el = this.contentEl; el.empty(); el.addClass("mc-dash");
    if (!d) { el.createDiv({ cls: "mc-title", text: `> missionctl  ·  ${T.loading}` }); return; }
    const top = el.createDiv({ cls: "mc-title" });
    top.createSpan({ text: `> missionctl  ·  ${d.now.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" })}  ·  ${d.syncing ? T.syncing : hm(d.now)}` });
    top.createEl("button", { cls: "mc-btn", text: T.refresh }).onclick = () => this.refresh();
    const b2 = top.createEl("button", { cls: "mc-btn", text: T.briefing }); b2.title = T.briefingTip; b2.onclick = () => this.plugin.daily();
    if (d.done) { const b3 = top.createEl("button", { cls: "mc-btn mc-primary", text: T.debrief }); b3.title = T.debriefTip; b3.onclick = () => this.plugin.closeDay(); }
    for (const e of d.errors || []) el.createDiv({ cls: "mc-err", text: e });
    if (![d.t, d.e, d.m, d.p, d.q, d.h].some(Boolean)) { el.createDiv({ cls: "mc-dim", text: "No missionctl CLIs found in ~/.local/bin or Homebrew — see https://missionctl.sh" }); return; }

    const today = ymd(d.now), n = r => ok(r) ? r.value.length : "?";
    const dl = ok(d.q) ? d.q.value.deadlines || [] : [], iq = ok(d.q) ? d.q.value.inquiries || [] : [], iqErr = ok(d.q) ? d.q.value.inquiries_error : "";
    el.createDiv({ cls: "mc-summary", text: T.summary(d.q ? (ok(d.q) ? dl.length : "?") : null, n(d.e), n(d.t), d.q && !iqErr ? (ok(d.q) ? iq.length : "?") : null) });
    this.deck(el, d);
    const cols = el.createDiv({ cls: "mc-cols" }), main = cols.createDiv(), side = cols.createDiv();
    let ul;
    if (d.t) this.todo(main, d, today);
    if (d.q) {
      if (iqErr) this.quiet(main, T.inquiries, inquiryState(iqErr) === "noAccess" ? T.noMailAccess : T.unreachable, "mc-s-inquiries", inquiryState(iqErr) === "noAccess" ? T.noMailAccessTip : iqErr);
      else if ((ul = this.block(main, T.inquiries, "mc-s-inquiries", d.q, iq, T.noneOpen))) for (const q of iq) {
        const li = this.item(ul, q.from, q.subject, "mc-inquiry"), days = li.createDiv({ cls: "mc-days" });
        for (const x of q.dates || []) days.createSpan({ cls: x.free ? (x.also ? "mc-warn" : "mc-free") : "mc-busy",
          text: `${dm(x.date)} ${x.free ? T.free : T.busy}${x.also ? ` · ${T.interested(x.also + 1)}` : ""}` });
        const b = days.createEl("button", { cls: "mc-btn mc-mini", text: T.taskDraft }); b.onclick = () => this.answer(q, b);
      }
    }
    if (d.w) {
      const w = d.w, f = x => x.toLocaleString(loc);
      ul = this.section(side, T.writing, w.goal ? `${Math.floor(w.total / w.goal * 100)} %` : undefined, "mc-s-writing");
      this.item(ul, T.today, T.wToday(`${w.today > 0 ? "+" : ""}${f(w.today)}`, w.perDay ? f(w.perDay) : ""));
      this.item(ul, T.wTotal, T.wAll(f(w.total), w.goal ? f(w.goal) : "", w.left));
      if (w.spark.length > 1) this.item(ul, T.w14, w.spark, "mc-spark");
    }
    if (d.e) {
      const ev = ok(d.e) ? d.e.value : [];
      if ((ul = this.block(side, T.evHead, "mc-s-events", d.e, ev, T.noEvents))) for (const x of ev) {
        const li = this.item(ul, `${x.start_time.startsWith(today) ? "" : `${T.tomorrow} `}${x.all_day ? T.allDayShort : hm(x.start_time)}`, x.title);
        const b = li.createEl("button", { cls: "mc-play", text: "✎" }); b.setAttribute("aria-label", `${T.meetingTip}: ${x.title}`); b.title = T.meetingTip; b.onclick = () => this.plugin.meeting(x);
      }
    }
    if (d.q && (ul = this.block(side, T.deadlines, "mc-s-deadlines", d.q, dl, T.dlNone)))
      for (const x of dl) this.item(ul, x.days === 0 ? T.today : x.days === 1 ? T.tomorrow : T.daysN(x.days), x.title, x.days <= 2 ? "mc-late" : "");
    if (d.m) {
      const ms = ok(d.m) ? d.m.value : [];
      if ((ul = this.block(side, T.secMail, "mc-s-mails", d.m, ms, T.allRead))) for (const x of ms.slice(0, 5)) {
        const li = this.item(ul, "", `${(x.from || "").replace(/<.*>/, "").trim()} – ${x.subject}`, "mc-mail");
        if (d.t) { const b = li.createEl("button", { cls: "mc-btn mc-mini", text: T.toTask }); b.onclick = () => this.plugin.mailToTask(x, b); }
      }
    }
    if (d.h) {
      const hs = ok(d.h) ? d.h.value : [];
      if ((ul = this.block(side, T.dbHabits, "mc-s-habits", d.h, hs, T.noneH))) {
        ul.parentElement.querySelector(".mc-count").textContent = `${hs.filter(h => h.checked_today).length}/${hs.length}`;
        const row = ul.createEl("li", { cls: "mc-habits" });
        for (const h of hs) {
          const b = row.createEl("button", { cls: `mc-habit ${h.checked_today ? "mc-on" : ""}`, text: `${h.checked_today ? "●" : "○"} ${h.name}${h.streak > 1 ? ` ${h.streak}` : ""}` });
          b.disabled = h.checked_today; b.onclick = () => { b.disabled = true; this.checkHabit(h.name); };
        }
      }
    }
    if (d.p) {
      const ps = ok(d.p) ? d.p.value : [];
      if ((ul = this.block(side, T.postsHead, "mc-s-posts", d.p, ps, T.noPosts))) {
        const by = {}; for (const x of ps) (by[x.scheduled_at.slice(0, 10)] ||= []).push(x);
        for (const [day, xs] of Object.entries(by)) this.item(ul, dm(day), `${T.postsN(xs.length)}: ${[...new Set(xs.map(x => x.title || x.id))].slice(0, 3).join(" · ")}${xs.length > 3 ? " …" : ""}`);
      }
    }
  }
}
class ListModal extends SuggestModal {
  constructor(app, list, onPick, ph) { super(app); Object.assign(this, { list, onPick }); this.setPlaceholder(ph || ""); }
  getSuggestions(q) { return this.list.filter(t => t.name.toLowerCase().includes(q.toLowerCase())); }
  renderSuggestion(t, el) { el.setText(t.name); } onChooseSuggestion(t) { this.onPick(t); }
}
class LibraryModal extends SuggestModal {
  constructor(app, lib, onPick, guess) { super(app); Object.assign(this, { lib, onPick, guess }); this.setPlaceholder(T.searchSrc(lib.source, lib.items.length)); }
  getSuggestions(q) {
    const w = norm(q).split(/\s+/).filter(Boolean), hay = i => norm(`${cslAuthors(i).join(" ")} ${cslYear(i)} ${i.title || ""} ${i.id}`);
    const res = this.lib.items.filter(i => w.every(x => hay(i).includes(x)));
    if (this.guess) res.sort((a, b) => (b.id === this.guess) - (a.id === this.guess));
    return res.slice(0, 60);
  }
  renderSuggestion(i, el) { const { n, y } = apaShort(i); el.createDiv({ text: `${n} (${y})` }); el.createEl("small", { text: `${i.title || ""}  ·  @${i.id}`, cls: "mc-dim" }); }
  onChooseSuggestion(i) { this.onPick(i); }
}
class PromptModal extends Modal {
  constructor(app, title, value, onOk) { super(app); Object.assign(this, { title, value, onOk }); }
  onOpen() {
    this.titleEl.setText(this.title); let v = this.value; const done = () => { this.close(); this.onOk(v.trim()); };
    new Setting(this.contentEl).addText(t => { t.setValue(v).onChange(x => v = x); t.inputEl.focus(); t.inputEl.addEventListener("keydown", e => { if (e.key === "Enter") done(); }); });
    new Setting(this.contentEl).addButton(b => b.setCta().setButtonText(T.ok_).onClick(done));
  }
  onClose() { this.contentEl.empty(); }
}
class ConfirmModal extends Modal {
  constructor(app, title, items, onOk) { super(app); Object.assign(this, { title, items, onOk }); }
  onOpen() {
    this.titleEl.setText(this.title); const chosen = new Set(this.items.map((_, i) => i));
    this.items.forEach((it, i) => new Setting(this.contentEl).setName(it.label).addToggle(t => t.setValue(true).onChange(v => v ? chosen.add(i) : chosen.delete(i))));
    new Setting(this.contentEl).addButton(b => b.setCta().setButtonText(T.create).onClick(() => { this.close(); this.onOk(this.items.filter((_, i) => chosen.has(i))); }));
  }
  onClose() { this.contentEl.empty(); }
}
class ReportModal extends Modal {
  constructor(app, title, md, src) { super(app); Object.assign(this, { title, md, src }); }
  onOpen() {
    this.titleEl.setText(this.title); this.comp = new Component(); this.comp.load();
    MarkdownRenderer.render(this.app, this.md, this.contentEl.createDiv(), this.src, this.comp);
    new Setting(this.contentEl).addButton(b => b.setButtonText(T.copy).onClick(() => { navigator.clipboard.writeText(this.md); new Notice(T.copied); }));
  }
  onClose() { this.comp?.unload(); this.contentEl.empty(); }
}
class ResultModal extends Modal {
  constructor(app, plugin, kind, text, editor, label) { super(app); Object.assign(this, { plugin, kind, text, editor, label }); }
  onOpen() {
    const { contentEl } = this, s = this.plugin.settings; this.titleEl.setText(`${PROMPTS[this.kind].name[LANG]}  ·  ${this.label || aiLabel(s)}`);
    const ta = contentEl.createEl("textarea", { cls: "mc-result" }); ta.value = this.text; ta.rows = 16;
    const row = new Setting(contentEl);
    if (this.editor) {
      row.addButton(b => b.setButtonText(T.insertBelow).onClick(() => { const ed = this.editor, pos = ed.getCursor("to");
        ed.replaceRange(`\n\n${ta.value}\n`, { line: pos.line, ch: ed.getLine(pos.line).length }); this.close(); }));
      if (this.kind === "simple") row.addButton(b => b.setButtonText(T.replaceSel).onClick(() => {
        if (this.editor.somethingSelected()) this.editor.replaceSelection(ta.value); else new Notice(T.noSel); this.close(); }));
    }
    row.addButton(b => b.setButtonText(T.copy).onClick(() => { navigator.clipboard.writeText(ta.value); new Notice(T.copied); }));
    if (this.kind === "mail" && which("mailctl")) {
      let to = "", cc = s.mailCc, acct = s.mailAccount;
      new Setting(contentEl).setName(T.to).addText(t => t.setPlaceholder("name@example.com").onChange(v => to = v));
      new Setting(contentEl).setName(T.cc).addText(t => t.setValue(cc).onChange(v => cc = v));
      new Setting(contentEl).setName(T.account).addText(t => t.setValue(acct).onChange(v => acct = v));
      new Setting(contentEl).addButton(b => b.setCta().setButtonText(T.saveDraft).onClick(async () => {
        const m = ta.value.match(/^(?:Subject|Betreff):\s*(.+)\n+([\s\S]*)$/);
        if (!m || !to.trim()) return new Notice(T.needSubject);
        const list = v => `[${v.split(/[,;]\s*/).filter(Boolean).join(", ")}]`, body = m[2].trim() + (s.mailSignature ? `\n\n${s.mailSignature}` : "");
        const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mc-mail-")), "mail.md");
        fs.writeFileSync(f, `---\nto: ${list(to)}\n${cc.trim() ? `cc: ${list(cc)}\n` : ""}${acct.trim() ? `account: ${acct}\n` : ""}subject: ${JSON.stringify(m[1].trim())}\n---\n${body}\n`);
        try { await run("mailctl", ["draft", f]); new Notice(T.draftSaved); this.close(); }
        catch (e) { new Notice(`mailctl: ${e.message}`, 10000); }
        finally { fs.rmSync(path.dirname(f), { recursive: true, force: true }); }
      }));
    }
  }
  onClose() { this.contentEl.empty(); }
}

// ---------- plugin ----------
module.exports = class Missionctl extends Plugin {
  async onload() {
    VAULT = this.app.vault.adapter.basePath || "";
    this.settings = Object.assign(structuredClone(DEFAULTS), await this.loadData());
    this.registerView(VIEW, leaf => new Dashboard(leaf, this));
    this.addRibbonIcon("terminal-square", "missionctl", () => this.openDashboard());
    const cmd = (id, en, de, o) => this.addCommand({ id, name: LANG === "de" ? de : en, ...o });
    cmd("dashboard", "Open dashboard", "Dashboard öffnen", { callback: () => this.openDashboard() });
    cmd("daily", "Briefing (daily note: events, tasks, posts, mail)", "Briefing (Tagesnotiz: Termine, Aufgaben, Posts, Mails)", { callback: () => this.daily() });
    cmd("debrief", "Debrief (end-of-day summary into the daily note)", "Debrief (Tagesabschluss in die Tagesnotiz)", { callback: () => this.closeDay() });
    cmd("focus-mode", "Toggle writing mode", "Schreibmodus ein/aus", { callback: () => this.focusMode() });
    cmd("template", "New note from template", "Neue Notiz aus Vorlage", { callback: () => this.fromTemplate() });
    cmd("log", "Add project log entry", "Projekt-Log eintragen", { callback: () => this.logEntry() });
    cmd("review", "Weekly review", "Wochenrückblick", { callback: () => this.weekReview() });
    cmd("tasks-out", "Send open tasks of this note to Reminders", "Offene Aufgaben dieser Notiz an Erinnerungen", { editorCallback: (ed, view) => this.tasksOut(view) });
    cmd("cite", "Study: insert citation", "Studium: Zitat einfügen", { editorCallback: ed => this.cite(ed) });
    cmd("cite-pdf", "Study: quote from PDF selection", "Studium: Zitat aus PDF-Markierung übernehmen", { callback: () => this.citeFromPdf() });
    cmd("reference", "Study: insert full reference", "Studium: Literaturangabe einfügen", { editorCallback: ed => this.reference(ed) });
    cmd("check", "Study: source check (text ↔ references)", "Studium: Quellen-Check (Text ↔ Literaturverzeichnis)", { callback: () => this.sourceCheck() });
    for (const [k, v] of Object.entries(PROMPTS)) this.addCommand({ id: `ai-${k}`, name: v.name[LANG], editorCallback: ed => this.ai(k, ed) });
    this.registerEvent(this.app.workspace.on("active-leaf-change", l => { if (l?.view instanceof MarkdownView) this.lastMd = l.view; }));
    this.next = this.addStatusBarItem(); this.next.addClass("mc-status", "mod-clickable"); this.next.onclick = () => this.openDashboard();
    this.registerInterval(window.setInterval(() => this.updateNext(), 60000));
    this.status = this.addStatusBarItem(); this.status.addClass("mc-status");
    const upd = () => this.updateStatus();
    this.registerEvent(this.app.workspace.on("active-leaf-change", upd));
    this.registerEvent(this.app.workspace.on("editor-change", () => { clearTimeout(this._t); this._t = setTimeout(upd, 400); }));
    this.registerEvent(this.app.metadataCache.on("changed", upd));
    this.addSettingTab(new Settings(this.app, this));
    this.app.workspace.onLayoutReady(() => { upd(); this.updateNext(); if (this.settings.openOnStart) this.openDashboard(); });
  }
  save() { return this.saveData(this.settings); }
  onunload() { document.body.classList.remove("mc-focus"); this.restoreScheme?.(); }
  // side panels closed and a narrow column; switching off only reopens what was open before
  focusMode() {
    const { leftSplit, rightSplit } = this.app.workspace;
    if (document.body.classList.toggle("mc-focus")) {
      this.reopen = [leftSplit, rightSplit].filter(x => !x.collapsed);
      this.reopen.forEach(x => x.collapse());
      this.restoreScheme = swapScheme(document.body.classList, this.settings.focusScheme);
    } else { (this.reopen || []).forEach(x => x.expand()); this.restoreScheme?.(); this.restoreScheme = null; }
  }
  async writing() {
    const s = this.settings, dir = normalizePath(s.writeFolder || "");
    if (!s.writeFolder) return null;
    const files = this.app.vault.getMarkdownFiles().filter(f => f.path.startsWith(`${dir}/`) && !SKIP.test(f.basename));
    if (!files.length) return null;
    let total = 0; for (const f of files) total += written(stripFm(await this.app.vault.cachedRead(f)));
    const now = new Date(), log = logWords(s.writeLog || {}, ymd(now), total);
    if (JSON.stringify(log) !== JSON.stringify(s.writeLog)) { s.writeLog = log; await this.save(); }
    return progress(log, total, Number(s.writeGoal) || 0, s.writeDue, now);
  }
  async meeting(e) {
    const folder = normalizePath(this.settings.meetingFolder || T.meeting), p = normalizePath(`${folder}/${e.start_time.slice(0, 10)} ${fileName(e.title)}.md`);
    try {
      if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder).catch(() => {});
      const f = this.app.vault.getAbstractFileByPath(p) || await this.app.vault.create(p, meetingNote(e));
      await this.app.workspace.getLeaf(true).openFile(f);
    } catch (err) { new Notice(`${T.meeting}: ${err.message}`, 10000); }
  }
  async closeDay() {
    try {
      const now = new Date(), d = await gather(this.settings, which, ["done", "log", "h"]);
      const wrote = await this.writing().catch(() => null), f = await this.daily();
      await this.app.vault.process(f, t => putClosing(t, closing(d.done, d.log, d.h, wrote, now)));
    } catch (e) { new Notice(`Debrief: ${e.message}`, 10000); }
  }
  async updateNext() {
    if (!this.settings.statusNext || !this.next) return this.next?.setText("");
    try {
      const d = await gather(this.settings, which, ["e", "tm"]);
      this.next.setText(statusLine(ok(d.e) ? d.e.value : [], ok(d.tm) ? d.tm.value : null, Date.now()));
    } catch { this.next.setText(""); }
  }

  async openDashboard() {
    const ex = this.app.workspace.getLeavesOfType(VIEW)[0], leaf = ex || this.app.workspace.getLeaf(true);
    if (!ex) await leaf.setViewState({ type: VIEW, active: true });
    this.app.workspace.revealLeaf(leaf);
  }
  // a new note gets the full briefing; an existing one (yours, Daily Notes, Periodic Notes) only gets the marked block
  async daily() {
    const folder = normalizePath(this.settings.dailyFolder), p = normalizePath(`${folder}/${ymd(new Date())}.md`);
    let f = this.app.vault.getAbstractFileByPath(p);
    const n = new Notice(T.building, 0);
    try {
      await sync(); const d = await gather(this.settings);
      if (f) await this.app.vault.process(f, t => putBriefing(t, briefingBody(d)));
      else {
        if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder).catch(() => {});
        f = await this.app.vault.create(p, dailyMarkdown(d));
      }
    } finally { n.hide(); }
    this.app.workspace.getLeaf(false).openFile(f);
    return f;
  }
  templates() {
    // eingebaute Vorlagen (Sprache von Obsidian) + eigene aus dem Vault-Ordner
    const own = this.settings.templateFolder ? this.app.vault.getMarkdownFiles().filter(f => f.path.startsWith(this.settings.templateFolder.replace(/\/$/, "") + "/"))
      .map(f => ({ name: f.basename, read: () => this.app.vault.cachedRead(f) })) : [];
    const built = Object.entries(BUILTIN_TEMPLATES[LANG] || BUILTIN_TEMPLATES.en).map(([name, body]) => ({ name, read: async () => body }));
    return [...own, ...built.filter(b => !own.some(o => o.name === b.name))];
  }
  fromTemplate() {
    new ListModal(this.app, this.templates(), async t => {
      const today = ymd(new Date()), active = this.app.workspace.getActiveFile(), folder = active ? active.parent.path : "";
      const pre = folder && folder !== "/" ? folder + "/" : ""; let p = `${pre}${t.name} ${today}.md`, i = 2;
      while (this.app.vault.getAbstractFileByPath(p)) p = `${pre}${t.name} ${today} (${i++}).md`;
      const body = (await t.read()).replaceAll("{{date}}", today).replaceAll("{{title}}", t.name);
      this.app.workspace.getLeaf(false).openFile(await this.app.vault.create(p, body));
    }, T.pickTemplate).open();
  }
  async mailToTask(m, btn) {
    const from = (m.from || "").replace(/<.*>/, "").trim();
    const args = addArgs(`Mail: ${m.subject}`.slice(0, 200), `${from} (${m.account || ""}), ${new Date(m.date).toLocaleString(loc)}\n${m.subject}`,
      this.settings.taskList, m.id && m.id.includes("@") ? `message://%3c${encodeURIComponent(m.id)}%3e` : "");
    try { await run("taskctl", args); btn.setText(T.taskDone); btn.disabled = true; new Notice(T.taskCreated); } catch (e) { new Notice(`taskctl: ${e.message}`, 10000); }
  }
  async tasksOut(view) {
    const tasks = openTasks(view.editor.getValue()); if (!tasks.length) return new Notice(T.noTasks);
    if (!which("taskctl")) return new Notice("taskctl not found — https://missionctl.sh");
    new ConfirmModal(this.app, T.tasksOut(tasks.length), tasks.map(t => ({ label: t })), async pick => {
      let n = 0; for (const t of pick) { const a = addArgs(t.label, `Obsidian: ${view.file.path}`, this.settings.taskList);
        try { await run("taskctl", a); n++; } catch (e) { new Notice(`taskctl: ${e.message}`, 8000); } }
      new Notice(T.tasksCreated(n));
    }).open();
  }
  logEntry() {
    const files = logFiles(this.settings).map(f => ({ name: logLabel(f), file: f }));
    if (!files.length) return new Notice(LANG === "de" ? "Keine Log-Dateien – in den Einstellungen eintragen." : "No log files — add them in the settings.");
    new ListModal(this.app, files, t => new PromptModal(this.app, T.logPrompt(t.name, dmy(new Date())), "", txt => {
      if (txt) { appendLog(t.file, txt); new Notice(T.logged(t.name)); } }).open(), T.logPick).open();
  }
  async weekReview() {
    const now = new Date(), kw = isoWeek(now), lines = logWeek(logFiles(this.settings), 7, now), dailies = [];
    for (let i = 6; i >= 0; i--) { const f = this.app.vault.getAbstractFileByPath(`${this.settings.dailyFolder}/${ymd(new Date(now.getTime() - i * 864e5))}.md`);
      if (f) dailies.push(`### ${f.basename}\n` + stripFm(await this.app.vault.cachedRead(f))); }
    const by = {}; for (const l of lines) (by[l.file] ||= []).push(`- ${l.line}`);
    const raw = Object.entries(by).map(([f, ls]) => `### ${f}\n${ls.join("\n")}`).join("\n\n");
    let summary = T.reviewNone;
    if (raw || dailies.length) { const n = new Notice(T.reviewWorking, 0);
      try { summary = safeList(await ollama(this.settings, "Summarise this work week in at most 6 bullet points (done, open, next), in the language of the text. Only facts from the text. Output only the Markdown list.", `${raw}\n\n${dailies.join("\n\n")}`)); }
      catch (e) { summary = `_(${e.message})_`; } n.hide(); }
    const from = new Date(now.getTime() - 6 * 864e5);
    const md = `---\ndate: ${ymd(now)}\ntags: [review]\n---\n# ${T.reviewTitle(kw, dmy(from), dmy(now))}\n\n## ${T.reviewSummary}\n${summary}\n\n## ${T.reviewLog}\n${raw || T.reviewNone}\n\n## ${T.secNotes}\n\n`;
    const folder = normalizePath(this.settings.reviewFolder), p = normalizePath(`${folder}/${now.getFullYear()}-W${pad(kw)}.md`);
    if (!this.app.vault.getAbstractFileByPath(folder)) await this.app.vault.createFolder(folder).catch(() => {});
    const f = await this.app.vault.create(freePath(x => !!this.app.vault.getAbstractFileByPath(x), p), md); // never overwrite last run's review
    this.app.workspace.getLeaf(false).openFile(f);
  }
  async ai(kind, editor) {
    const text = editor.somethingSelected() ? editor.getSelection() : stripFm(editor.getValue()); if (!text.trim()) return new Notice(T.noText);
    let s = this.settings;
    if (AI[aiProv(s)].cloud && looksSensitive(text, this.app.workspace.getActiveFile(), this.app)) {
      const c = await new Promise(r => new SensitiveModal(this.app, s, r).open()); if (!c) return;
      if (c === "local") s = { ...s, aiProvider: "ollama" };
    }
    const n = new Notice(T.aiWorking(aiLabel(s)), 0);
    try { const out = await aiCall(s, PROMPTS[kind].p, text); n.hide(); new ResultModal(this.app, this, kind, out, editor, aiLabel(s)).open(); }
    catch (e) { n.hide(); new Notice(aiProv(s) === "ollama" ? `${e.message}\n${T.aiFail}` : e.message, 12000); }
  }
  async library() { try { return await loadLibrary(this.settings); } catch (e) { new Notice(e.message, 10000); return null; } }
  async cite(editor) {
    const lib = await this.library(); if (!lib) return;
    new LibraryModal(this.app, lib, item => new PromptModal(this.app, T.pages, "", page => editor.replaceSelection(citation(this.settings, item, page))).open()).open();
  }
  async reference(editor) {
    const lib = await this.library(); if (!lib) return;
    new LibraryModal(this.app, lib, async item => { try { editor.replaceSelection((await fullReference(this.settings, item)) + "\n"); }
      catch (e) { new Notice(`pandoc/citeproc: ${e.message}`, 10000); } }).open();
  }
  async citeFromPdf() {
    const sel = window.getSelection(), text = sel ? sel.toString().replace(/\s+/g, " ").trim() : "", pdf = this.app.workspace.getActiveFile();
    if (!text || !pdf || pdf.extension !== "pdf") return new Notice(T.markPdf);
    const page = sel.anchorNode?.parentElement?.closest("[data-page-number]")?.getAttribute("data-page-number") || "";
    const target = this.lastMd; if (!target || !target.editor) return new Notice(T.noTarget);
    const lib = await this.library(); if (!lib) return;
    const q = LANG === "de" ? ["„", "“"] : ["“", "”"];
    new LibraryModal(this.app, lib, item => new PromptModal(this.app, T.pdfPage, page, p => {
      this.settings.pdfKeys[pdf.path] = item.id; this.save();
      target.editor.replaceSelection(`${q[0]}${text}${q[1]} ${citation(this.settings, item, p)}`); new Notice(T.inserted(target.file?.basename));
    }).open(), this.settings.pdfKeys[pdf.path]).open();
  }
  async sourceCheck() {
    const file = this.app.workspace.getActiveFile(); if (!file || file.extension !== "md") return new Notice(T.openMain);
    const all = await expandNote(this.app, file), i = all.search(/^#+ .*(Literaturverzeichnis|Literatur|References|Bibliography)\s*$/im);
    if (i < 0) return new Notice(T.noRefs);
    const r = checkSources(all.slice(0, i), all.slice(i)), li = xs => xs.length ? xs : [`- ${T.ok}`];
    const md = [T.citedCount(r.cited.size, r.refs.size), "", `### ${T.missing} (${r.missing.length})`, ...li(r.missing.map(k => `- ${k.replace("|", ", ")}`)), "",
      `### ${T.uncited} (${r.uncited.length})`, ...li(r.uncited.map(k => `- ${r.refs.get(k)}`)), "", `<small>${T.checkNote}</small>`].join("\n");
    new ReportModal(this.app, T.checkTitle(file.basename), md, file.path).open();
  }
  updateStatus() {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView); if (!view || !view.file) return this.status.setText("");
    const fm = this.app.metadataCache.getFileCache(view.file)?.frontmatter || {};
    const parts = [T.words(words(view.editor.getValue()).toLocaleString(loc))];
    if (fm.version !== undefined) parts.push(`v${fm.version}`);
    const st = fm.stand || fm.updated; if (st) parts.push(T.st(String(st)));
    if (fm.status) parts.push(String(fm.status));
    this.status.setText(parts.join(" · "));
  }
};

class Settings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const { containerEl } = this, s = this.plugin.settings, save = () => this.plugin.save(), de = LANG === "de"; containerEl.empty();
    const text = (name, key, desc) => new Setting(containerEl).setName(name).setDesc(desc || "").addText(t => t.setValue(String(s[key] ?? "")).onChange(v => { s[key] = v.trim(); save(); }));
    const area = (name, key, desc) => new Setting(containerEl).setName(name).setDesc(desc || "").addTextArea(t => { t.setValue(s[key]).onChange(v => { s[key] = v; save(); }); t.inputEl.rows = 4; t.inputEl.addClass("mc-wide"); });
    const h = t => new Setting(containerEl).setName(t).setHeading();
    const found = ["taskctl", "calctl", "mailctl", "postctl", "timectl", "habctl", "missionctl"].map(c => `${c} ${which(c) ? "✓" : "–"}`).join(" · ");
    containerEl.createEl("p", { cls: "setting-item-description", text: `${de ? "Gefundene Werkzeuge" : "Detected CLIs"}: ${found}` });
    h("Dashboard");
    new Setting(containerEl).setName(de ? "Beim Start öffnen" : "Open on startup").addToggle(t => t.setValue(s.openOnStart).onChange(v => { s.openOnStart = v; save(); }));
    new Setting(containerEl).setName(de ? "Aktualisieren alle … Minuten" : "Refresh every … minutes").addText(t => t.setValue(String(s.refreshMin)).onChange(v => { s.refreshMin = Number(v) || 10; save(); }));
    text(de ? "postctl-Profil" : "postctl profile", "postProfile", de ? "leer = Standardprofil" : "empty = default profile");
    text(de ? "Ordner für Tagesnotizen" : "Daily notes folder", "dailyFolder");
    text(de ? "Erinnerungen-Liste" : "Reminders list", "taskList", de ? "leer = Standardliste" : "empty = default list");
    text(de ? "Kalender für Anfragen" : "Calendar for inquiries", "eventCalendar", de ? "für „missionctl inquiries“: freie/belegte Tage" : "for “missionctl inquiries”: free/booked days");
    area(de ? "Countdowns" : "Countdowns", "countdowns", de ? "je Zeile: JJJJ-MM-TT Name" : "one per line: YYYY-MM-DD name");
    new Setting(containerEl).setName(de ? "Nächster Termin in der Statusleiste" : "Next event in the status bar").addToggle(t => t.setValue(s.statusNext).onChange(v => { s.statusNext = v; save(); this.plugin.updateNext(); }));
    text(de ? "Ordner für Besprechungsnotizen" : "Meeting notes folder", "meetingFolder");
    h(de ? "Schreiben" : "Writing");
    text(de ? "Ordner der Arbeit" : "Folder of the paper", "writeFolder", de ? "leer = kein Schreibfortschritt. Deckblatt, Verzeichnisse, Anhang zählen nicht mit" : "empty = no writing progress. Cover, lists and appendix are not counted");
    new Setting(containerEl).setName(de ? "Wortziel gesamt" : "Total word goal").setDesc(de ? "0 = kein Ziel" : "0 = no goal").addText(t => t.setValue(String(s.writeGoal || 0)).onChange(v => { s.writeGoal = Number(v) || 0; save(); }));
    text(de ? "Abgabetermin" : "Due date", "writeDue", de ? "JJJJ-MM-TT" : "YYYY-MM-DD");
    text(de ? "Farbschema beim Schreiben" : "Colour scheme in writing mode", "focusScheme", de ? "z. B. washi, zen, paper; leer = Farbschema bleibt" : "e.g. washi, zen, paper; empty = keep the scheme");
    text(de ? "Eigener Vorlagen-Ordner" : "Own templates folder", "templateFolder", de ? "Ordner im Vault; ergänzt die eingebauten Vorlagen" : "folder in this vault; adds to the built-in templates");
    aiSettings(containerEl, s, save, () => this.display(), this.app);
    h(de ? "Mail-Entwurf" : "Email draft");
    text(de ? "Mail-Entwurf: CC" : "Email draft: CC", "mailCc");
    text(de ? "Mail-Entwurf: Konto (mailctl)" : "Email draft: account (mailctl)", "mailAccount");
    area(de ? "Mail-Entwurf: Signatur" : "Email draft: signature", "mailSignature");
    h(de ? "Studium" : "Study");
    text(de ? "Bibliothek (CSL-JSON)" : "Library (CSL-JSON)", "bibFile", de ? "Better-BibTeX-Auto-Export; genutzt, wenn Zotero nicht läuft" : "Better BibTeX auto-export; used when Zotero is not running");
    text(de ? "Zitierstil (CSL-Datei)" : "Citation style (CSL file)", "cslFile", de ? "z. B. apa.csl; leer = pandoc-Standard" : "e.g. apa.csl; empty = pandoc default");
    new Setting(containerEl).setName(de ? "Zitatform" : "Citation form").addDropdown(d => d.addOption("apa", "(Author, Year)").addOption("pandoc", "[@key]")
      .setValue(s.citeStyle).onChange(v => { s.citeStyle = v; save(); }));
    h(de ? "Projekt-Log & Wochenrückblick" : "Project log & weekly review");
    area(de ? "Log-Dateien" : "Log files", "logFiles", de ? "eine pro Zeile (z. B. stage.md, CHANGELOG.md); Einträge „- TT.MM.JJJJ: …“" : "one per line (e.g. stage.md); entries “- DD.MM.YYYY: …” or “- YYYY-MM-DD …”");
    text(de ? "Projekte-Ordner" : "Projects folder", "projectsDir", de ? "jede stage.md darin wird automatisch genutzt" : "every stage.md inside is picked up automatically");
    text(de ? "Ordner für Wochenrückblicke" : "Weekly review folder", "reviewFolder");
  }
}

module.exports.__test = { safeList, STR, putBriefing, freePath, addArgs, list, object, T, Dashboard, inquiryState, sync, quickArgs, countdowns, bar, clock, startArgs, doneArgs, inquiryArgs, logWords, progress, closing, putClosing, statusLine, meetingNote, swapScheme, plain, fileName, openRouterLogin, aiRequest, aiParse, looksSensitive, aiLabel, expand, setVault: v => { VAULT = v; }, words, stripFm, dailyMarkdown, gather, ymd, ollama, PROMPTS, inTextCitations, referenceEntries, checkSources, apaShort, fullReference,
  citation, logFiles, logWeek, appendLog, isoWeek, openTasks, which, LANG };

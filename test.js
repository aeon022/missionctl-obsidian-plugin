// Self-test without Obsidian and without private data: node test.js [--live]
// --live also queries the installed CLIs, Ollama and pandoc (reads only, writes nothing outside a temp dir).
const assert = require("assert"), Module = require("module"), fs = require("fs"), os = require("os"), path = require("path");
const load = Module._load;
Module._load = function (r, ...a) {
  if (r !== "obsidian") return load.call(this, r, ...a);
  const C = class {}, requestUrl = async o => { const r = await fetch(o.url, { method: o.method, headers: { "Content-Type": o.contentType }, body: o.body }); const text = await r.text(); return { status: r.status, text, json: JSON.parse(text) }; };
  return { Plugin: C, ItemView: C, Notice: C, Modal: C, Setting: C, PluginSettingTab: C, SuggestModal: C, MarkdownView: C, MarkdownRenderer: C, Component: C, requestUrl, normalizePath: p => p.replace(/\/+/g, "/").replace(/\/$/, "") };
};
global.window = { localStorage: { getItem: () => "en" } };
const t = require("./main.js").__test;
assert.strictEqual(t.LANG, "en");
assert.strictEqual(t.words("---\nversion: 1\n---\nHello world, it’s fine.\n```\nno count\n```"), 4);

// study
const body = "As Smith (2020) shows … (Jones & Lee, 2019; Brown et al., 2021). Müller-Stewens u. a. (2016) and (Doe, n.d.). <!-- (Hidden, 1999) -->";
const refs = "# References\nBrown, A., Green, B., & White, C. (2021). Title. Publisher.\nJones, K., & Lee, M. (2019). Title.\nSmith, J. (2020). Title.\nUnused, X. (2018). Title.\n";
const r = t.checkSources(body, refs);
assert.deepStrictEqual(r.missing, ["doe|n.d.", "müller-stewens|2016"]); assert.deepStrictEqual(r.uncited, ["unused|2018"]);
const corp = t.checkSources("Laut Musterinstitut (2025) und (World Health Organization, 2020).", "Musterinstitut. (2025). *Leitfaden*. Web.\nWorld Health Organization. (2020). *Report*.");
assert.deepStrictEqual(corp.missing, []); assert.deepStrictEqual(corp.uncited, []);
const item = { id: "smithTitle2020", type: "book", title: "A Title", author: [{ family: "Smith", given: "Jane" }], issued: { "date-parts": [[2020]] }, publisher: "Pub" };
assert.strictEqual(t.citation({ citeStyle: "apa" }, item, "12"), "(Smith, 2020, p. 12)");
assert.strictEqual(t.citation({ citeStyle: "pandoc" }, item, ""), "[@smithTitle2020]");
assert.strictEqual(t.apaShort({ ...item, author: [{ family: "A" }, { family: "B" }, { family: "C" }] }).n, "A et al.");

// dashboard helpers (ported from the dashboard of 0.2.0)
{ const now = new Date(2026, 11, 7);
  assert.deepStrictEqual(t.quickArgs("Milk tomorrow", now), ["add", "--due", "2026-12-08", "--", "Milk"]);
  assert.deepStrictEqual(t.quickArgs("Report today", now), ["add", "--due", "2026-12-07", "--", "Report"]);
  assert.deepStrictEqual(t.quickArgs("Milch morgen", now), ["add", "--due", "2026-12-08", "--", "Milch"]);
  assert.deepStrictEqual(t.quickArgs("Proposal 12.1.", now, "Office"), ["add", "--due", "2027-01-12", "--list", "Office", "--", "Proposal"]);
  assert.deepStrictEqual(t.quickArgs("-x 31.2.", now), ["add", "--due", "2026-12-07", "--", "-x 31.2."]);
  assert.deepStrictEqual(t.countdowns("2027-01-15 Exam\nnonsense\n2026-12-01 old\n2026-12-15 Draft", now), [{ days: 8, name: "Draft" }, { days: 39, name: "Exam" }]);
  assert.strictEqual(t.bar(6, 10), "[██████░░░░] 6/10"); assert.strictEqual(t.clock(3725), "01:02:05");
  assert.deepStrictEqual(t.startArgs({ title: "-t", list: "L" }), ["start", "--project", "L", "--", "-t"]);
  assert.deepStrictEqual(t.doneArgs({ title: "-x", list: "Office" }), ["done", "--list", "Office", "--", "-x"]);
  const a = t.inquiryArgs({ subject: "--dry", address: "a@example.org" }, { eventCalendar: "V", mailAccount: "" });
  assert.deepStrictEqual(a.slice(-4), ["--from", "a@example.org", "--", "--dry"]); }
{ const now = new Date(2026, 11, 7, 12, 0);
  const log = t.logWords({ "2026-12-06": { start: 0, end: 100 } }, "2026-12-07", 160);
  assert.deepStrictEqual(log["2026-12-07"], { start: 100, end: 160 });
  assert.strictEqual(t.logWords(log, "2026-12-07", 200)["2026-12-07"].start, 100);
  const w = t.progress(log, 160, 1000, "2026-12-17", now); assert.deepStrictEqual([w.today, w.left, w.perDay, w.spark], [60, 10, 84, "█▅"]);
  const block = t.closing({ status: "fulfilled", value: [{ title: "a $& b" }] }, { status: "rejected" }, { status: "fulfilled", value: [] }, null, now);
  const once = t.putClosing("# Day\n\n## Notes\n", block);
  assert.strictEqual(t.putClosing(once + "later\n", block), once + "later\n"); assert(block.includes("(unavailable)"));
  assert.strictEqual(t.statusLine([{ start_time: "2026-12-07T14:00:00", end_time: "2026-12-07T15:00:00", title: "Weekly" }], null, now.getTime()), "14:00 Weekly");
  assert(t.meetingNote({ title: "T", start_time: "2026-12-07T14:00:00", end_time: "2026-12-07T15:00:00", attendees: "A, B" }).includes("- A\n- B")); }
{ const set = new Set(["theme-dark", "mc-signal", "mc-focus"]);
  const list = { [Symbol.iterator]: () => set[Symbol.iterator](), add: (...c) => c.forEach(x => set.add(x)), remove: (...c) => c.forEach(x => set.delete(x)) };
  const back = t.swapScheme(list, "Washi"); assert.deepStrictEqual([...set].sort(), ["mc-focus", "mc-washi", "theme-dark"]);
  back(); assert.deepStrictEqual([...set].sort(), ["mc-focus", "mc-signal", "theme-dark"]);
  t.swapScheme(list, "")(); assert(set.has("mc-signal")); }

{ // every source is optional: without its CLI it is null (section hidden), never an error
  (async () => { const d = await t.gather({}, () => false);
    for (const k of ["t", "e", "m", "p", "q", "tm", "h", "done", "log"]) assert.strictEqual(d[k], null, k); })();
  assert.strictEqual(t.inquiryState("open: operation not permitted"), "noAccess");
  assert.strictEqual(t.inquiryState("unable to open database: authorization denied"), "noAccess");
  assert.strictEqual(t.inquiryState("boom"), "unreachable");
  assert.strictEqual(t.T.summary(1, 2, 3, 1), "1 deadline · 2 events · 3 due · 1 inquiry");
  assert.strictEqual(t.T.summary(2, 1, 0, null), "2 deadlines · 1 event · 0 due");
  assert.strictEqual(t.STR.de.summary(1, 1, 2, 1), "1 Frist · 1 Termin · 2 fällig · 1 Anfrage");
  assert.strictEqual(t.STR.de.summary(2, 3, 0, 2), "2 Fristen · 3 Termine · 0 fällig · 2 Anfragen"); }

{ // review fixes (pruefer 2026-12-10)
  // 1+2: an existing daily note is never rebuilt: briefing goes into markers, user text with $-patterns stays verbatim
  const own = "---\nmood: ok\n---\n# My day\nwrote $& and $' here\n## Notes\nfirst\n## Notes\nsecond\n";
  const once = t.putBriefing(own, "BRIEF");
  assert(once.startsWith("---\nmood: ok\n---\n"), "frontmatter kept");
  assert(once.includes("wrote $& and $' here") && once.includes("first") && once.includes("second"), "user text kept");
  assert.strictEqual(t.putBriefing(once, "NEW").split("BRIEF").length, 1, "old briefing replaced");
  assert(t.putBriefing(once, "NEW").includes("NEW"));
  assert(t.putBriefing("plain note\n", "B").includes("plain note"));
  // an orphaned start marker (end deleted by hand) never makes blocks pile up
  let orphan = "---\nx: 1\n---\n<!-- briefing:start -->\nold\n\ntext\n";
  for (const b of ["B1", "B2", "B3"]) orphan = t.putBriefing(orphan, b);
  assert.strictEqual(orphan.split("<!-- briefing:end -->").length, 2, orphan);
  assert(orphan.includes("B3") && !orphan.includes("B2") && orphan.includes("text"), orphan);
  let lost = "a\n<!-- debrief:start -->\nold\n";
  for (const b of ["X", "Y"]) lost = t.putClosing(lost, `<!-- debrief:start -->\n${b}\n<!-- debrief:end -->`);
  assert(lost.includes("Y") && !lost.includes("\nX\n") && lost.includes("old"), lost);
  assert.strictEqual(typeof t.statusLine([{ title: null, start_time: "2026-12-07T10:00:00", end_time: "2026-12-07T11:00:00" }], null, Date.parse("2026-12-07T09:00:00")), "string");
  // AI output in the weekly review keeps its list but cannot embed anything
  assert.strictEqual(t.safeList("- done: report\n- ![x](http://t/p.gif) <img src=y>\n\n  * next"), "- done: report\n- !\\[x](http://t/p.gif) \\<img src=y>\n- next");
  // 3: foreign titles are defused in the daily note; plain() also escapes tags and comments
  const md = t.dailyMarkdown({ now: new Date(2026, 11, 7, 9), e: { status: "fulfilled", value: [{ title: "Party ![x](http://t/p.gif)", location: "<img src=x>", start_time: "2026-12-07T10:00:00", end_time: "2026-12-07T11:00:00" }] },
    t: { status: "fulfilled", value: [{ title: "#spam %%hide" }] }, p: null, m: null });
  assert(!/(^|[^\\])(!\[x\]|<img|#spam|%%hide)/m.test(md) && md.includes("\\<img") && md.includes("\\#spam"), md);
  // 4: a lost end marker never makes the next debrief swallow text
  const broken = "a\n<!-- debrief:start -->\nold\nkeep me\n";
  const next = t.putClosing(t.putClosing(broken, "<!-- debrief:start -->\nX\n<!-- debrief:end -->"), "<!-- debrief:start -->\nY\n<!-- debrief:end -->");
  assert(next.includes("keep me") && next.includes("Y") && !next.includes("\nX\n"), next);
  // 5: weekly review never overwrites an existing note
  assert.strictEqual(t.freePath(p => p === "R/W50.md" || p === "R/W50 (2).md", "R/W50.md"), "R/W50 (3).md");
  // 6+7: titles from notes or mail are never read as options
  assert.deepStrictEqual(t.addArgs("--list Foo", "n", "L"), ["add", "--notes", "n", "--list", "L", "--", "--list Foo"]);
  assert.deepStrictEqual(t.addArgs("x", "n", "", "message://1").slice(-4), ["--url", "message://1", "--", "x"]);
  // 8: odd CLI output is a rejected source, not a crashed dashboard
  assert.throws(() => t.list(null)); assert.throws(() => t.object(null)); assert.deepStrictEqual(t.list([1]), [1]);
  // 9: a running timer without task name does not throw
  assert.strictEqual(typeof t.statusLine([], { running: true, started_at: "2026-12-07T08:00:00" }, Date.parse("2026-12-07T09:00:00")), "string");
  // closing: an uninstalled source is left out, a running entry without duration is no NaN
  const c = t.closing({ status: "fulfilled", value: [] }, { status: "fulfilled", value: [{ duration_seconds: null, task: "a" }] }, null, null, new Date(2026, 11, 7, 18));
  assert(!c.includes("NaN") && !c.includes(t.T.dbHabits), c);
  assert(!t.meetingNote({ title: "T", start_time: "2026-12-07T14:00:00", end_time: "2026-12-07T15:00:00", attendees: [{}] }).includes("[object"));
  assert(!/[\x00-\x1f]/.test(t.fileName("a\x00b\x1fc"))); }

// AI providers: request shapes (no network)
{ const base = { ollamaUrl: "http://localhost:11434", model: "mistral:latest" };
  assert.strictEqual(t.aiRequest({ ...base }, "P", "x").url, "http://localhost:11434/api/generate");
  assert.throws(() => t.aiRequest({ ...base, aiProvider: "anthropic" }, "P", "x"), /Settings|Einstellungen/);
  const a = t.aiRequest({ ...base, aiProvider: "anthropic", aiKeys: { anthropic: "k" } }, "P", "x");
  assert.strictEqual(a.url, "https://api.anthropic.com/v1/messages"); assert.strictEqual(a.headers["x-api-key"], "k");
  assert.strictEqual(a.body.model, "claude-opus-5-5"); assert.strictEqual(a.body.system, "P"); assert.strictEqual(a.body.fallbacks, "default");
  assert.strictEqual(a.headers["anthropic-beta"], "server-side-fallback-2026-07-01");
  const h = t.aiRequest({ ...base, aiProvider: "anthropic", aiKeys: { anthropic: "k" }, aiModels: { anthropic: "claude-haiku-5-5" } }, "P", "x");
  assert.strictEqual(h.body.fallbacks, undefined, "no fallbacks for models without support");
  const o = t.aiRequest({ ...base, aiProvider: "openrouter", aiKeys: { openrouter: "k" } }, "P", "x");
  assert.strictEqual(o.url, "https://openrouter.ai/api/v1/chat/completions"); assert.strictEqual(o.headers.Authorization, "Bearer k"); assert.strictEqual(o.body.messages[0].role, "system");
  assert.throws(() => t.aiRequest({ ...base, aiProvider: "openai", aiKeys: { openai: "k" } }, "P", "x"), /model|Modell/);
  assert.strictEqual(t.aiParse("anthropic", { stop_reason: "end_turn", content: [{ type: "thinking", thinking: "" }, { type: "text", text: "Hi" }] }), "Hi");
  assert.throws(() => t.aiParse("anthropic", { stop_reason: "refusal", content: [] }), /declined|abgelehnt/);
  assert.strictEqual(t.aiParse("gemini", { choices: [{ message: { content: "Yo" } }] }), "Yo");
  assert(t.looksSensitive("I: Wie geht es?\nB: Gut.\nI: Und sonst?\nB: Auch.", null, null));
  assert(t.looksSensitive("kurz", { path: "Interviews/Mario.md" }, null));
  assert(t.looksSensitive("kurz", { path: "04 Beurteilung/Gutachten Muster.md" }, null));
  assert(!t.looksSensitive("Ein normaler Absatz über Change Management.", { path: "01 Module/Kapitel.md" }, null)); }

// relative library paths resolve against the vault folder
t.setVault("/v"); assert.strictEqual(t.expand("02 Literatur/b.json"), "/v/02 Literatur/b.json"); assert.strictEqual(t.expand("/abs/b.json"), "/abs/b.json"); assert.strictEqual(t.expand("~/x"), path.join(os.homedir(), "x")); t.setVault("");

// project log
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mc-")), f = path.join(dir, "stage.md");
fs.writeFileSync(f, "# Log\n- 01.01.2020: old\n"); t.appendLog(f, "New entry", new Date(2026, 10, 16));
assert(fs.readFileSync(f, "utf8").endsWith("- 16.11.2026: New entry\n"));
assert.strictEqual(t.logWeek([f], 7, new Date(2026, 10, 17)).length, 1);
assert.deepStrictEqual(t.logFiles({ logFiles: f, projectsDir: "" }), [f]);
assert.strictEqual(t.isoWeek(new Date(2026, 10, 16)), 47);
assert.deepStrictEqual(t.openTasks("- [ ] A\n- [x] B\n  - [ ] C"), ["A", "C"]);
const daily = t.dailyMarkdown({ now: new Date(2026, 10, 16, 9), e: { status: "fulfilled", value: [{ title: "Standup", start_time: "2026-11-16T09:30:00+01:00", end_time: "2026-11-16T10:00:00+01:00" }] }, t: null, m: null, p: null });
assert(daily.includes("## Events") && daily.includes("Standup") && !daily.includes("## Tasks"));
console.log("unit tests ok");

if (process.argv[2] === "--live") (async () => {
  const d = await t.gather({ postProfile: "" });
  for (const k of ["t", "e", "m", "p"]) console.log(k, d[k] === null ? "CLI not installed" : d[k].status, d[k] && d[k].value ? d[k].value.length : "");
  console.log("reference:", await t.fullReference({ cslFile: "" }, item));
  console.log("ai:", (await t.ollama({ ollamaUrl: "http://localhost:11434", model: "mistral:latest" }, t.PROMPTS.summary.p, "Obsidian is a note app. Plugins extend it. Everything stays local.")).slice(0, 200));
})().catch(e => { console.error(e); process.exit(1); });

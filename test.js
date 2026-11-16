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
const item = { id: "smithTitle2020", type: "book", title: "A Title", author: [{ family: "Smith", given: "Jane" }], issued: { "date-parts": [[2020]] }, publisher: "Pub" };
assert.strictEqual(t.citation({ citeStyle: "apa" }, item, "12"), "(Smith, 2020, p. 12)");
assert.strictEqual(t.citation({ citeStyle: "pandoc" }, item, ""), "[@smithTitle2020]");
assert.strictEqual(t.apaShort({ ...item, author: [{ family: "A" }, { family: "B" }, { family: "C" }] }).n, "A et al.");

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

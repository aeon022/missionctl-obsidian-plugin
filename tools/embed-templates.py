"""Bettet templates/<lang>/*.md in main.js ein (Block zwischen den Markern). Community-Plugins liefern nur main.js/manifest/styles aus."""
import json, pathlib, re
root = pathlib.Path(__file__).parent.parent
data = {lang.name: {f.stem: f.read_text() for f in sorted(lang.glob("*.md"))} for lang in sorted((root / "templates").iterdir()) if lang.is_dir()}
block = "// <templates>\nconst BUILTIN_TEMPLATES = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n// </templates>"
p = root / "main.js"; s = p.read_text()
s = re.sub(r"// <templates>[\s\S]*?// </templates>", lambda m: block, s) if "// <templates>" in s else s.replace("// ---------- helpers ----------", block + "\n\n// ---------- helpers ----------", 1)
p.write_text(s); print({k: list(v) for k, v in data.items()})

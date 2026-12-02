#!/usr/bin/env python3
"""Comment ratchet: count code comments per file and stop the count from growing.

usage: comment_ratchet.py count    [paths...]   list comments and totals
       comment_ratchet.py baseline [paths...]   write .comment-baseline.json
       comment_ratchet.py check    [paths...] [--update]
"""
import io, json, re, sys, tokenize
from pathlib import Path

BASELINE = Path(".comment-baseline.json")
SKIP_DIRS = {".git", ".venv", "venv", "node_modules", "build", "dist", "__pycache__", ".dart_tool",
             "target", ".next", "migrations", "fixtures", ".pytest_cache", ".ruff_cache"}
PRAGMA = re.compile(r"(type:\s*ignore|noqa|pragma|pylint:|eslint-|prettier-ignore|ts-ignore|ts-expect-error|istanbul|coding[:=]|^!|@license|SPDX-License)", re.I)
SLASH = {".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".java", ".kt", ".c", ".h", ".cpp", ".hpp", ".cs",
         ".go", ".rs", ".swift", ".dart", ".php", ".scss", ".css", ".mq5", ".mqh"}
HASH = {".sh", ".bash", ".rb", ".toml", ".yaml", ".yml", ".ps1", ".r"}
DASH = {".sql", ".lua"}

def files(paths):
    for p in map(Path, paths or ["."]):
        cands = [p] if p.is_file() else p.rglob("*")
        for f in cands:
            if f.is_file() and not (set(f.parts) & SKIP_DIRS):
                yield f

def py_comments(text):
    out = []
    try:
        for tok in tokenize.generate_tokens(io.StringIO(text).readline):
            if tok.type == tokenize.COMMENT:
                out.append((tok.start[0], tok.string))
    except (tokenize.TokenError, IndentationError, SyntaxError):
        pass
    return out

def c_like(text, ext):
    out, in_block = [], False
    for n, line in enumerate(text.splitlines(), 1):
        s = line.strip()
        if in_block:
            out.append((n, s))
            if "*/" in s: in_block = False
            continue
        if s.startswith("/*") or s.startswith("<!--"):
            out.append((n, s)); in_block = "*/" not in s and "-->" not in s; continue
        m = re.search(r"(^|[^:\"'])//(.*)$", line) if ext in SLASH else None
        if ext in HASH and s.startswith("#"): out.append((n, s)); continue
        if ext in DASH and s.startswith("--"): out.append((n, s)); continue
        if m and not re.search(r"https?:$", line[:m.start(2)].rstrip("/")): out.append((n, "//" + m.group(2)))
    return out

def comments(f):
    try: text = f.read_text(encoding="utf-8")
    except (UnicodeDecodeError, OSError): return []
    ext = f.suffix.lower()
    if ext == ".py": found = py_comments(text)
    elif ext in SLASH | HASH | DASH | {".html", ".vue", ".svelte", ".xml"}: found = c_like(text, ext)
    else: return []
    return [(n, c) for n, c in found if not PRAGMA.search(c.lstrip("#/*-! <"))]

def counts(paths):
    return {str(f).replace("\\", "/"): len(c) for f in files(paths) if (c := comments(f))}

def main(argv):
    if not argv: print(__doc__); return 2
    cmd, rest = argv[0], [a for a in argv[1:] if not a.startswith("--")]
    if cmd == "count":
        total = 0
        for f in files(rest):
            for n, c in comments(f):
                print(f"{f}:{n}: {c[:120]}"); total += 1
        nfiles = len(counts(rest))
        print(f"\nTOTAL comment lines: {total} in {nfiles} files (lines shed if all deleted: {total})")
        return 0
    if cmd == "baseline":
        BASELINE.write_text(json.dumps(counts(rest), indent=2, sort_keys=True) + "\n")
        print(f"wrote {BASELINE}"); return 0
    if cmd == "check":
        base = json.loads(BASELINE.read_text()) if BASELINE.exists() else {}
        now, bad = counts(rest), []
        for f, n in now.items():
            if n > base.get(f, 0):
                bad.append(f"{f}: {n} comments (allowed {base.get(f, 0)})")
        if bad:
            print("Comment ratchet failed. Don't explain code in comments: fix the root cause.\n"
                  "A real, non-obvious decision goes in docs/adr/ instead.\n  " + "\n  ".join(bad))
            return 1
        if "--update" in argv:
            tightened = {f: min(n, now.get(f, 0)) for f, n in base.items() if now.get(f, 0) > 0}
            BASELINE.write_text(json.dumps(tightened, indent=2, sort_keys=True) + "\n")
        print("Comment ratchet ok."); return 0
    print(__doc__); return 2

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

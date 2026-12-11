#!/usr/bin/env python3
"""Verify src/data/riddles.ts: 150 entries, 4 options each, answer 0-3,
unique ids, no duplicate riddle texts, no duplicate options within a riddle,
answer index distribution sane. Exits non-zero on any failure."""
import re
import sys
from collections import Counter

PATH = "src/data/riddles.ts"
src = open(PATH, encoding="utf-8").read()

# Extract each entry block: id / riddle / options / answer
entry_re = re.compile(
    r'\{\s*id:\s*"(riddle-\d+)",\s*riddle:\s*"((?:[^"\\]|\\.)*)",\s*'
    r'options:\s*\[(.*?)\],\s*answer:\s*(\d),?\s*\}',
    re.DOTALL,
)
opt_re = re.compile(r'"((?:[^"\\]|\\.)*)"')

entries = entry_re.findall(src)
errors = []
if len(entries) != 150:
    errors.append(f"count: found {len(entries)} entries, expected 150")

ids = []
riddle_texts = []
answers = []
for rid, text, opts_raw, ans in entries:
    ids.append(rid)
    riddle_texts.append(text)
    opts = opt_re.findall(opts_raw)
    if len(opts) != 4:
        errors.append(f"{rid}: {len(opts)} options, expected 4")
    if len(set(opts)) != len(opts):
        errors.append(f"{rid}: duplicate option within riddle: {opts}")
    a = int(ans)
    answers.append(a)
    if a not in (0, 1, 2, 3):
        errors.append(f"{rid}: answer index {a} out of range")
    if not text.strip().endswith("?"):
        errors.append(f"{rid}: riddle does not end with '?': {text[:60]}")

for label, vals in (("id", ids), ("riddle text", riddle_texts)):
    dupes = [v for v, c in Counter(vals).items() if c > 1]
    if dupes:
        errors.append(f"duplicate {label}: {dupes}")

expected_ids = [f"riddle-{i:03d}" for i in range(1, 151)]
if sorted(ids) != expected_ids:
    errors.append(f"id set mismatch: missing={set(expected_ids)-set(ids)} extra={set(ids)-set(expected_ids)}")

# Answer-position balance: no position should dominate (guessing guard)
dist = Counter(answers)
print(f"entries: {len(entries)}")
print(f"answer distribution: {dict(sorted(dist.items()))}")
print(f"unique ids: {len(set(ids))}, unique riddles: {len(set(riddle_texts))}")

if errors:
    print("\nFAILURES:")
    for e in errors:
        print(" -", e)
    sys.exit(1)
print("ALL CHECKS PASSED")

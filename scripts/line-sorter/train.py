"""Trains the line sorter and writes js/logic/line-sorter-weights.js.

A plain word-count model (logistic regression). Needs Python with numpy, scipy and scikit-learn; none of it ships in the app.
Run from the project folder:
    node scripts/line-sorter/features.mjs
    python3 scripts/line-sorter/train.py            (shows the score only)
    python3 scripts/line-sorter/train.py --write    (also writes the weights)
"""
import base64
import json
import pathlib
import sys

import numpy as np
from scipy.sparse import csr_matrix
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupKFold

BUCKETS = 65536
STRENGTH = 3.0
LABELS = ["job", "detail", "info"]
here = pathlib.Path(__file__).parent
rows = json.loads((here / "features.json").read_text())
y = np.array([r["y"] for r in rows])
groups = np.array([r["g"] for r in rows])
i = [n for n, r in enumerate(rows) for _ in r["x"]]
j = [b for r in rows for b in r["x"]]
X = csr_matrix((np.ones(len(i)), (i, j)), shape=(len(rows), BUCKETS))
X.data[:] = 1


def fit(rows_x, rows_y):
    return LogisticRegression(C=STRENGTH, max_iter=3000).fit(rows_x, rows_y)


# Whole assignments are held out, so a line is never scored by a model that saw its neighbours.
guess = np.zeros(len(rows), int)
for train, test in GroupKFold(8).split(X, y, groups):
    guess[test] = fit(X[train], y[train]).predict(X[test])
print(f"{len(rows)} lines. Right on held-out assignments: {(guess == y).mean():.1%}")
for n, name in enumerate(LABELS):
    print(f"  {name}: found {(guess[y == n] == n).mean():.0%}, right when said {(y[guess == n] == n).mean():.0%}")

if "--write" in sys.argv:
    model = fit(X, y)
    weights = model.coef_.T.copy()
    weights[rows[0]["x"][0]] += model.intercept_  # the first feature is in every line
    scale = np.abs(weights).max() / 127
    packed = base64.b64encode(np.round(weights / scale).astype(np.int8).tobytes()).decode()
    out = here.parent.parent / "js/logic/line-sorter-weights.js"
    head = out.read_text().split("export const BUCKETS")[0]
    tail = out.read_text().split('";\n', 1)[1]
    out.write_text(f'{head}export const BUCKETS = {BUCKETS};\nexport const SCALE = {scale:.6f};\nconst PACKED =\n  "{packed}";\n{tail}')
    print(f"Wrote {out.name}, {len(packed) // 1024} KB")

import json
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from dock import model  # noqa: E402

cfg = model.load()
COL = {"fifo": "#1f6b8f", "cutoff": "#6aa5c2", "zone": "#c2691a", "window": "#14202a"}
lad = {k: model.ladder(k, cfg) for k in cfg["rules"]}

fig, ax = plt.subplots(figsize=(8.6, 4.8), dpi=170)
fig.patch.set_facecolor("#eef2f5"); ax.set_facecolor("#eef2f5")
ax.axhline(cfg["target"] * 100, color="#8a9aa6", lw=1.3, ls=(0, (5, 4)), zorder=2)
ax.text(cfg["team"][0] + .2, cfg["target"] * 100 + 1.4,
        f"the {int(cfg['target']*100)}% the brands are promised", color="#51697a", fontsize=9.5)
for k, rows in lad.items():
    x = [r["pickers"] for r in rows]
    y = [r["sla"] * 100 for r in rows]
    ax.plot(x, y, lw=2.1, color=COL[k], zorder=3, label=cfg["rules"][k]["name"])
for k in ("fifo", "window"):
    n = next(r for r in lad[k] if r["sla"] >= cfg["target"])
    ax.scatter([n["pickers"]], [n["sla"] * 100], s=58, color=COL[k], zorder=5,
               edgecolor="#eef2f5", linewidth=1.6)
    ax.annotate(f"{n['pickers']} pickers", (n["pickers"], n["sla"] * 100),
                xytext=(-6, 10) if k == "window" else (6, 10),
                textcoords="offset points", color=COL[k], fontsize=11, fontweight="bold")
ax.set_xlabel("pickers on the floor", color="#486070", fontsize=10.5)
ax.set_ylabel("orders on the van they were promised, %", color="#486070", fontsize=10.5)
ax.set_title("Chasing the cut-off costs seven people",
             color="#14202a", fontsize=13.5, fontweight="bold", loc="left", pad=12)
ax.set_xlim(cfg["team"][0] - .5, cfg["team"][-1] + .5)
leg = ax.legend(loc="lower right", frameon=False, fontsize=9.6, labelcolor="linecolor",
                handlelength=1.6, borderpad=.2, labelspacing=.45)
for s in ("top", "right"):
    ax.spines[s].set_visible(False)
for s in ("left", "bottom"):
    ax.spines[s].set_color("#bccbd5")
ax.tick_params(colors="#486070", labelsize=9.5)
ax.grid(axis="y", color="#dde5ea", lw=.9)
ax.set_axisbelow(True)
fig.tight_layout()
out = Path(__file__).resolve().parents[1] / "docs" / "ladder.png"
fig.savefig(out, facecolor=fig.get_facecolor())
print("wrote", out)

rows = model.table(cfg)
(Path(__file__).resolve().parents[1] / "reports" / "results.json").write_text(json.dumps(
    {"rules": [{k: r[k] for k in ("rule", "name", "sla", "late", "walkMin", "cost")} for r in rows],
     "ladder": lad,
     "need": {k: next((r for r in lad[k] if r["sla"] >= cfg["target"]), None) for k in lad}}, indent=1))

import json

from . import model

cfg = model.load()
rows = model.table(cfg)
w = max(len(r["name"]) for r in rows)
print(f"{'rule'.ljust(w)}   orders   on time   missed   tomorrow   SLA%   walk h   Rs/day")
for r in rows:
    print(f"{r['name'].ljust(w)}  {r['orders']:7.0f}  {r['onTime']:8.0f}  {r['late']:7.0f}"
          f"  {r['tomorrow']:9.0f}  {r['sla']*100:5.1f}  {r['walkMin']/60:6.1f}  {r['cost']:7.0f}")
b = model.best(cfg)
print(f"\nbest: {b['name']}, {b['sla']*100:.1f}% on time at Rs {b['cost']:.0f} a day")
print("\nvans out:")
for r in rows:
    print(f"  {r['name'].ljust(w)} " + "  ".join(f"{v:5.0f}" for v in r["perVan"]))
print("\nteam size needed for " + str(int(cfg["target"] * 100)) + "% on time:")
lad = {}
for r in rows:
    lad[r["rule"]] = model.ladder(r["rule"], cfg)
    n = next((x for x in lad[r["rule"]] if x["sla"] >= cfg["target"]), None)
    print(f"  {r['name'].ljust(w)} " + (f"{n['pickers']:2d} pickers, Rs {n['cost']:.0f} a day"
          if n else f"more than {cfg['team'][-1]} pickers"))
(model.ROOT / "web" / "data.json").write_text(json.dumps(
    {"cfg": cfg, "rows": rows, "ladder": lad}, indent=1))

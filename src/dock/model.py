"""A shared fulfilment floor, and three vans that leave whether you are ready or not.

Every order belongs to a brand, sits in one of eight aisles, and has to be on a
particular van. Picking the nearest aisle saves steps. Picking the nearest cut-off
saves the order. They are not the same list.

Textbook arithmetic. Every number in config.yml is made up.
"""
import random
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[2]


def load(path=None):
    p = Path(path) if path else ROOT / "config.yml"
    return yaml.safe_load(p.read_text())


def shape(cfg):
    """How the day's arrivals are spread across the ten hours."""
    h = cfg["hours"]
    flat = (1 - cfg["rush"]) / h
    out = []
    for i in range(h):
        out.append(flat + (cfg["rush"] / 3 if h - 4 <= i < h - 1 else 0))
    t = sum(out)
    return [x / t for x in out]


def van(placed, cfg):
    """The first cut-off an order placed at this hour can still make."""
    for c in cfg["cutoffs"]:
        if placed <= c - 0.5:
            return c
    return None  # after the last van: it goes tomorrow, no matter what


def arrive(cfg, rng):
    """The day's orders: when each came in, which aisle, which brand, which van."""
    sh = shape(cfg)
    out = []
    for i, s in enumerate(sh):
        n = int(round(cfg["perHour"] * cfg["hours"] * s))
        for _ in range(n):
            at = 9 + i + rng.random()
            out.append({
                "at": at, "zone": rng.randrange(cfg["zones"]),
                "brand": rng.randrange(cfg["brands"]), "van": van(at, cfg),
                "done": None,
            })
    out.sort(key=lambda o: o["at"])
    return out


def calm_arrive(cfg):
    """The same day every time: no luck in it, so the JS twin can be checked."""
    sh = shape(cfg)
    out, k = [], 0
    for i, s in enumerate(sh):
        n = int(round(cfg["perHour"] * cfg["hours"] * s))
        for j in range(n):
            at = 9 + i + (j + 0.5) / n
            out.append({
                "at": at, "zone": k % cfg["zones"], "brand": k % cfg["brands"],
                "van": van(at, cfg), "done": None,
            })
            k += 1
    out.sort(key=lambda o: o["at"])
    return out


def pick_next(rule, waiting, here, now, cfg):
    """Choose the next trip: which orders, and which aisles it has to visit.

    The two urgency rules take orders in priority order wherever they sit, so one
    trolley crosses several aisles. The two batching rules fill the trolley from one
    aisle, which is fewer steps but ignores which van the orders are on.
    """
    live = [o for o in waiting if o["van"] is not None]
    if not live:
        return [], here
    if rule == "fifo":
        take = live[:cfg["batch"]]
        return take, take[-1]["zone"]
    if rule == "cutoff":
        # an order whose van has already gone is no longer urgent: it goes last
        take = sorted(live, key=lambda o: (o["van"] <= now, o["van"], o["at"]))[:cfg["batch"]]
        return take, take[-1]["zone"]
    if rule == "zone":
        # the aisle with the most waiting work, starting with the one we are in
        best, n = here, -1
        for zz in range(cfg["zones"]):
            c = sum(1 for o in live if o["zone"] == zz) + (0.5 if zz == here else 0)
            if c > n:
                best, n = zz, c
        take = [o for o in live if o["zone"] == best][:cfg["batch"]]
        return take, best
    if rule == "window":
        # only orders for the next van that is still catchable, then the fullest aisle
        nxt = [c for c in cfg["cutoffs"] if c > now]
        catch = [o for o in live if o["van"] > now] or live
        due = [o for o in catch if nxt and o["van"] == nxt[0]] or catch
        best, n = here, -1
        for zz in range(cfg["zones"]):
            c = sum(1 for o in due if o["zone"] == zz) + (0.5 if zz == here else 0)
            if c > n:
                best, n = zz, c
        z = best
        live = due
        take = [o for o in live if o["zone"] == z][:cfg["batch"]]
        return take, z
    raise ValueError(rule)


def day(rule, cfg, seed=0):
    """One day on the floor. seed < 0 gives the calm, luck-free day."""
    orders = calm_arrive(cfg) if seed < 0 else arrive(cfg, random.Random(seed))
    waiting, picked = [], []
    free = [{"at": 9.0, "zone": i % cfg["zones"]} for i in range(cfg["pickers"])]
    packFree = [9.0] * cfg["packers"]
    walked = 0
    i = 0
    end = 9 + cfg["hours"]
    while True:
        p = min(free, key=lambda x: x["at"])
        now = p["at"]
        while i < len(orders) and orders[i]["at"] <= now:
            waiting.append(orders[i]); i += 1
        if now > end and not waiting:
            break
        if now > end + 2:
            break
        take, z = pick_next(rule, waiting, p["zone"], now, cfg)
        if not take:
            p["at"] = orders[i]["at"] if i < len(orders) else end + 3
            continue
        # one walk for each aisle the trip has to visit, bar the one we stand in
        seen = {o["zone"] for o in take}
        walk = cfg["walkMin"] * (len(seen) - (1 if p["zone"] in seen else 0))
        walked += walk
        mins = walk + cfg["pickMin"] * len(take)
        p["at"] = now + mins / 60.0
        p["zone"] = z
        for o in take:
            waiting.remove(o)
            k = min(range(cfg["packers"]), key=lambda j: packFree[j])
            start = max(packFree[k], p["at"])
            packFree[k] = start + cfg["packMin"] / 60.0
            o["done"] = packFree[k]
            picked.append(o)
    late = sum(1 for o in orders if o["done"] is None or o["done"] > o["van"]
               if o["van"] is not None)
    tomorrow = sum(1 for o in orders if o["van"] is None)
    onTime = len(orders) - tomorrow - late
    hours = cfg["pickers"] * cfg["hours"]
    cost = late * cfg["lateRs"] + hours * cfg["hourRs"]
    return {
        "rule": rule, "name": cfg["rules"][rule]["name"], "orders": len(orders),
        "onTime": onTime, "late": late, "tomorrow": tomorrow,
        "sla": onTime / max(1, len(orders) - tomorrow),
        "walkMin": walked, "cost": cost,
        "perVan": [sum(1 for o in orders if o["van"] == c and o["done"]
                       and o["done"] <= c) for c in cfg["cutoffs"]],
    }


def average(rule, cfg):
    keys = ["orders", "onTime", "late", "tomorrow", "sla", "walkMin", "cost"]
    tot = {k: 0.0 for k in keys}
    vans = [0.0] * len(cfg["cutoffs"])
    for s in range(cfg["runs"]):
        r = day(rule, cfg, seed=s)
        for k in keys:
            tot[k] += r[k]
        for j, v in enumerate(r["perVan"]):
            vans[j] += v
    out = {k: tot[k] / cfg["runs"] for k in keys}
    out["perVan"] = [v / cfg["runs"] for v in vans]
    out["rule"] = rule
    out["name"] = cfg["rules"][rule]["name"]
    return out


def with_pickers(cfg, n):
    c = dict(cfg)
    c["pickers"] = n
    return c


def ladder(rule, cfg=None, runs=None):
    """What each team size buys under this rule."""
    cfg = cfg or load()
    out = []
    for n in cfg["team"]:
        c = with_pickers(cfg, n)
        c["runs"] = runs or cfg["ladderRuns"]
        r = average(rule, c)
        out.append({"pickers": n, "sla": r["sla"], "cost": r["cost"], "late": r["late"]})
    return out


def need(rule, cfg=None, target=None):
    """The smallest team that hits the service target under this rule."""
    cfg = cfg or load()
    target = target or cfg["target"]
    for row in ladder(rule, cfg):
        if row["sla"] >= target:
            return row
    return None


def table(cfg=None):
    cfg = cfg or load()
    return [average(k, cfg) for k in cfg["rules"]]


def best(cfg=None):
    cfg = cfg or load()
    return min(table(cfg), key=lambda r: r["cost"])

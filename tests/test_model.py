import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from dock import model  # noqa: E402

CFG = model.load()


def test_the_day_adds_up_to_one():
    assert abs(sum(model.shape(CFG)) - 1) < 1e-9


def test_the_afternoon_is_the_busy_part():
    sh = model.shape(CFG)
    assert sum(sh[-4:-1]) > sum(sh[:3])


def test_an_order_goes_on_the_first_van_it_can_catch():
    assert model.van(9.0, CFG) == CFG["cutoffs"][0]
    assert model.van(12.9, CFG) == CFG["cutoffs"][1]
    assert model.van(18.9, CFG) is None


def test_the_calm_day_is_the_same_every_time():
    assert model.day("zone", CFG, seed=-1) == model.day("zone", CFG, seed=-7)


def test_every_order_is_counted_once():
    for k in CFG["rules"]:
        d = model.day(k, CFG, seed=-1)
        assert d["onTime"] + d["late"] + d["tomorrow"] == d["orders"]


def test_urgency_rules_walk_much_further():
    urgent = model.day("fifo", CFG, seed=-1)["walkMin"]
    batched = model.day("zone", CFG, seed=-1)["walkMin"]
    assert urgent > batched * 1.4


def test_batching_by_aisle_beats_picking_by_urgency():
    rows = {r["rule"]: r for r in model.table(CFG)}
    assert min(rows["zone"]["sla"], rows["window"]["sla"]) > \
        max(rows["fifo"]["sla"], rows["cutoff"]["sla"]) + 0.1


def test_the_cut_off_rule_beats_plain_first_in_first_out():
    rows = {r["rule"]: r for r in model.table(CFG)}
    assert rows["cutoff"]["sla"] > rows["fifo"]["sla"]


def test_more_pickers_never_make_service_worse():
    lad = model.ladder("window", CFG)
    sla = [round(x["sla"], 3) for x in lad]
    assert sla == sorted(sla)


def test_batching_hits_the_promise_with_far_fewer_people():
    urgent = model.need("fifo", CFG)
    batched = model.need("window", CFG)
    assert batched is not None and urgent is not None
    assert urgent["pickers"] - batched["pickers"] >= 5


def test_orders_after_the_last_van_are_not_counted_late():
    d = model.day("window", CFG, seed=-1)
    assert d["tomorrow"] > 0
    assert d["sla"] == d["onTime"] / (d["orders"] - d["tomorrow"])


def test_a_bigger_team_costs_more_labour():
    lad = model.ladder("zone", CFG)
    assert lad[-1]["cost"] > lad[0]["cost"] or lad[-1]["late"] < lad[0]["late"]


def test_the_page_works_out_the_same_day_as_python():
    """The JS in web/model.js must agree with this file, order for order."""
    import json
    import subprocess

    want = {}
    for k in CFG["rules"]:
        d = model.day(k, CFG, seed=-1)
        want[k] = [d["onTime"], d["late"], d["tomorrow"], round(d["walkMin"], 6)]
    js = """
    import {day} from '../web/model.js'
    const c = JSON.parse(process.argv[2]), out = {}
    for (const k of Object.keys(c.rules)) {
      const d = day(k, c, -1)
      out[k] = [d.onTime, d.late, d.tomorrow, Math.round(d.walkMin * 1e6) / 1e6]
    }
    console.log(JSON.stringify(out))
    """
    p = model.ROOT / "tests" / "_twin.mjs"
    p.write_text(js)
    out = subprocess.run(["node", str(p), json.dumps(CFG)], cwd=model.ROOT,
                         capture_output=True, text=True, check=True).stdout
    p.unlink()
    assert json.loads(out) == want

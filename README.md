# The last van

**One shared fulfilment floor, fourteen D2C brands, three courier cut-offs. Which orders
do the pickers take next?**

The obvious answer is whatever is most urgent. On a floor where walking is most of the
work, that is the expensive answer: it costs seven extra pickers to keep the same promise.

Live: **https://harshpaswanpro.github.io/last-van/**

![what each team size buys](docs/ladder.png)

## The floor

Two thousand orders a day, 42% of them in the afternoon push. Fourteen brands, eight
aisles, nine packers. A picker takes about 1.9 minutes an order once standing at the right
aisle, 2.6 minutes to walk to another one, and carries twelve orders a trip. Vans leave at
1:00, 4:30 and 7:00. An order is on time if it leaves on the first van it could have caught
when it came in.

| what the pickers take next | on time | missed | hours walking |
| --- | ---: | ---: | ---: |
| Oldest order first | 51.8% | 936 | 55.7 |
| Nearest cut-off first | 59.5% | 785 | 55.7 |
| Batch by aisle: fewest steps | 79.3% | 403 | 34.7 |
| **Batch by aisle, inside the next cut-off** | **80.2%** | **385** | **34.0** |

## What comes out of it

- **Chasing the cut-off makes you miss more cut-offs.** A trolley of twelve urgent orders
  is spread across all eight aisles, so one trip walks eight times. A trolley filled from
  one aisle walks once. The urgency rules spend 56 hours a day walking against 34.
- **Seven people.** To hit the 95% the brands are promised, batching by aisle needs
  **12 pickers**; picking the oldest order first needs **19**. Same orders, same racking,
  same promise — about **₹42 lakh a year of labour on one floor**.
- **The cut-off window is a rounding error once you batch.** Restricting the trolley to
  orders still catchable on the next van adds 0.9 points. Free to add, so worth having,
  but the money was in the batching.

## Running it

```
pip install pyyaml pytest
python -m src.dock           # the table, the team ladder, and web/data.json
python -m pytest tests -q    # 13 tests, including a Python/JS twin check
python assets/figure.py      # docs/ladder.png and reports/results.json
node web/build.mjs           # the page in docs/
```

`src/dock/model.py` and `web/model.js` are the same simulation in two languages. A test
runs the same luck-free day through both and compares them order for order.

## What to be careful about

The walking time, the pick rate, the arrival shape and the cost of a missed dispatch are
numbers I chose, and the eight aisles are even in size, which no real floor is. A real
centre already has this: the timestamp on every scan, the location of every pick face and
the cut-off on every order. A fortnight of that would replace the whole model. Nothing here
is advice for a real operation.

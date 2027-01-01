// The same arithmetic as src/dock/model.py. Keep the two in step.

export function shape(c) {
  const h = c.hours, flat = (1 - c.rush) / h, out = []
  for (let i = 0; i < h; i++) out.push(flat + (h - 4 <= i && i < h - 1 ? c.rush / 3 : 0))
  const t = out.reduce((a, b) => a + b, 0)
  return out.map(x => x / t)
}

export function van(at, c) {
  for (const k of c.cutoffs) if (at <= k - 0.5) return k
  return null
}

export function calmArrive(c) {
  const sh = shape(c), out = []
  let k = 0
  for (let i = 0; i < sh.length; i++) {
    const n = Math.round(c.perHour * c.hours * sh[i])
    for (let j = 0; j < n; j++) {
      out.push({ at: 9 + i + (j + 0.5) / n, zone: k % c.zones, brand: k % c.brands,
                 van: van(9 + i + (j + 0.5) / n, c), done: null })
      k++
    }
  }
  out.sort((a, b) => a.at - b.at)
  return out
}

export function arrive(c, rnd) {
  const sh = shape(c), out = []
  for (let i = 0; i < sh.length; i++) {
    const n = Math.round(c.perHour * c.hours * sh[i])
    for (let j = 0; j < n; j++) {
      const at = 9 + i + rnd()
      out.push({ at, zone: Math.floor(rnd() * c.zones), brand: Math.floor(rnd() * c.brands),
                 van: van(at, c), done: null })
    }
  }
  out.sort((a, b) => a.at - b.at)
  return out
}

function fullest(list, here, c) {
  let best = here, n = -1
  for (let z = 0; z < c.zones; z++) {
    let k = (z === here ? .5 : 0)
    for (const o of list) if (o.zone === z) k++
    if (k > n) { best = z; n = k }
  }
  return best
}

export function pickNext(rule, waiting, here, now, c) {
  const live = waiting.filter(o => o.van !== null)
  if (!live.length) return [[], here]
  if (rule === 'fifo') { const t = live.slice(0, c.batch); return [t, t[t.length - 1].zone] }
  if (rule === 'cutoff') {
    const s = live.slice().sort((a, b) =>
      (a.van <= now) - (b.van <= now) || a.van - b.van || a.at - b.at).slice(0, c.batch)
    return [s, s[s.length - 1].zone]
  }
  if (rule === 'zone') {
    const z = fullest(live, here, c)
    return [live.filter(o => o.zone === z).slice(0, c.batch), z]
  }
  if (rule === 'window') {
    const nxt = c.cutoffs.filter(k => k > now)
    let catchable = live.filter(o => o.van > now); if (!catchable.length) catchable = live
    let due = nxt.length ? catchable.filter(o => o.van === nxt[0]) : []
    if (!due.length) due = catchable
    const z = fullest(due, here, c)
    return [due.filter(o => o.zone === z).slice(0, c.batch), z]
  }
  throw new Error(rule)
}

export function day(rule, c, seed = -1, rnd = null) {
  const orders = seed < 0 ? calmArrive(c) : arrive(c, rnd)
  const waiting = []
  const free = []
  for (let i = 0; i < c.pickers; i++) free.push({ at: 9, zone: i % c.zones })
  const packFree = new Array(c.packers).fill(9)
  let walked = 0, i = 0
  const end = 9 + c.hours
  const trips = []
  for (;;) {
    let p = free[0]
    for (const f of free) if (f.at < p.at) p = f
    const now = p.at
    while (i < orders.length && orders[i].at <= now) waiting.push(orders[i++])
    if (now > end && !waiting.length) break
    if (now > end + 2) break
    const [take, z] = pickNext(rule, waiting, p.zone, now, c)
    if (!take.length) { p.at = i < orders.length ? orders[i].at : end + 3; continue }
    const seen = new Set(take.map(o => o.zone))
    const walk = c.walkMin * (seen.size - (seen.has(p.zone) ? 1 : 0))
    walked += walk
    p.at = now + (walk + c.pickMin * take.length) / 60
    p.zone = z
    trips.push({ at: now, zone: z, n: take.length, aisles: seen.size })
    for (const o of take) {
      waiting.splice(waiting.indexOf(o), 1)
      let k = 0
      for (let j = 1; j < c.packers; j++) if (packFree[j] < packFree[k]) k = j
      packFree[k] = Math.max(packFree[k], p.at) + c.packMin / 60
      o.done = packFree[k]
    }
  }
  let late = 0, tomorrow = 0
  for (const o of orders) {
    if (o.van === null) tomorrow++
    else if (o.done === null || o.done > o.van) late++
  }
  const onTime = orders.length - tomorrow - late
  const cost = late * c.lateRs + c.pickers * c.hours * c.hourRs
  return {
    rule, name: c.rules[rule].name, orders: orders.length, onTime, late, tomorrow,
    sla: onTime / Math.max(1, orders.length - tomorrow), walkMin: walked, cost, trips,
    perVan: c.cutoffs.map(k => orders.filter(o => o.van === k && o.done && o.done <= k).length),
  }
}

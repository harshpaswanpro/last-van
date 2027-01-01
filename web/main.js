import { play } from './case.js'
import { floor_ } from './scene.js'
import { day } from './model.js'
import D from './data.json'
const C = D.cfg, N = Math.round
const RULES = Object.keys(C.rules).map(k => [k, C.rules[k].name])
const ROWS = Object.fromEntries(D.rows.map(r => [r.rule, r]))
const LAD = D.ladder
const DAYS = [
  ['An ordinary Tuesday', 'Two thousand orders, fourteen brands, nine pickers on the floor. Three vans leave at one, half past four and seven.'],
  ['The same floor again', 'Same day, same orders. This time watch the walking, not the picking.'],
  ['Last one', 'Now the question is not which rule, but how many people each rule needs to keep the promise.'],
]
const need = k => LAD[k].find(x => x.sla >= C.target)

play({
  repo: 'last-van', world: floor_, look: { exposure: 1.04, bloom: .34, threshold: .86, vignette: .3 }, env: .85, bakeAt: [0, 6, 10],
  first: { busy: 9, head: 'orders out today', big: 0, sub: 'before the doors open', note: '', vans: [0, 0, 0], hot: -1 },
  replay: 'Run another day', free: .5,
  views: {
    intro: t => t ? [[11, 7.4, 5.5], [-6, 1.6, -11], 60] : [[9, 7.0, 5.0], [-5, 1.6, -11], 58],
    play: t => t ? [[8.5, 6.2, 3.0], [-6, 1.4, -12], 60] : [[7, 6.0, 3.0], [-5, 1.4, -12], 58],
    story: t => t ? [[10, 7.0, 4.5], [-6, 1.6, -11], 60] : [[12, 7.2, 6.0], [-6, 1.6, -11], 58],
  },
  game(api) {
    let i = 0, k = 0, team = C.pickers; const ok = []
    const show = lock => {
      const h = api.html(`<div class="pk"><span>What the pickers take next</span>${RULES.map((q, m) =>
        `<button data-n="${m}" aria-pressed="${k === m}" ${lock ? 'disabled' : ''}>${q[1]}</button>`).join('')}</div>
      <div class="ex"><span>On the floor</span><b>${team} pickers</b><small>${C.perHour * C.hours} orders &middot; ${C.brands} brands &middot; ${C.zones} aisles<div class="tg">${[9, 12, 15, 19].map(n =>
        `<button class="tm" data-t="${n}" aria-pressed="${team === n}" ${lock ? 'disabled' : ''}>${n}</button>`).join('')}</div></small></div>`)
      h.querySelectorAll('.pk button').forEach(btn => btn.onclick = () => {
        k = +btn.dataset.n; api.snd.tone([440], 'sine', .1, .04, .1); show()
      })
      h.querySelectorAll('.tm').forEach(btn => btn.onclick = () => {
        team = +btn.dataset.t; api.snd.tone([team > 12 ? 587 : 392], 'sine', .1, .04, .1)
        api.set({ busy: team }); show()
      })
    }
    const ask = () => {
      api.dots(3, i, ok)
      api.set({ busy: team, big: 0, head: 'orders out today', sub: DAYS[i][0].toLowerCase(), note: '', vans: [0, 0, 0], hot: -1 })
      show(); api.say(DAYS[i][0], DAYS[i][1]); api.acts([['Start the shift', go, 'go']], false)
    }
    const go = () => {
      show(true)
      const cfg = Object.assign({}, C, { pickers: team })
      const r = day(RULES[k][0], cfg, -1)
      api.say('Nine to seven', 'The markers are pickers walking the aisles. Each dock lamp turns amber while its van loads and green once it has gone.')
      api.acts([])
      const trips = r.trips
      api.set({
        go: true, t: 0, rate: .085, busy: team,
        step: t => {
          const clock = 9 + t * C.hours
          let out = 0, vans = [0, 0, 0], hot = -1
          for (let v = 0; v < 3; v++) {
            if (clock >= C.cutoffs[v]) vans[v] = r.perVan[v]
            else if (hot < 0) hot = v
          }
          for (const tr of trips) if (tr.at <= clock) out += tr.n
          const walked = trips.filter(x => x.at <= clock).reduce((a, x) => a + x.aisles, 0)
          api.set({
            vans, hot, head: 'picked so far', big: out, pc: false,
            sub: (clock < 12 ? N(clock) + ' a.m.' : (clock < 13 ? '12 noon' : N(clock - 12) + ' p.m.')),
            note: `${walked} aisle walks so far`,
          })
          if (hot >= 0 && clock > C.cutoffs[Math.max(0, hot - 1)] - .03 && clock < C.cutoffs[Math.max(0, hot - 1)] + .03) api.snd.tone([330, 262], 'sine', .2, .05, .12)
        },
        done: () => {
          api.set({
            vans: r.perVan, hot: -1, head: 'left on the right van', big: r.sla * 100, pc: true,
            sub: RULES[k][1].toLowerCase(),
            note: `${N(r.late)} missed their van \u00b7 ${N(r.walkMin / 60)} hours walking`,
          })
          ok[i] = r.sla >= C.target
          api.dots(3, i, ok)
          const best = Object.keys(C.rules).map(q => day(q, cfg, -1)).reduce((a, b) => (b.sla > a.sla ? b : a))
          api.say('End of shift', `${RULES[k][1]} with ${team} pickers put ${N(r.sla * 1000) / 10}% of the day's orders on the van they were promised. ${N(r.late)} missed. The best rule on this floor with this team manages ${N(best.sla * 1000) / 10}%.`)
          api.acts([['See the answer', api.story, 'go'], [i < 2 ? 'Next day' : 'Start again', () => { i++; if (i > 2) { i = 0; ok.length = 0 } ask() }]], true)
        },
      })
    }
    ask()
  },
  steps: [
    [`${N(ROWS.fifo.walkMin / 60)} hours`, 'a day spent walking, against ' + N(ROWS.zone.walkMin / 60) + ' for the same work batched by aisle',
      `A trolley of twelve urgent orders is scattered across all ${C.zones} aisles, so the trip walks ${C.zones} times. A trolley filled from one aisle walks once. Walking, not picking, is what the floor is short of.`,
      { busy: 9, head: 'walking', big: N(ROWS.fifo.walkMin / 60), pc: false, sub: 'hours a day, oldest order first', note: 'the same orders, picked in arrival order', vans: [0, 0, 0], hot: 0 }],
    [`${N(ROWS.zone.sla * 1000) / 10}% against ${N(ROWS.fifo.sla * 1000) / 10}%`, 'of orders on the van they were promised',
      `Chasing the cut-off makes you miss more cut-offs. With the same nine people, batching by aisle got ${N(ROWS.zone.onTime - ROWS.fifo.onTime)} more orders out on the right van than picking the oldest first did, and ${N(ROWS.zone.onTime - ROWS.cutoff.onTime)} more than picking the most urgent.`,
      { busy: 9, head: 'on the right van', big: ROWS.zone.sla * 100, pc: true, sub: 'batch by aisle', note: `against ${N(ROWS.fifo.sla * 1000) / 10}% for oldest first`, vans: ROWS.zone.perVan.map(Math.round), hot: -1 }],
    [`${need('fifo').pickers} people or ${need('window').pickers}`, `to hit the ${N(C.target * 100)}% the brands are promised`,
      `That is the whole finding in one line. The same floor, the same orders, the same promise: ${need('window').pickers} pickers if the trolley is filled by aisle, ${need('fifo').pickers} if it is filled by urgency. ${need('fifo').pickers - need('window').pickers} people, for a change in which orders go on the trolley.`,
      { busy: need('window').pickers, head: 'pickers needed', big: need('window').pickers, pc: false, sub: 'batching by aisle, inside the next cut-off', note: `${need('fifo').pickers} if you pick the oldest order first`, vans: [0, 0, 0], hot: -1 }],
    [`\u20b9${N((need('fifo').cost - need('window').cost) * 300 / 1e5)} lakh`, 'a year of labour, on one floor',
      `At \u20b9${C.hourRs} an hour over a ${C.hours}-hour shift and three hundred days, those ${need('fifo').pickers - need('window').pickers} people are \u20b9${N((need('fifo').cost - need('window').cost) * 300 / 1e5)} lakh a year in one fulfilment centre. Nothing was bought, nothing was automated, and the floor layout did not change.`,
      { busy: need('fifo').pickers, head: 'the gap', big: N((need('fifo').cost - need('window').cost) * 300 / 1e5), pc: false, sub: 'lakh a year, one centre', note: 'same orders, same racking, same promise', vans: [0, 0, 0], hot: -1 }],
    [`${N((ROWS.window.sla - ROWS.zone.sla) * 1000) / 10} points`, 'is all the cut-off window adds on top of batching, and I would still take it',
      `Restricting the trolley to orders still catchable on the next van is worth little once you are already batching by aisle: ${N(ROWS.window.sla * 1000) / 10}% against ${N(ROWS.zone.sla * 1000) / 10}%. It costs nothing to add, so it is worth having, but the money was in the batching. All of this is simulated; the real version is two weeks of scan timestamps out of the warehouse system, which would settle it properly.`,
      { busy: 12, head: 'the window', big: ROWS.window.sla * 100, pc: true, sub: 'batch by aisle, inside the next cut-off', note: `against ${N(ROWS.zone.sla * 1000) / 10}% for plain batching`, vans: ROWS.window.perVan.map(Math.round), hot: -1 }],
  ],
})

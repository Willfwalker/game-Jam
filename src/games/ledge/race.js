import { newRun } from './run.js'

const GRID = [3, 1, 5, 2, 4, 0, 6] // Starting lanes. The start is full width, so all are fair.
const GRACE = 1000 // A race this old, in milliseconds, is too late to join.

// Turns what the lobby knows into a race: who is running, who is out, whom to watch.
export function createRace(party) {
  let key = null,
    entered = false,
    stage = null,
    leader = null
  const here = () => party.members().filter((m) => m.where === 'ledge')
  return {
    // Reports a race that has just appeared, once.
    poll() {
      const { race } = party
      if (!race || race.key === key) return null
      key = race.key
      entered = race.age < GRACE
      stage = newRun({ seed: race.seed })
      leader = null
      return { seed: race.seed, entered }
    },
    get entered() {
      return entered
    },
    // Everyone sorts the same ids, so everyone gets a lane of their own.
    get lane() {
      const ids = [party.id, ...here().map((m) => m.id)].sort()
      return GRID[ids.indexOf(party.id) % GRID.length]
    },
    // Seconds until the start.
    get wait() {
      return party.race ? -party.race.age / 1000 : 0
    },
    // With nobody else around there is no need for a countdown.
    start: () => party.start(here().length > 0),
    // Everyone at this game, best first, and who is still running.
    look(run, out, me) {
      const others = here().map((m) => ({ ...m, run: m.run?.r === party.race?.r ? m.run : null }))
      const table = others.map(({ name, run }) => ({ name, score: run?.score ?? null, out: Boolean(run?.out) }))
      const mine = Boolean(party.race && entered)
      table.push({ name: me, me: true, score: mine ? Math.floor(run.score) : null, out: mine && out })
      table.sort((a, b) => (b.score ?? -1) - (a.score ?? -1))
      const rivals = others.filter((m) => m.run && !m.run.out)
      const fresh = party.race && party.race.age < GRACE
      return { table, rivals, finished: !fresh && !rivals.length && (!mine || out) }
    },
    // A stand-in run that follows the leader, for those who are out.
    // It sticks with one runner until they fall, so the view does not flip about.
    watch(rivals, dt) {
      const next =
        rivals.find((m) => m.id === leader) ?? rivals.reduce((a, b) => (b.run.z > a.run.z ? b : a))
      const changed = next.id !== leader
      leader = next.id
      const { run } = next
      Object.assign(stage, run, { slide: run.slide ? 1 : 0, lane: Math.round(run.x) })
      stage.time += dt
      stage.course.extend(run.z + 100)
      const { rows } = stage.course
      while (rows[stage.row].z1 <= run.z) stage.row++
      while (rows[stage.row].z0 > run.z) stage.row--
      return { run: stage, member: next, changed }
    },
    report: (run, out) =>
      entered && party.race
        ? {
            r: party.race.r,
            x: Number(run.x.toFixed(2)),
            y: Number(run.y.toFixed(2)),
            z: Number(run.z.toFixed(2)),
            vy: Math.round(run.vy),
            flow: run.flow,
            wall: run.wall,
            grounded: run.grounded,
            slide: run.slide > 0,
            out,
            score: Math.floor(run.score),
            coins: run.coins,
          }
        : null,
  }
}

// Historical screening for a hypothetical inspection. No imputation or use of
// the evaluation year in the choice of start hour.
import counts from '../../data/i94.json'

export function observedWindows(weekend: boolean, from: number, to: number, duration: number) {
  const days = Object.entries(counts).filter(([date]) =>
    [0, 6].includes(new Date(date).getUTCDay()) === weekend)
  const year = (y: string) => days.filter(([date]) => date.startsWith(y)).map(([, row]) => row)
  const train = year('2017'), test = year('2018')
  const hourly = train[0].map((_, h) => train.reduce((s, d) => s + d[h], 0) / train.length)
  const total = (d: number[], h: number) => d.slice(h, h + duration).reduce((a, b) => a + b, 0)
  const plans = []
  for (let h = from; h + duration <= to; h++) {
    plans.push({
      start: h, end: h + duration, expected: total(hourly, h),
      observed: test.reduce((s, d) => s + total(d, h), 0) / test.length,
    })
  }
  plans.sort((a,b) => a.expected - b.expected || a.start - b.start)
  const best = plans[0], comparison = plans[plans.length - 1]
  const wins = test.filter(d => total(d, best.start) < total(d, comparison.start)).length
  return { plans, best, comparison, hourly, wins, trainingDays: train.length, testDays: test.length }
}

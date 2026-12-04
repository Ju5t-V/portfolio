import type { Backtest } from '../../../scripts/mt5-report'
import { BacktestChart } from './BacktestChart'
import { amount, day, groupDigits, money } from './backtest-format'

const tiles = (currency: string) =>
  [
    ['Total Net Profit', `Net profit, ${currency}`],
    ['Profit Factor', 'Profit factor'],
    ['Equity Drawdown Relative', 'Max equity drawdown, relative'],
    ['Total Trades', 'Trades'],
  ] as const

const DETAILS = [
  'Gross Profit',
  'Gross Loss',
  'Expected Payoff',
  'Recovery Factor',
  'Balance Drawdown Maximal',
  'Balance Drawdown Relative',
  'Equity Drawdown Maximal',
  'Equity Drawdown Relative',
  'Profit Trades (% of total)',
  'Loss Trades (% of total)',
  'Short Trades (won %)',
  'Long Trades (won %)',
  'Largest profit trade',
  'Largest loss trade',
  'Average profit trade',
  'Average loss trade',
  'Maximum consecutive wins ($)',
  'Maximum consecutive losses ($)',
  'Average position holding time',
  'Maximal position holding time',
] as const

export function BacktestReport({ backtest }: { backtest: Backtest }) {
  const { currency, curve } = backtest
  const figures: Record<string, string> = backtest.figures
  const run = `${backtest.expert} on ${backtest.symbol} ${backtest.timeframe}, ${day(backtest.from)} to ${day(backtest.to)}, ${backtest.quality}, ${money(backtest.deposit, currency)} deposit, leverage ${backtest.leverage}, ${backtest.server}.`

  return (
    <section className="bt" aria-label="Strategy Tester report">
      <p className="bt-run">{run}</p>
      <dl className="bt-tiles">
        {tiles(currency).map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{groupDigits(figures[key].split(' (')[0])}</dd>
          </div>
        ))}
      </dl>
      <figure className="work-figure">
        <BacktestChart
          label={`Balance from ${money(curve[0].b, currency)} on ${day(curve[0].t)} to ${money(curve.at(-1)!.b, currency)} on ${day(curve.at(-1)!.t)}, one point per week`}
          points={curve}
          from={backtest.from}
          to={backtest.to}
          currency={currency}
        />
        <figcaption>
          Balance after the last trade of each week. The detail table below has
          the report&apos;s exact drawdowns.
        </figcaption>
      </figure>
      <table className="bt-table">
        <caption>Results by year</caption>
        <thead>
          <tr>
            <th scope="col">Year</th>
            <th scope="col">Trades</th>
            <th scope="col">Net, {currency}</th>
            <th scope="col">End balance, {currency}</th>
          </tr>
        </thead>
        <tbody>
          {backtest.years.map((y) => (
            <tr key={y.year}>
              <th scope="row">
                {y.year === Number(backtest.to.slice(0, 4))
                  ? `${y.year} (to ${day(backtest.to).slice(0, -5)})`
                  : y.year}
              </th>
              <td>{y.trades}</td>
              <td>{amount(y.net)}</td>
              <td>{amount(y.end)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <details className="bt-details">
        <summary>All report figures and inputs</summary>
        <table className="bt-table">
          <caption className="sr-only">Strategy Tester figures</caption>
          <tbody>
            {DETAILS.map((key) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                <td>{groupDigits(figures[key])}</td>
              </tr>
            ))}
            {Object.entries(backtest.inputs).map(([key, value]) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

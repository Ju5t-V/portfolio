import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { decodeReport, parseReport } from './mt5-report'

const [input, output] = process.argv.slice(2)
if (!input || !output) {
  console.error('Usage: tsx scripts/import-mt5-report.ts <report.htm[.gz]> <out.json>')
  process.exit(1)
}

const bytes = readFileSync(input)
const report = parseReport(
  decodeReport(input.endsWith('.gz') ? gunzipSync(bytes) : bytes),
)
writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`)
console.log(
  `${report.expert} ${report.symbol} ${report.from}..${report.to}: ${report.curve.length} curve points, ${report.years.length} years -> ${output}`,
)

import {
  collectAllFlags,
  defaultGateDirs,
  evaluateGate,
} from '../src/content/confirm-scan'

const flags = collectAllFlags(defaultGateDirs(process.cwd()))
const result = evaluateGate(flags, process.env)

console.log(`Confirm flags: ${flags.length}`)
for (const f of flags) console.log(`  [${f.source}] ${f.note}`)

if (result.blocked) {
  console.error(`\nConfirm gate active: ${flags.length} unresolved flag(s).`)
  process.exit(1)
}
console.log(
  result.active
    ? 'Confirm gate passed.'
    : 'Confirm gate inactive (informational).',
)

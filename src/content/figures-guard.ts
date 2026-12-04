const words =
  '(?:profit factor|\\bPF\\b|drawdown|win rate|sharpe|profit|returns?|gain)'

export const numberedClaim = new RegExp(
  `${words}[^.\\n]{0,20}?\\d|\\d[\\d.,]*\\s*%?\\s+(?:\\w+\\s+){0,2}${words}`,
  'i',
)

export function typedForms(value: string): string[] {
  return (value.match(/\d[\d ]*(?:\.\d+)?%?/g) ?? [])
    .map((n) => n.trim())
    .filter((n) => n.length >= 4 || n.includes('.'))
    .flatMap((n) => [n, n.replace(/ /g, ','), n.replace(/ /g, '')])
}

export function studyFigures(results: {
  tiles: readonly { value: string }[]
  tables: readonly { rows: readonly (readonly string[])[] }[]
}): string[] {
  return [
    ...results.tiles.map((tile) => tile.value),
    ...results.tables.flatMap((table) =>
      table.rows.flatMap((row) => row.slice(1)),
    ),
  ]
}

export function typedFigures(
  text: string,
  values: readonly string[],
): string[] {
  return values.flatMap(typedForms).filter((typed) => text.includes(typed))
}

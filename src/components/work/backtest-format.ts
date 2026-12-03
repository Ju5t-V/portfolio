export function groupDigits(mt5: string): string {
  return mt5
    .replace(/(\d) (?=\d{3}(?!\d))/g, '$1,')
    .replace(/(?<![\d.,])\d{4,}(?![\d.,])/g, (n) =>
      Number(n).toLocaleString('en-US'),
    )
}

export function amount(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function money(value: number, currency: string): string {
  return `${currency} ${amount(value)}`
}

export function compact(value: number): string {
  return value >= 1000 ? `${Math.round(value / 1000)}K` : String(value)
}

export function day(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

const metricsByProject = new Map([
  ['coding-survival', /((?<=SUS )\d+(?:\.\d+)?|(?<=n=)\d+)/],
  ['csv-import-engine', /(\d+(?:\.\d+)?)(?=k rows| MB\b| s\b)/],
  ['xauusd-breakout-systems', /(\d+)(?=x position-oversizing)/],
])

export function splitResultMetrics(slug: string, result: string) {
  const pattern = metricsByProject.get(slug)
  return (pattern ? result.split(pattern) : [result]).map((text, index) => ({
    text,
    metric: index % 2 === 1,
  }))
}

export function CountUpResult({
  slug,
  result,
}: {
  slug: string
  result: string
}) {
  return (
    <p className="ui-project-result">
      {splitResultMetrics(slug, result).map(({ text, metric }, index) =>
        metric ? (
          <span className="home-count" data-count-value={text} key={index}>
            <span>{text}</span>
            <span aria-hidden="true" data-count-display />
          </span>
        ) : (
          text
        ),
      )}
    </p>
  )
}

type PipelineDiagramProps = {
  label: string
  caption: string
  steps: readonly string[]
}

const row = 58
const box = 44

export function PipelineDiagram({
  label,
  caption,
  steps,
}: PipelineDiagramProps) {
  return (
    <figure className="work-figure">
      <svg
        role="img"
        aria-label={label}
        viewBox={`0 0 320 ${steps.length * row - 14}`}
        className="work-diagram"
      >
        {steps.map((step, i) => (
          <g key={step} transform={`translate(0 ${i * row})`}>
            {i > 0 && (
              <path
                d="M160 -14 V0 M155 -6 L160 0 L165 -6"
                className="work-diagram-line"
              />
            )}
            <rect
              x="1"
              y="0"
              width="318"
              height={box}
              className="work-diagram-box"
            />
            <text
              x="160"
              y={box / 2 + 4}
              textAnchor="middle"
              className="work-diagram-text"
            >
              {step}
            </text>
          </g>
        ))}
      </svg>
      <ol className="sr-only">
        {steps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

const steps = [
  'Player types generateQuestion n',
  'VaRest sends an HTTP request',
  'Gemini API generates a C question',
  'Player types openQuestion n: notepad (autosaves)',
  'Player types submitAnswer n',
  'Gemini grades the answer',
  'Score',
  'Skeletons spawn, score-based damage',
  'Session and per-question save files',
  'Review page of submitted answers',
]

const row = 58
const box = 44

export function PipelineDiagram() {
  return (
    <figure className="work-figure">
      <svg
        role="img"
        aria-label="Coding Survival AI pipeline"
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
      <figcaption>
        The path from a typed command to a graded answer and the review page.
      </figcaption>
    </figure>
  )
}

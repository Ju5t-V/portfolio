import { studyResultsSchema } from '@/content/schema'

export function StudyResults({ data }: { data: unknown }) {
  const { label, run, tiles, tables } = studyResultsSchema.parse(data)
  return (
    <section className="bt" aria-label={label}>
      <p className="bt-run">{run}</p>
      <dl className="bt-tiles">
        {tiles.map((tile) => (
          <div key={tile.label}>
            <dt>{tile.label}</dt>
            <dd>{tile.value}</dd>
          </div>
        ))}
      </dl>
      {tables.map((table) => (
        <table key={table.caption} className="bt-table">
          <caption>{table.caption}</caption>
          <thead>
            <tr>
              {table.columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map(([head, ...cells]) => (
              <tr key={head}>
                <th scope="row">{head}</th>
                {cells.map((cell, i) => (
                  <td key={table.columns[i + 1]}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </section>
  )
}

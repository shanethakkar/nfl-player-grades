export type TableColumn = { label: string; title?: string; left?: boolean };
export type TableRow = { key: string | number; cells: React.ReactNode[] };

/** Numbers in columns. Too wide for the screen, it scrolls sideways under a fixed first column. */
export function DataTable({ label, columns, rows }: { label: string; columns: TableColumn[]; rows: TableRow[] }) {
  return (
    <div role="region" aria-label={label} tabIndex={0} className="scroll-x -mr-4 pr-4 sm:mr-0 sm:pr-0">
      <table className="w-full border-separate border-spacing-0 whitespace-nowrap text-right tabular-nums">
        <thead className="text-[14px] text-soft">
          <tr>
            {columns.map((c, i) => (
              <th
                key={c.label + i}
                scope="col"
                title={c.title}
                className={`border-b border-line pb-2.5 font-medium ${i === 0 ? "sticky left-0 z-[1] bg-page pl-0 pr-4 text-left" : `min-w-[42px] pl-3.5 pr-0 lg:pl-3 ${c.left ? "text-left" : ""}`}`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              {r.cells.map((cell, i) =>
                i === 0 ? (
                  <th
                    key={i}
                    scope="row"
                    className="sticky left-0 z-[1] border-b border-line bg-page py-3 pl-0 pr-4 text-left font-medium"
                  >
                    {cell}
                  </th>
                ) : (
                  <td key={i} className={`border-b border-line py-3 pl-3.5 pr-0 lg:pl-3 ${columns[i].left ? "text-left" : ""}`}>
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

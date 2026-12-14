export default function Table({
  columns = [],
  data = [],
  rowKey = '_id',
  loading = false,
  skeletonRows = 5,
  emptyState = null,
  renderMobileRow,
}) {
  if (!loading && data.length === 0 && emptyState) {
    return emptyState;
  }

  return (
    <div className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-sm">
      {/* Stacked cards under 640px when mobile renderer is provided */}
      {renderMobileRow && (
        <div className="divide-y divide-slate-200 sm:hidden">
          {loading
            ? Array.from({ length: skeletonRows }).map((_, idx) => (
                <div key={idx} className="space-y-2 p-4">
                  <div className="h-4 w-2/5 rounded bg-slate-100" />
                  <div className="h-3 w-3/5 rounded bg-slate-100" />
                  <div className="h-3 w-1/3 rounded bg-slate-100" />
                </div>
              ))
            : data.map((row, idx) => (
                <div key={row[rowKey] || idx} className="p-4">
                  {renderMobileRow(row)}
                </div>
              ))}
        </div>
      )}

      {/* Desktop & horizontal-scroll table */}
      <div className={`${renderMobileRow ? 'hidden sm:block' : 'block'} overflow-x-auto`}>
        <table className="min-w-full border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50">
            <tr className="h-10">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`whitespace-nowrap px-4 text-xs font-medium text-slate-500 ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  } ${col.headerClassName || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {loading
              ? Array.from({ length: skeletonRows }).map((_, rIdx) => (
                  <tr key={rIdx} className="h-11">
                    {columns.map((col) => (
                      <td key={col.key} className="px-4 py-2">
                        <div
                          className={`h-3.5 rounded bg-slate-100 ${
                            col.align === 'right' ? 'ml-auto w-14' : 'w-24'
                          }`}
                        />
                      </td>
                    ))}
                  </tr>
                ))
              : data.map((row, rIdx) => (
                  <tr
                    key={row[rowKey] || rIdx}
                    className="h-11 hover:bg-slate-50/80"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`px-4 py-2 text-sm text-slate-700 ${
                          col.align === 'right' ? 'text-right tabular-nums' : 'text-left'
                        } ${col.cellClassName || ''}`}
                      >
                        {col.render ? col.render(row) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

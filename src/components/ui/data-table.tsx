import {
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type ExpandedState,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ChevronsUpDown, Inbox, RotateCw, Search, SlidersHorizontal } from 'lucide-react'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Combobox } from '@/components/ui/combobox'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { cn } from '@/lib/utils'

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  searchPlaceholder?: string
  toolbar?: ReactNode
  pageSize?: number
  emptyText?: string
  selectable?: boolean
  noun?: string
  renderBulkActions?: (selected: TData[], clear: () => void) => ReactNode
  renderSubRow?: (row: TData) => ReactNode
}

const PAGE_SIZES = [15, 25, 50, 100]

function headerLabel(col: { columnDef: { header?: unknown }; id: string }): string {
  const h = col.columnDef.header
  return typeof h === 'string' && h.length > 0 ? h : col.id
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchPlaceholder,
  toolbar,
  pageSize = 15,
  emptyText = 'Không tìm thấy dữ liệu phù hợp',
  selectable = false,
  noun = 'dòng',
  renderBulkActions,
  renderSubRow,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = useState<SortingState>([])
  const [globalFilter, setGlobalFilter] = useState('')
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({})
  const [expanded, setExpanded] = useState<ExpandedState>({})
  const qc = useQueryClient()
  const fetching = useIsFetching()

  const allColumns = useMemo<ColumnDef<TData, TValue>[]>(() => {
    if (!selectable) return columns
    const selectCol = {
      id: '__select',
      enableSorting: false,
      enableHiding: false,
      meta: { className: 'w-10' },
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() ? 'indeterminate' : false)
          }
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(Boolean(v))}
          aria-label="Chọn tất cả"
        />
      ),
      cell: ({ row }) => (
        <span onClick={(e) => e.stopPropagation()} className="inline-flex">
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(v) => row.toggleSelected(Boolean(v))}
            aria-label="Chọn dòng"
          />
        </span>
      ),
    } as ColumnDef<TData, TValue>
    return [selectCol, ...columns]
  }, [columns, selectable])

  const table = useReactTable({
    data,
    columns: allColumns,
    state: { sorting, globalFilter, rowSelection, columnVisibility, expanded },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    onExpandedChange: setExpanded,
    getRowCanExpand: () => Boolean(renderSubRow),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    initialState: { pagination: { pageSize } },
  })

  const total = table.getFilteredRowModel().rows.length
  const { pageIndex, pageSize: ps } = table.getState().pagination
  const from = total === 0 ? 0 : pageIndex * ps + 1
  const to = Math.min((pageIndex + 1) * ps, total)
  const hideable = table.getAllLeafColumns().filter((c) => c.getCanHide() && c.id !== '__select')

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        {searchPlaceholder ? (
          <div className="relative min-w-[240px] flex-1 sm:max-w-md">
            <Search className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" />
            <input
              className="border-input bg-card placeholder:text-muted-foreground focus:ring-ring h-10 w-full rounded-md border pl-9 pr-3 text-sm shadow-sm outline-none focus:ring-2"
              placeholder={searchPlaceholder}
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
            />
          </div>
        ) : (
          <span />
        )}
        <div className="flex flex-wrap items-center gap-2">
          {selectable && table.getSelectedRowModel().rows.length > 0 && (
            <div className="mr-1 flex items-center gap-2">
              <span className="text-primary text-sm font-medium">
                Đã chọn {table.getSelectedRowModel().rows.length}
              </span>
              {renderBulkActions?.(
                table.getSelectedRowModel().rows.map((r) => r.original),
                () => table.resetRowSelection(),
              )}
            </div>
          )}
          {toolbar}
          <Button
            variant="outline"
            onClick={() => void qc.invalidateQueries()}
            disabled={fetching > 0}
            title="Làm mới danh sách"
          >
            <RotateCw className={cn('size-4', fetching > 0 && 'animate-spin')} /> <span className="hidden sm:inline">Làm mới</span>
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="icon" title="Ẩn/hiện cột">
                <SlidersHorizontal className="size-4" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-56 p-2">
              <div className="text-muted-foreground px-2 pb-1.5 text-xs font-semibold uppercase">Hiển thị cột</div>
              <div className="max-h-72 space-y-0.5 overflow-y-auto">
                {hideable.map((col) => (
                  <label
                    key={col.id}
                    className="hover:bg-secondary flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm"
                  >
                    <Checkbox checked={col.getIsVisible()} onCheckedChange={(v) => col.toggleVisibility(Boolean(v))} />
                    {headerLabel(col)}
                  </label>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </div>
      </div>

      <div className="border-border min-h-0 flex-1 overflow-auto rounded-lg border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="border-border border-b hover:bg-transparent">
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort()
                  const sorted = header.column.getIsSorted()
                  const meta = header.column.columnDef.meta as { className?: string } | undefined
                  return (
                    <TableHead
                      key={header.id}
                      className={cn(
                        'bg-muted/70 text-foreground sticky top-0 z-10 font-semibold !capitalize backdrop-blur',
                        meta?.className,
                      )}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="hover:text-foreground inline-flex items-center gap-1.5 capitalize"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sorted === 'asc' ? (
                            <ArrowUp className="size-3.5" />
                          ) : sorted === 'desc' ? (
                            <ArrowDown className="size-3.5" />
                          ) : (
                            <ChevronsUpDown className="size-3.5 opacity-40" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </TableHead>
                  )
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length === 0 ? (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={allColumns.length} className="py-16">
                  <div className="flex flex-col items-center gap-3 text-center">
                    <span className="bg-accent text-primary grid size-16 place-items-center rounded-full">
                      <Inbox className="size-8" />
                    </span>
                    <p className="text-foreground font-medium">{emptyText}</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              table.getRowModel().rows.map((row) => {
                const open = row.getIsExpanded()
                return (
                  <Fragment key={row.id}>
                    <TableRow
                      data-state={row.getIsSelected() ? 'selected' : open ? 'selected' : undefined}
                      className={cn(renderSubRow && 'cursor-pointer', open && 'bg-accent/40 hover:bg-accent/40')}
                      onClick={renderSubRow ? () => setExpanded(open ? {} : { [row.id]: true }) : undefined}
                    >
                      {row.getVisibleCells().map((cell, i, arr) => {
                        const meta = cell.column.columnDef.meta as { className?: string } | undefined
                        return (
                          <TableCell
                            key={cell.id}
                            className={cn(
                              meta?.className,
                              open && 'border-primary border-t-2',
                              open && i === 0 && 'border-l-2',
                              open && i === arr.length - 1 && 'border-r-2',
                            )}
                          >
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                    {open && renderSubRow && (
                      <TableRow className="hover:bg-transparent">
                        <TableCell colSpan={allColumns.length} className="border-primary bg-card border-x-2 border-b-2 p-0">
                          {renderSubRow(row.original)}
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      <div className="text-muted-foreground flex shrink-0 flex-wrap items-center justify-between gap-3 text-sm">
        <div className="flex items-center gap-2">
          <span>Hiển thị</span>
          <Combobox
            className="h-8 w-40"
            searchable={false}
            options={PAGE_SIZES.map((n) => ({ value: String(n), label: `${n} dòng` }))}
            value={String(ps)}
            onChange={(v) => table.setPageSize(Number(v))}
          />
        </div>
        <div className="flex items-center gap-3">
          <span>
            {from}-{to} trong {total} {noun}
          </span>
          <div className="flex gap-1.5">
            <Button variant="outline" size="sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>
              Trước
            </Button>
            <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
              Sau
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

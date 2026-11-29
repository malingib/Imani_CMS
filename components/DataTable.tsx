import React, { useState, useMemo, useEffect } from 'react';
import {
  ChevronUp,
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';

interface DataTableProps<T> {
  data: T[];
  columns: Array<{
    key: keyof T | string;
    title: string;
    render?: (value: any, row: T) => React.ReactNode;
    sortable?: boolean;
    width?: string;
    className?: string;
  }>;
  /** Card heading shown left of the search field (NexLink table header). */
  title?: string;
  /** Currency used when formatting amount/price columns. */
  currency?: string;
  onSort?: (column: keyof T | string, direction: 'asc' | 'desc') => void;
  onFilter?: (filters: Record<string, any>) => void;
  onSelect?: (selected: T[]) => void;
  selectedItems?: T[];
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
  };
  loading?: boolean;
  emptyMessage?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
}

export function DataTable<T>({
  data,
  columns,
  title,
  currency = 'KES',
  onSort,
  onSelect,
  selectedItems = [],
  pagination,
  loading = false,
  emptyMessage = 'No data available',
  searchable = false,
  searchPlaceholder = 'Search...'
}: DataTableProps<T>) {
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [selectAll, setSelectAll] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setSelectAll(selectedItems.length === data.length && data.length > 0);
  }, [selectedItems, data]);

  const filteredData = useMemo(() => {
    let result = [...data];

    // Apply search filter
    if (searchQuery) {
      result = result.filter(item =>
        Object.values(item).some(value =>
          value?.toString().toLowerCase().includes(searchQuery.toLowerCase())
        )
      );
    }

    // Apply sorting
    if (sortColumn) {
      result.sort((a, b) => {
        const aValue = (a as any)[sortColumn];
        const bValue = (b as any)[sortColumn];

        if (aValue === undefined) return 1;
        if (bValue === undefined) return -1;

        if (aValue < bValue) return sortDirection === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortDirection === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [data, sortColumn, sortDirection, searchQuery]);

  const paginatedData = useMemo(() => {
    if (!pagination) return filteredData;

    const startIndex = (pagination.page - 1) * pagination.pageSize;
    const endIndex = startIndex + pagination.pageSize;
    return filteredData.slice(startIndex, endIndex);
  }, [filteredData, pagination]);

  const handleSort = (column: keyof T | string) => {
    const direction = sortColumn === column && sortDirection === 'asc' ? 'desc' : 'asc';
    setSortColumn(String(column));
    setSortDirection(direction);
    onSort?.(column, direction);
  };

  const handleSelect = (item: T) => {
    const isSelected = selectedItems.some(selected => selected === item);
    const newSelected = isSelected
      ? selectedItems.filter(selected => selected !== item)
      : [...selectedItems, item];

    onSelect?.(newSelected);
  };

  const handleSelectAll = () => {
    if (selectAll) {
      onSelect?.([]);
    } else {
      onSelect?.(paginatedData);
    }
  };

  const renderValue = (value: any, row: T, column: any) => {
    if (column.render) {
      return column.render(value, row);
    }

    // Format dates
    if (value instanceof Date) {
      return value.toLocaleDateString();
    }

    // Format currency
    const columnKey = String(column.key).toLowerCase();
    if (typeof value === 'number' && (columnKey.includes('amount') || columnKey.includes('price'))) {
      return new Intl.NumberFormat('en-KE', { style: 'currency', currency }).format(value);
    }

    return value;
  };

  const totalPages = pagination ? Math.max(1, Math.ceil(filteredData.length / pagination.pageSize)) : 1;
  const currentPage = pagination?.page ?? 1;

  // Page-number window: up to five buttons centred on the active page.
  const pageWindow = useMemo(() => {
    const maxButtons = 5;
    let start = Math.max(1, currentPage - 2);
    const end = Math.min(totalPages, start + maxButtons - 1);
    start = Math.max(1, end - maxButtons + 1);
    const pages: number[] = [];
    for (let page = start; page <= end; page++) pages.push(page);
    return pages;
  }, [currentPage, totalPages]);

  const showingFrom = (currentPage - 1) * (pagination?.pageSize ?? paginatedData.length) + 1;
  const showingTo = pagination
    ? Math.min(currentPage * pagination.pageSize, filteredData.length)
    : paginatedData.length;

  const cardBase = 'nx-card rounded-[10px] border border-[var(--nx-border)] bg-white';

  if (loading) {
    return (
      <div className={`${cardBase} overflow-hidden`}>
        <div className="h-14 animate-pulse bg-[var(--nx-subtle)]"></div>
        <div className="divide-y divide-[var(--nx-border)]">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="px-5 py-4">
              <div className="h-4 w-full animate-pulse rounded bg-[var(--nx-subtle)]"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`${cardBase} overflow-hidden`}>
      {/* Header: card title left, search right */}
      {(title || searchable || onSelect) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--nx-border)] px-5 py-4">
          <div className="flex items-center gap-3">
            {title && (
              <h3 className="text-[17px] font-semibold text-[var(--nx-ink)]">{title}</h3>
            )}
            {onSelect && (
              <label className="flex items-center gap-2 text-sm text-[var(--nx-muted)]">
                <input
                  type="checkbox"
                  checked={selectAll}
                  onChange={handleSelectAll}
                  className="h-4 w-4 rounded border-[var(--nx-border)] text-[var(--nx-accent)] focus:ring-[var(--nx-accent)]"
                />
                {selectedItems.length} selected
              </label>
            )}
          </div>

          {searchable && (
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--nx-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); pagination?.onPageChange(1); }}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="nx-search w-full rounded-md border border-[var(--nx-border)] bg-[var(--nx-subtle)] py-2 pl-9 pr-3 text-sm text-[var(--nx-ink)] outline-none transition-colors focus:border-[var(--nx-accent)]"
              />
            </div>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-[var(--nx-subtle)]">
            <tr>
              {onSelect && (
                <th className="px-5 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={selectAll}
                    onChange={handleSelectAll}
                    aria-label="Select all rows"
                    className="h-4 w-4 rounded border-[var(--nx-border)] text-[var(--nx-accent)] focus:ring-[var(--nx-accent)]"
                  />
                </th>
              )}
              {columns.map((column, index) => {
                const isActive = sortColumn === column.key;
                return (
                  <th
                    key={index}
                    className={`px-5 py-3 text-left text-[13px] font-semibold text-[var(--nx-ink)] ${
                      column.sortable ? 'cursor-pointer select-none hover:text-[var(--nx-accent)]' : ''
                    }`}
                    style={{ width: column.width }}
                    aria-sort={
                      isActive ? (sortDirection === 'asc' ? 'ascending' : 'descending') : undefined
                    }
                  >
                    {column.sortable ? (
                      <button
                        type="button"
                        onClick={() => handleSort(column.key)}
                        aria-label={`Sort by ${column.title}`}
                        className="inline-flex items-center gap-1.5 rounded-sm text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--nx-accent)]"
                      >
                        {column.title}
                        <span
                          className={`inline-flex flex-col ${
                            isActive ? 'text-[var(--nx-accent)]' : 'opacity-40'
                          }`}
                          aria-hidden="true"
                        >
                          <ChevronUp className="-mb-1 h-3 w-3" />
                          <ChevronDown className="-mt-1 h-3 w-3" />
                        </span>
                      </button>
                    ) : column.title}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--nx-border)]">
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (onSelect ? 1 : 0)} className="px-5 py-12 text-center">
                  <p className="text-sm text-[var(--nx-muted)]">{emptyMessage}</p>
                </td>
              </tr>
            ) : (
              paginatedData.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className={`transition-colors hover:bg-[var(--nx-subtle)] ${
                    selectedItems.includes(row) ? 'bg-[var(--nx-accent-soft)]' : ''
                  }`}
                >
                  {onSelect && (
                    <td className="px-5 py-3.5">
                      <input
                        type="checkbox"
                        checked={selectedItems.includes(row)}
                        onChange={() => handleSelect(row)}
                        aria-label="Select row"
                        className="h-4 w-4 rounded border-[var(--nx-border)] text-[var(--nx-accent)] focus:ring-[var(--nx-accent)]"
                      />
                    </td>
                  )}
                  {columns.map((column, colIndex) => (
                    <td key={colIndex} className={`px-5 py-3.5 text-sm text-[var(--nx-ink)] ${column.className || ''}`}>
                      {renderValue((row as any)[column.key], row, column)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Footer: entry count + numbered page buttons */}
      {pagination && filteredData.length > 0 && (
        <div className="flex flex-col items-center gap-3 border-t border-[var(--nx-border)] px-5 py-3.5">
          <p className="text-sm text-[var(--nx-muted)]">
            Showing {showingFrom} to {showingTo} of {filteredData.length} entries
            <select
              value={pagination.pageSize}
              onChange={(e) => pagination.onPageSizeChange(Number(e.target.value))}
              aria-label="Rows per page"
              className="ml-3 rounded-md border border-[var(--nx-border)] bg-white px-2 py-1 text-xs font-medium text-[var(--nx-ink)]"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </p>

          <nav className="flex items-center gap-1" aria-label="Pagination">
            <button
              type="button"
              onClick={() => pagination.onPageChange(1)}
              disabled={currentPage === 1}
              aria-label="First page"
              className="flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--nx-border)] bg-white px-2 text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-subtle)] disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => pagination.onPageChange(currentPage - 1)}
              disabled={currentPage === 1}
              aria-label="Previous page"
              className="flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--nx-border)] bg-white px-2 text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-subtle)] disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {pageWindow.map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => pagination.onPageChange(page)}
                aria-current={page === currentPage ? 'page' : undefined}
                className={`flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-sm font-semibold transition-colors ${
                  page === currentPage
                    ? 'bg-[var(--nx-accent)] text-white'
                    : 'border border-[var(--nx-border)] bg-white text-[var(--nx-muted)] hover:bg-[var(--nx-subtle)]'
                }`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              onClick={() => pagination.onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              aria-label="Next page"
              className="flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--nx-border)] bg-white px-2 text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-subtle)] disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => pagination.onPageChange(totalPages)}
              disabled={currentPage >= totalPages}
              aria-label="Last page"
              className="flex h-8 min-w-8 items-center justify-center rounded-md border border-[var(--nx-border)] bg-white px-2 text-[var(--nx-muted)] transition-colors hover:bg-[var(--nx-subtle)] disabled:pointer-events-none disabled:opacity-40"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
          </nav>
        </div>
      )}
    </div>
  );
}

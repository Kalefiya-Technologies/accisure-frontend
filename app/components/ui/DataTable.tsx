"use client";

import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { EmptyState } from "./EmptyState";
import { TableSkeleton } from "./LoadingState";
import { focusRing, panel } from "./styles";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  sortable?: boolean;
  align?: "left" | "center" | "right";
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  className?: string;
}

export interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  keyExtractor: (row: T) => string;
  sortKey?: string | null;
  sortDirection?: "asc" | "desc";
  manualSorting?: boolean;
  onSortChange?: (key: string, direction: "asc" | "desc") => void;
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: T) => void;
  selectedKey?: string | null;
  className?: string;
}

/** Reusable sortable, responsive data table with loading and empty states (ACC-FND-FR-007). */
export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  sortKey: controlledSortKey,
  sortDirection: controlledSortDirection,
  manualSorting = false,
  onSortChange,
  loading = false,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your search or filter criteria.",
  emptyAction,
  onRowClick,
  selectedKey,
  className = "",
}: DataTableProps<T>) {
  const [internalSortKey, setInternalSortKey] = useState<string | null>(null);
  const [internalSortDirection, setInternalSortDirection] =
    useState<"asc" | "desc">("asc");
  const sortKey =
    controlledSortKey !== undefined ? controlledSortKey : internalSortKey;
  const sortDirection =
    controlledSortDirection ?? internalSortDirection;

  function handleSort(col: DataTableColumn<T>) {
    if (!col.sortable) return;
    const nextDirection =
      sortKey === col.key && sortDirection === "asc" ? "desc" : "asc";

    if (controlledSortKey === undefined) {
      setInternalSortKey(col.key);
      setInternalSortDirection(nextDirection);
    }
    onSortChange?.(col.key, nextDirection);
  }

  const sortedData = useMemo(() => {
    if (manualSorting || !sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;
    const getter = col.sortValue;
    return [...data].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (av < bv) return sortDirection === "asc" ? -1 : 1;
      if (av > bv) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });
  }, [data, columns, manualSorting, sortKey, sortDirection]);

  if (loading) {
    return (
      <div
        className={`min-w-0 ${panel} ${className}`}
      >
        <TableSkeleton rows={5} columns={Math.min(columns.length, 6)} />
      </div>
    );
  }

  if (sortedData.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
        className={className}
      />
    );
  }

  return (
    <div
      className={`min-w-0 ${panel} ${className}`}
    >
      <div
        role="region"
        aria-label="Data table"
        tabIndex={0}
        className={`overflow-x-auto rounded-lg ${focusRing}`}
      >
        <table className="min-w-full divide-y divide-slate-300 text-left text-sm">
          <thead className="bg-slate-50">
            <tr>
              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                const alignClass =
                  col.align === "right"
                    ? "text-right"
                    : col.align === "center"
                    ? "text-center"
                    : "text-left";

                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={isSorted ? (sortDirection === "asc" ? "ascending" : "descending") : undefined}
                    className={`whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700 ${alignClass} ${
                      col.className ?? ""
                    }`}
                  >
                    {col.sortable && col.sortValue ? (
                      <button
                        type="button"
                        onClick={() => handleSort(col)}
                        className={`inline-flex items-center gap-1.5 rounded-sm hover:text-slate-950 ${focusRing}`}
                      >
                        <span>{col.header}</span>
                        {isSorted ? (
                          sortDirection === "asc" ? (
                            <ArrowUp className="h-3.5 w-3.5 text-blue-700" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-blue-700" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
                        )}
                      </button>
                    ) : (
                      col.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 bg-white">
            {sortedData.map((row) => {
              const rowKey = keyExtractor(row);
              const isSelected = selectedKey === rowKey;
              return (
                <tr
                  key={rowKey}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors ${
                    onRowClick ? "cursor-pointer" : ""
                  } ${
                    isSelected
                      ? "bg-blue-50"
                      : "hover:bg-slate-50"
                  }`}
                >
                  {columns.map((col) => {
                    const alignClass =
                      col.align === "right"
                        ? "text-right"
                        : col.align === "center"
                        ? "text-center"
                        : "text-left";

                    return (
                      <td
                        key={col.key}
                        className={`px-4 py-3 align-middle text-sm text-slate-900 ${alignClass} ${
                          col.className ?? ""
                        }`}
                      >
                        {col.render(row)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { focusRing, panel } from "./styles";

export interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  className?: string;
}

const pageButton =
  `inline-flex h-8 min-w-8 items-center justify-center gap-1 rounded-md border px-2.5 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${focusRing}`;
const inactivePage = "border-slate-300 bg-white text-slate-800 enabled:hover:bg-slate-100";

/** Standard pagination bar with item range summary and accessible page buttons. */
export function Pagination({
  currentPage,
  totalItems,
  pageSize,
  onPageChange,
  className = "",
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pages: number[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (
      p === 1 ||
      p === totalPages ||
      (p >= safePage - 1 && p <= safePage + 1)
    ) {
      pages.push(p);
    }
  }

  return (
    <div
      className={`flex min-w-0 flex-col items-start justify-between gap-2 p-3 text-xs sm:flex-row sm:items-center ${panel} ${className}`}
    >
      <p className="text-slate-600">
        Showing <span className="font-semibold text-slate-900">{start}</span> to{" "}
        <span className="font-semibold text-slate-900">{end}</span> of{" "}
        <span className="font-semibold text-slate-900">{totalItems}</span> entries
      </p>

      <nav aria-label="Pagination" className="min-w-0 max-w-full overflow-x-auto p-1">
        <div className="flex w-max items-center gap-1.5 whitespace-nowrap">
          <button
            type="button"
            onClick={() => onPageChange(safePage - 1)}
            disabled={safePage <= 1}
            aria-label="Previous page"
            className={`${pageButton} ${inactivePage}`}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Prev</span>
          </button>

          {pages.map((p, idx) => {
            const prev = pages[idx - 1];
            const showEllipsis = prev !== undefined && p - prev > 1;
            return (
              <React.Fragment key={p}>
                {showEllipsis && (
                  <span aria-hidden="true" className="px-1 text-slate-600">&hellip;</span>
                )}
                <button
                  type="button"
                  onClick={() => onPageChange(p)}
                  aria-current={p === safePage ? "page" : undefined}
                  className={`${pageButton} ${
                    p === safePage
                      ? "border-slate-900 bg-slate-900 text-white"
                      : inactivePage
                  }`}
                >
                  {p}
                </button>
              </React.Fragment>
            );
          })}

          <button
            type="button"
            onClick={() => onPageChange(safePage + 1)}
            disabled={safePage >= totalPages}
            aria-label="Next page"
            className={`${pageButton} ${inactivePage}`}
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </nav>
    </div>
  );
}

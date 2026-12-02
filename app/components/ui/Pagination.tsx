"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  className?: string;
}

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
      className={`flex flex-col items-center justify-between gap-3 rounded-2xl border border-navy/10 bg-card px-4 py-3 text-xs sm:flex-row ${className}`}
    >
      <p className="text-navy/70">
        Showing <span className="font-semibold text-navy">{start}</span> to{" "}
        <span className="font-semibold text-navy">{end}</span> of{" "}
        <span className="font-semibold text-navy">{totalItems}</span> entries
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-navy/15 bg-card px-2.5 font-semibold text-navy transition hover:bg-page disabled:pointer-events-none disabled:opacity-45"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {pages.map((p, idx) => {
          const prev = pages[idx - 1];
          const showEllipsis = prev && p - prev > 1;
          return (
            <React.Fragment key={p}>
              {showEllipsis && (
                <span className="px-1 text-navy/45">&hellip;</span>
              )}
              <button
                type="button"
                onClick={() => onPageChange(p)}
                aria-current={p === safePage ? "page" : undefined}
                className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2.5 font-semibold transition ${
                  p === safePage
                    ? "bg-primary text-card shadow-xs"
                    : "border border-navy/12 bg-card text-navy hover:bg-page"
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
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-navy/15 bg-card px-2.5 font-semibold text-navy transition hover:bg-page disabled:pointer-events-none disabled:opacity-45"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

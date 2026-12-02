"use client";

import React from "react";
import { Inbox } from "lucide-react";

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

/** Consistent empty-state message container for tables, search results, and lists. */
export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-navy/20 bg-card px-6 py-10 text-center ${className}`}
    >
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-page text-primary">
        {icon ?? <Inbox className="h-6 w-6" />}
      </div>
      <h3 className="mt-3 text-sm font-semibold text-navy">{title}</h3>
      <p className="mt-1 max-w-sm text-xs leading-relaxed text-navy/65">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

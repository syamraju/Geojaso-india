"use client";

import * as React from "react";
import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  GripVertical,
  ArrowUp,
  ArrowDown,
  RotateCcw,
} from "lucide-react";
import { cn } from "@/lib/utils";

/* ======================== Types ========================================== */

export interface ColumnDef<T> {
  readonly key: string;
  readonly header: string;
  readonly render?: (row: T) => React.ReactNode;
  readonly sortable?: boolean;
  readonly className?: string;
  readonly width?: string;
}

interface DataTableProps<T> {
  readonly columns: readonly ColumnDef<T>[];
  readonly data: readonly T[];
  readonly loading?: boolean;
  readonly emptyMessage?: string;
  readonly onRowClick?: (row: T) => void;
  readonly sortKey?: string;
  readonly sortDirection?: "ASC" | "DESC";
  readonly onSort?: (key: string) => void;
  readonly page?: number;
  readonly totalPages?: number;
  readonly totalElements?: number;
  readonly onPageChange?: (page: number) => void;
  readonly className?: string;
  /** Unique key for localStorage persistence of column order/visibility.
   *  Auto-generated from column keys if not provided. */
  readonly storageKey?: string;
}

/* ======================== Helpers ======================================== */

function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function buildDefaultVisibility<T>(columns: readonly ColumnDef<T>[]): Record<string, boolean> {
  const vis: Record<string, boolean> = {};
  for (const col of columns) {
    vis[col.key] = true;
  }
  return vis;
}

/* ======================== Skeleton ======================================= */

function SkeletonRow({ columns }: { readonly columns: number }) {
  return (
    <TableRow className="animate-pulse">
      {Array.from({ length: columns }).map((_, i) => (
        <TableCell key={i}>
          <div className="h-4 w-3/4 rounded-md bg-muted" />
        </TableCell>
      ))}
    </TableRow>
  );
}

/* ======================== Drag indicator ================================= */

function DragHandle() {
  return (
    <GripVertical className="h-3.5 w-3.5 text-muted-foreground/40 cursor-grab active:cursor-grabbing shrink-0" />
  );
}

/* ======================== Component ====================================== */

export function DataTable<T extends Record<string, unknown>>({
  columns,
  data,
  loading = false,
  emptyMessage = "No records found.",
  onRowClick,
  sortKey,
  sortDirection,
  onSort,
  page,
  totalPages,
  totalElements,
  onPageChange,
  className,
  storageKey,
}: DataTableProps<T>) {
  // Stable storage key derived from column keys
  const baseKey = useMemo(
    () => storageKey ?? `dt_${columns.map((c) => c.key).join("_")}`,
    [storageKey, columns],
  );

  const columnKeys = useMemo(() => columns.map((c) => c.key), [columns]);

  // --- Column order (persisted) ---
  const [columnOrder, setColumnOrder] = useState<string[]>(() =>
    safeJsonParse(localStorage.getItem(`${baseKey}_order`), columnKeys),
  );

  // --- Column visibility (persisted) ---
  const [visible, setVisible] = useState<Record<string, boolean>>(() =>
    safeJsonParse(
      localStorage.getItem(`${baseKey}_vis`),
      buildDefaultVisibility(columns),
    ),
  );

  // Sync if column set changes (e.g. page navigation)
  useEffect(() => {
    setColumnOrder((prev) => {
      const missing = columnKeys.filter((k) => !prev.includes(k));
      const cleaned = prev.filter((k) => columnKeys.includes(k));
      return [...cleaned, ...missing];
    });
    setVisible((prev) => {
      const next = { ...prev };
      for (const k of columnKeys) {
        if (!(k in next)) next[k] = true;
      }
      return next;
    });
  }, [columnKeys.join(",")]);

  // Persist
  useEffect(() => {
    localStorage.setItem(`${baseKey}_order`, JSON.stringify(columnOrder));
  }, [baseKey, columnOrder]);

  useEffect(() => {
    localStorage.setItem(`${baseKey}_vis`, JSON.stringify(visible));
  }, [baseKey, visible]);

  // Derived ordered column defs
  const orderedColumns = useMemo(() => {
    const colMap = new Map(columns.map((c) => [c.key, c]));
    return columnOrder.map((key) => colMap.get(key)).filter(Boolean) as ColumnDef<T>[];
  }, [columnOrder, columns]);

  // Visible count for colspan calculations
  const visibleCount = useMemo(
    () => orderedColumns.filter((c) => visible[c.key]).length,
    [orderedColumns, visible],
  );

  /* ======================== Drag & Drop ================================== */

  const dragSrcRef = useRef<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const onDragStart = useCallback((e: React.DragEvent, index: number) => {
    dragSrcRef.current = index;
    e.dataTransfer.effectAllowed = "move";
    try {
      e.dataTransfer.setData("text/plain", String(index));
    } catch {
      /* noop */
    }
  }, []);

  const onDragOver = useCallback((e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDragOverIdx(index);
  }, []);

  const onDragLeave = useCallback(() => {
    setDragOverIdx(null);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent, targetIndex: number) => {
      e.preventDefault();
      setDragOverIdx(null);
      const srcIndex =
        dragSrcRef.current ??
        parseInt(e.dataTransfer.getData("text/plain"), 10);
      if (isNaN(srcIndex) || srcIndex === targetIndex) return;
      setColumnOrder((prev) => {
        const next = [...prev];
        const [moved] = next.splice(srcIndex, 1);
        next.splice(targetIndex, 0, moved);
        return next;
      });
      dragSrcRef.current = null;
    },
    [],
  );

  /* ======================== Column actions ================================ */

  const moveColumn = useCallback((key: string, direction: -1 | 1) => {
    setColumnOrder((prev) => {
      const idx = prev.indexOf(key);
      if (idx === -1) return prev;
      const target = idx + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }, []);

  const toggleVisible = useCallback((key: string) => {
    setVisible((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const resetLayout = useCallback(() => {
    setColumnOrder(columnKeys);
    setVisible(buildDefaultVisibility(columns));
    localStorage.removeItem(`${baseKey}_order`);
    localStorage.removeItem(`${baseKey}_vis`);
  }, [columnKeys, columns, baseKey]);

  /* ======================== Cell renderer ================================ */

  function getCellValue(row: T, col: ColumnDef<T>): React.ReactNode {
    if (col.render) return col.render(row);
    const value = row[col.key];
    if (value === null || value === undefined) {
      return <span className="text-muted-foreground/50">&mdash;</span>;
    }
    return String(value);
  }

  /* ======================== Render ======================================= */

  return (
    <div className={cn("overflow-hidden rounded-xl border border-black/[0.06] bg-white shadow-sm", className)}>
      {/* Toolbar: column visibility toggle */}
      <div className="flex items-center justify-end gap-2 border-b border-black/[0.06] px-4 py-2 bg-black/[0.02]">
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs">
              <Columns3 className="h-3.5 w-3.5" />
              Columns
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-52" align="end">
            <div className="flex flex-col gap-1.5">
              <p className="text-xs font-semibold text-muted-foreground mb-1">
                Toggle columns
              </p>
              {columns.map((col) => (
                <label
                  key={col.key}
                  className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-muted/50 cursor-pointer"
                >
                  <Checkbox
                    checked={!!visible[col.key]}
                    onCheckedChange={() => toggleVisible(col.key)}
                  />
                  <span className="text-sm">{col.header}</span>
                </label>
              ))}
              <div className="flex justify-between border-t border-border pt-2 mt-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs gap-1"
                  onClick={resetLayout}
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </Button>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <Table className="min-w-full border-separate border-spacing-0">
          <TableHeader className="sticky top-0 z-20 bg-black/[0.02]">
            <TableRow className="border-b border-black/[0.06] hover:bg-transparent">
              {orderedColumns.map((colDef, idx) => {
                if (!visible[colDef.key]) return null;
                const isSorted = sortKey === colDef.key;

                return (
                  <TableHead
                    key={colDef.key}
                    style={{ width: colDef.width }}
                    className={cn(
                      "px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground",
                      dragOverIdx === idx && "bg-primary/10",
                      colDef.className,
                    )}
                  >
                    <div
                      draggable
                      onDragStart={(e) => onDragStart(e, idx)}
                      onDragOver={(e) => onDragOver(e, idx)}
                      onDragLeave={onDragLeave}
                      onDrop={(e) => onDrop(e, idx)}
                      className="flex items-center justify-between gap-1.5 select-none"
                    >
                      {/* Left: drag handle + label + sort */}
                      <div
                        className={cn(
                          "flex items-center gap-1.5",
                          colDef.sortable && "cursor-pointer",
                        )}
                        onClick={
                          colDef.sortable && onSort
                            ? () => onSort(colDef.key)
                            : undefined
                        }
                      >
                        <DragHandle />
                        <span className="font-medium">{colDef.header}</span>
                        {colDef.sortable && isSorted && (
                          <span className="text-primary">
                            {sortDirection === "ASC" ? (
                              <ArrowUp className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5" />
                            )}
                          </span>
                        )}
                      </div>

                      {/* Right: move arrows */}
                      <div className="flex items-center gap-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveColumn(colDef.key, -1);
                          }}
                          className="p-0.5 rounded hover:bg-muted text-muted-foreground/60 hover:text-muted-foreground"
                          aria-label={`Move ${colDef.header} left`}
                        >
                          <ChevronsLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveColumn(colDef.key, 1);
                          }}
                          className="p-0.5 rounded hover:bg-muted text-muted-foreground/60 hover:text-muted-foreground"
                          aria-label={`Move ${colDef.header} right`}
                        >
                          <ChevronsRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>

          <TableBody className="divide-y divide-black/[0.06]">
            {/* Loading skeleton */}
            {loading &&
              Array.from({ length: 5 }).map((_, i) => (
                <SkeletonRow key={`skel-${i}`} columns={visibleCount} />
              ))}

            {/* Empty state */}
            {!loading && data.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={visibleCount}
                  className="px-5 py-16 text-center text-sm text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}

            {/* Data rows */}
            {!loading &&
              data.map((row, rowIdx) => (
                <TableRow
                  key={rowIdx}
                  className={cn(
                    "transition-colors hover:bg-black/[0.02]",
                    onRowClick && "cursor-pointer",
                  )}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {orderedColumns.map((colDef) => {
                    if (!visible[colDef.key]) return null;
                    return (
                      <TableCell
                        key={colDef.key}
                        className={cn("px-5 py-3.5 text-foreground", colDef.className)}
                      >
                        {getCellValue(row, colDef)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      {totalPages !== undefined && totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-black/[0.06] px-5 py-3 bg-black/[0.02]">
          <p className="text-sm text-muted-foreground">
            Page{" "}
            <span className="font-medium text-foreground">
              {(page ?? 0) + 1}
            </span>{" "}
            of{" "}
            <span className="font-medium text-foreground">{totalPages}</span>
            {totalElements !== undefined && (
              <span className="ml-1.5 text-muted-foreground/70">
                ({totalElements} total)
              </span>
            )}
          </p>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={page === 0}
              onClick={() => onPageChange?.((page ?? 0) - 1)}
              className="h-8 w-8 p-0"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={(page ?? 0) + 1 >= totalPages}
              onClick={() => onPageChange?.((page ?? 0) + 1)}
              className="h-8 w-8 p-0"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

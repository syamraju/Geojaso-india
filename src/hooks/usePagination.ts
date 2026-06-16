import { useState, useCallback, useMemo } from "react";

interface PaginationState {
  readonly page: number;
  readonly size: number;
}

interface UsePaginationReturn {
  readonly page: number;
  readonly size: number;
  readonly offset: number;
  readonly setPage: (page: number) => void;
  readonly setSize: (size: number) => void;
  readonly nextPage: () => void;
  readonly prevPage: () => void;
  readonly goToPage: (page: number) => void;
  readonly reset: () => void;
  readonly paginationParams: PaginationState;
}

export function usePagination(
  initialPage: number = 0,
  initialSize: number = 20,
): UsePaginationReturn {
  const [state, setState] = useState<PaginationState>({
    page: initialPage,
    size: initialSize,
  });

  const setPage = useCallback((page: number) => {
    setState((prev) => ({ ...prev, page }));
  }, []);

  const setSize = useCallback((size: number) => {
    setState({ page: 0, size });
  }, []);

  const nextPage = useCallback(() => {
    setState((prev) => ({ ...prev, page: prev.page + 1 }));
  }, []);

  const prevPage = useCallback(() => {
    setState((prev) => ({ ...prev, page: Math.max(0, prev.page - 1) }));
  }, []);

  const goToPage = useCallback((page: number) => {
    setState((prev) => ({ ...prev, page: Math.max(0, page) }));
  }, []);

  const reset = useCallback(() => {
    setState({ page: initialPage, size: initialSize });
  }, [initialPage, initialSize]);

  const offset = useMemo(() => state.page * state.size, [state.page, state.size]);

  const paginationParams = useMemo(() => ({
    page: state.page,
    size: state.size,
  }), [state.page, state.size]);

  return {
    page: state.page,
    size: state.size,
    offset,
    setPage,
    setSize,
    nextPage,
    prevPage,
    goToPage,
    reset,
    paginationParams,
  };
}

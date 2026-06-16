import { useState, useEffect, useCallback } from "react";
import type { ApiResponse } from "@/types/api";

interface UseApiState<T> {
  readonly data: T | null;
  readonly loading: boolean;
  readonly error: string | null;
}

interface UseApiReturn<T> extends UseApiState<T> {
  readonly refetch: () => void;
}

export function useApi<T>(
  fetcher: () => Promise<ApiResponse<T>>,
  deps: readonly unknown[] = [],
): UseApiReturn<T> {
  const [state, setState] = useState<UseApiState<T>>({
    data: null,
    loading: true,
    error: null,
  });

  const execute = useCallback(() => {
    setState((prev) => ({ ...prev, loading: true, error: null }));

    fetcher()
      .then((response) => {
        if (response.success && response.data !== null) {
          setState({ data: response.data, loading: false, error: null });
        } else {
          setState({
            data: null,
            loading: false,
            error: response.error ?? "An unknown error occurred",
          });
        }
      })
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : "An unexpected error occurred";
        setState({ data: null, loading: false, error: message });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    execute();
  }, [execute]);

  return { ...state, refetch: execute };
}

interface UseMutationReturn<TInput, TOutput> {
  readonly data: TOutput | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly mutate: (input: TInput) => Promise<ApiResponse<TOutput>>;
  readonly reset: () => void;
}

export function useMutation<TInput, TOutput>(
  mutator: (input: TInput) => Promise<ApiResponse<TOutput>>,
): UseMutationReturn<TInput, TOutput> {
  const [state, setState] = useState<UseApiState<TOutput>>({
    data: null,
    loading: false,
    error: null,
  });

  const mutate = useCallback(
    async (input: TInput): Promise<ApiResponse<TOutput>> => {
      setState({ data: null, loading: true, error: null });

      try {
        const response = await mutator(input);

        if (response.success && response.data !== null) {
          setState({ data: response.data, loading: false, error: null });
        } else {
          setState({
            data: null,
            loading: false,
            error: response.error ?? "An unknown error occurred",
          });
        }

        return response;
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "An unexpected error occurred";
        setState({ data: null, loading: false, error: message });
        return {
          success: false,
          data: null,
          error: message,
          timestamp: new Date().toISOString(),
        };
      }
    },
    [mutator],
  );

  const reset = useCallback(() => {
    setState({ data: null, loading: false, error: null });
  }, []);

  return { ...state, mutate, reset };
}

export interface ApiResponse<T> {
  readonly success: boolean;
  readonly data: T | null;
  readonly error: string | null;
  readonly timestamp: string;
}

export interface PageResponse<T> {
  readonly content: readonly T[];
  readonly totalElements: number;
  readonly totalPages: number;
  readonly page: number;
  readonly size: number;
  readonly hasNext: boolean;
  readonly hasPrevious: boolean;
}

export interface PaginationParams {
  readonly page?: number;
  readonly size?: number;
  readonly sort?: string;
  readonly direction?: "ASC" | "DESC";
}

export interface SearchParams extends PaginationParams {
  readonly query?: string;
}

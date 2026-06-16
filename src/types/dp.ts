export type Language = "en" | "ml" | "hi" | "ta" | "kn";

export interface DataPrincipal {
  readonly id: string;
  readonly ucicId: string;
  readonly name: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly preferredLanguage: Language;
  readonly active: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface DpSearchParams {
  readonly query?: string;
  readonly page?: number;
  readonly size?: number;
  readonly sort?: string;
  readonly direction?: "ASC" | "DESC";
}

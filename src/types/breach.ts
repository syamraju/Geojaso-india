export type BreachSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type BreachStatus = 'DETECTED' | 'INVESTIGATING' | 'CONTAINED' | 'RESOLVED' | 'CLOSED';

export interface BreachIncident {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly severity: BreachSeverity;
  readonly status: BreachStatus;
  readonly source: string;
  readonly sourceType: string;
  readonly detectedAt: string;
  readonly reportedCertInAt: string | null;
  readonly reportedDpbAt: string | null;
  readonly certInDeadline: string | null;
  readonly dpbDeadline: string | null;
  readonly affectedDpCount: number;
  readonly estimatedAffectedCount: number;
  readonly dataCategoriesAffected: readonly string[];
  readonly rootCause: string | null;
  readonly remediationNotes: string | null;
  readonly investigationLead: string | null;
  readonly assignedTo: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly createdBy: string | null;
}

export interface BreachReport {
  readonly id: string;
  readonly incidentId: string;
  readonly reportType: 'CERT_IN' | 'DPB' | 'INTERNAL';
  readonly status: 'DRAFT' | 'SUBMITTED' | 'ACKNOWLEDGED';
  readonly content: string | null;
  readonly submittedAt: string | null;
  readonly createdAt: string;
}

export interface BreachDashboardData {
  readonly totalIncidents: number;
  readonly bySeverity: Readonly<Record<string, number>>;
  readonly byStatus: Readonly<Record<string, number>>;
  readonly avgResolutionDays: number;
}

export interface BreachFilterParams {
  readonly severity?: BreachSeverity;
  readonly status?: BreachStatus;
  readonly query?: string;
  readonly page?: number;
  readonly size?: number;
  readonly sort?: string;
  readonly direction?: 'ASC' | 'DESC';
}

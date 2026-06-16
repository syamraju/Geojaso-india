export type GrievanceStatus = 'OPEN' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED' | 'ESCALATED';

export type GrievancePriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface Grievance {
  readonly id: string;
  readonly dpId: string;
  readonly dpName: string;
  readonly category: string;
  readonly description: string;
  readonly status: GrievanceStatus;
  readonly priority: GrievancePriority;
  readonly ticketId: string;
  readonly slaDeadline: string;
  readonly assignedTo: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface GrievanceMessage {
  readonly id: string;
  readonly senderRole: string;
  readonly senderName: string;
  readonly content: string;
  readonly createdAt: string;
}

export interface GrievanceFilterParams {
  readonly status?: GrievanceStatus;
  readonly priority?: GrievancePriority;
  readonly category?: string;
  readonly query?: string;
  readonly page?: number;
  readonly size?: number;
  readonly sort?: string;
  readonly direction?: 'ASC' | 'DESC';
}

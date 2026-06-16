export type RightsRequestType = 'ACCESS' | 'CORRECTION' | 'ERASURE' | 'NOMINATION' | 'PORTABILITY';

export type RightsRequestStatus = 'SUBMITTED' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED' | 'ESCALATED';

export interface RightsRequest {
  readonly id: string;
  readonly dpId: string;
  readonly dpName: string;
  readonly type: RightsRequestType;
  readonly status: RightsRequestStatus;
  readonly description: string;
  readonly referenceId: string;
  readonly slaDeadline: string;
  readonly assignedTo: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface RightsRequestAction {
  readonly id: string;
  readonly actorId: string;
  readonly actorName: string;
  readonly action: string;
  readonly notes: string;
  readonly createdAt: string;
}

export interface RightsFilterParams {
  readonly type?: RightsRequestType;
  readonly status?: RightsRequestStatus;
  readonly query?: string;
  readonly page?: number;
  readonly size?: number;
  readonly sort?: string;
  readonly direction?: 'ASC' | 'DESC';
}

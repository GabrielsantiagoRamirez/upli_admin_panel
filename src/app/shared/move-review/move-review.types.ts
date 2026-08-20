import type {
  MoveAdminOnboardingReviewRequest,
  MoveOnboardingReviewAction,
} from '../../core/admin-api/admin-move-onboarding.models';

export type MoveReviewSubject = 'document' | 'identity' | 'license' | 'profile' | 'vehicle';

export interface MoveReviewActionOption {
  action: MoveOnboardingReviewAction;
  label: string;
  reasonRequired: boolean;
}

export interface MoveReviewSubmission extends MoveAdminOnboardingReviewRequest {
  action: MoveOnboardingReviewAction;
  rowVersion: string;
}

export interface MoveParsedStatus {
  key: 'approved' | 'blocked' | 'draft' | 'pending' | 'rejected' | 'suspended' | 'unknown';
  label: string;
}

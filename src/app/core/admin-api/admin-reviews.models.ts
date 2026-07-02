export interface ModerateReviewRequest {
  status: 'active' | 'hidden' | string;
  reason?: string;
}

export interface AdminReviewItem {
  id?: number | string;
  businessId?: number | string;
  businessName?: string;
  userId?: number | string;
  userDisplayName?: string;
  userName?: string;
  rating?: number;
  comment?: string;
  status?: string;
  createdAt?: string;
}

export interface AdminReviewsPage {
  items?: AdminReviewItem[];
  page?: number;
  pageSize?: number;
  total?: number;
  totalPages?: number;
}

export interface AdminReviewsFilters {
  status?: string;
  page?: number;
  pageSize?: number;
  businessId?: number | string;
}

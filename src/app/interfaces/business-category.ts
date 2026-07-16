export type ExperienceBucket = 'day' | 'night' | '24h';

export interface BusinessCategory {
  id: number;
  code: string;
  name: string;
  active: boolean;
  experienceBucket?: ExperienceBucket | string | null;
}

export interface BusinessCategoryGroup {
  bucket: ExperienceBucket | 'other';
  label: string;
  items: BusinessCategory[];
}

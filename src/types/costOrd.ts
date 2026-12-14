export type EntryType = 'Costing' | 'Ordering' | 'Lining' | 'Contrast';
export type EntryStatus = 'En cours' | 'Terminé' | 'Validé';
export type PendingTaskStatus = 'En cours' | 'Terminé';
export type PatternTechStatus = 'Done' | 'Not Done';

export type EntrySearchCategory =
  | 'all'
  | 'customer'
  | 'merchandiser'
  | 'factory'
  | 'merchandisingManager'
  | 'salesExecutive'
  | 'salesManager';

export type SearchCategory =
  | EntrySearchCategory
  | 'customerMens'
  | 'customerLadies'
  | 'garmentTech'
  | 'patternTech';

export type TechRoleType = 'garmentTech' | 'patternTech';

export type WorkspaceTab = 'database' | 'genealogy' | 'summary';
export type DesignTheme = 'pastel' | 'ocean' | 'solar';

export interface OrgNode {
  id: string;
  ownerId: string;
  salesManager: string;
  salesExecutive: string;
  merchandisingManager: string;
  factory: string;
  merchandiser: string;
  customer: string;
  customerMens?: string;
  customerLadies?: string;
  garmentTech?: string;
  patternTech?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TechMember {
  id: string;
  ownerId: string;
  roleType: TechRoleType;
  name: string;
  factory: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TechRelation {
  id: string;
  ownerId: string;
  patternTech: string;
  garmentTech: string;
  customerLadies: string;
  customerMens: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CostOrdEntry {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  season: string;
  customer: string;
  style: string;
  color: string;
  entryType: EntryType;
  status: EntryStatus;
  cu: number;
  fabricType: string;
  url: string;
  salesManager: string;
  salesExecutive: string;
  merchandisingManager: string;
  factory: string;
  merchandiser: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PendingTask {
  id: string;
  ownerId: string;
  date?: string; // YYYY-MM-DD
  season?: string;
  entryType?: EntryType;
  customer: string;
  style: string;
  merchandiser?: string;
  patternTechStatus?: PatternTechStatus;
  quantity: number;
  status: PendingTaskStatus;
  linkedEntryId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  salesManager: 100,
  salesExecutive: 100,
  merchandisingManager: 100,
  factory: 50,
  merchandiser: 120,
  customer: 120,
  customerMens: 120,
  customerLadies: 120,
  customerRelation: 200,
  garmentTech: 120,
  patternTech: 120,
  techName: 120,
  season: 40,
  style: 120,
  color: 80,
  fabricType: 120,
  url: 500,
  notes: 500,
} as const;

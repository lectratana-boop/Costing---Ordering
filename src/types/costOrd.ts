export type EntryType = 'Costing' | 'Ordering';
export type EntryStatus = 'En cours' | 'Terminé' | 'Validé';

export type SearchCategory =
  | 'all'
  | 'customer'
  | 'merchandiser'
  | 'factory'
  | 'merchandisingManager'
  | 'salesExecutive'
  | 'salesManager';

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

export const FIELD_LIMITS = {
  salesManager: 100,
  salesExecutive: 100,
  merchandisingManager: 100,
  factory: 50,
  merchandiser: 120,
  customer: 120,
  season: 40,
  style: 120,
  color: 80,
  fabricType: 120,
  url: 500,
  notes: 500,
} as const;

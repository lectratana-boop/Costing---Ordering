import { CostOrdEntry, OrgNode } from '../types/costOrd';

type OrgSeedRow = Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

const RAW_ORG_MATRIX: OrgSeedRow[] = [
  // Sales Executive: Zo -> Merchandising Manager: Ravaka
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'TANA', merchandiser: 'Nirilanto', customer: 'Uniq Mens + Ladies' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'TANA', merchandiser: 'Nirilanto', customer: 'FOM Mens + Ladies' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'TANA', merchandiser: 'Mireille', customer: 'Woolworths T48' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'TANA', merchandiser: 'Mireille', customer: 'WW Edit' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'TANA', merchandiser: 'Mireille', customer: 'WW Icon' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'TANA', merchandiser: 'Mireille', customer: 'WW T43' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'TANA', merchandiser: 'Nampionina', customer: 'Old Khaki Mens + Ladies' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'TANA', merchandiser: 'Nampionina', customer: 'Kway' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'TANA', merchandiser: 'Nampionina', customer: 'Fields' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'ABE', merchandiser: 'Manitra', customer: 'Polo Mens + Ladies SMS/Bulk' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'ABE', merchandiser: 'Manitra', customer: 'Spitz' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'ABE', merchandiser: 'Manitra', customer: 'John Craig' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'ABE', merchandiser: 'Manitra', customer: 'Fabiani' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'ABE', merchandiser: 'Manitra', customer: 'Country Road' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'ABE', merchandiser: 'Miantsa FI', customer: 'Pringle Mens + Ladies' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'ABE', merchandiser: 'Miantsa FI', customer: 'Trappers Mens' },
  { salesManager: '', salesExecutive: 'Zo', merchandisingManager: 'Ravaka', factory: 'ABE', merchandiser: 'Miantsa FI', customer: 'Trappers Ladies' },

  // Sales Executive: Khusboo -> Merchandising Manager: Tsiry
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'TANA', merchandiser: 'Ando', customer: 'Devred' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'TANA', merchandiser: 'Ando', customer: 'Everlane' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'TANA', merchandiser: 'Ando', customer: 'Blue Industry' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'TANA', merchandiser: 'Ando', customer: 'Atica' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'ABE', merchandiser: 'Joslin', customer: 'Brooks Brothers Dress Shirts' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'ABE', merchandiser: 'Joslin', customer: 'Brooks Brothers Sport Shirts' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'ABE', merchandiser: 'Fredo', customer: 'Next' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'ABE', merchandiser: 'Fredo', customer: 'Aldeno' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'ABE', merchandiser: 'Fredo', customer: 'Potential pipelines' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'MRU', merchandiser: 'Jayshree', customer: 'Greyson' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'MRU', merchandiser: 'Jayshree', customer: 'Out of Africa' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'MRU', merchandiser: 'Jayshree', customer: 'Mens Weekend' },
  { salesManager: '', salesExecutive: 'Khusboo', merchandisingManager: 'Tsiry', factory: 'MRU', merchandiser: 'Jayshree', customer: 'Rohan Design' },

  // Sales Executive: Ved -> Merchandising Manager: Miantsa
  { salesManager: '', salesExecutive: 'Ved', merchandisingManager: 'Miantsa', factory: 'TANA', merchandiser: 'Nofy + Miora + Michella', customer: 'J crew' },
  { salesManager: '', salesExecutive: 'Ved', merchandisingManager: 'Miantsa', factory: 'ABE', merchandiser: 'Anja + Mahatondra + Sylvio', customer: 'J crew' },
  { salesManager: '', salesExecutive: 'Ved', merchandisingManager: 'Miantsa', factory: 'ABE', merchandiser: 'Anja + Mahatondra + Sylvio', customer: 'Alban Rowe' },
  { salesManager: '', salesExecutive: 'Ved', merchandisingManager: 'Miantsa', factory: 'ABE', merchandiser: 'Anja + Mahatondra + Sylvio', customer: 'Versa' },
  { salesManager: '', salesExecutive: 'Ved', merchandisingManager: 'Miantsa', factory: 'ABE', merchandiser: 'Fitahina', customer: 'Dimensions' },
  { salesManager: '', salesExecutive: 'Ved', merchandisingManager: 'Miantsa', factory: 'ABE', merchandiser: 'Fitahina', customer: 'State & Liberty' },

  // Sales Executive: Rabin
  { salesManager: '', salesExecutive: 'Rabin', merchandisingManager: 'Fozia', factory: 'TANA', merchandiser: 'Maria', customer: 'Faherty Mens SMS & Bulk' },
  { salesManager: '', salesExecutive: 'Rabin', merchandisingManager: 'Fozia', factory: 'TANA', merchandiser: 'Maria', customer: 'Faherty bottoms @ Cottonline' },
  { salesManager: '', salesExecutive: 'Rabin', merchandisingManager: 'Fozia', factory: 'TANA', merchandiser: 'Miora Andry', customer: 'Faherty Ladies' },
  { salesManager: '', salesExecutive: 'Rabin', merchandisingManager: 'Fozia', factory: 'TANA', merchandiser: 'Miora Andry', customer: 'Rag & Bone' },
  { salesManager: '', salesExecutive: 'Rabin', merchandisingManager: 'Tsiry', factory: 'ABE', merchandiser: 'Christina', customer: 'Mango Mens' },
  { salesManager: '', salesExecutive: 'Rabin', merchandisingManager: 'Tsiry', factory: 'ABE', merchandiser: 'Christina', customer: 'Scalpers' },
  { salesManager: '', salesExecutive: 'Rabin', merchandisingManager: 'Tsiry', factory: 'ABE', merchandiser: 'Christina', customer: 'Cortefiel' },
  { salesManager: '', salesExecutive: 'Rabin', merchandisingManager: 'Tsiry', factory: 'ABE', merchandiser: 'Christina', customer: 'Sfera / El Cortes' },

  // Sales Executive: Arnaud
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Jayshree', factory: 'TANA', merchandiser: 'Anjara', customer: 'Orvis' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Jayshree', factory: 'TANA', merchandiser: 'Anjara', customer: 'Evereve' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Christina', customer: 'Untuckit' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Christina', customer: 'Savile Row' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Christina', customer: 'Haggar' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Christina', customer: 'NIGD Project' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Anita + Naritiana', customer: 'Dillards R&Y' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Anita + Naritiana', customer: 'Dillards ROWM' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Anita + Naritiana', customer: 'Dillards Daniel Cremieux' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Anita + Naritiana', customer: 'Dillards Cremieux Signature' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Anita + Naritiana', customer: 'Dillards HSM' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Anita + Naritiana', customer: 'Dillards Murano' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Fozia', factory: 'ABE', merchandiser: 'Anita + Naritiana', customer: 'Dillards Boys' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Devika', factory: 'ABE', merchandiser: 'Devika/Irene', customer: 'Frank & Eileen' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Devika', factory: 'ABE', merchandiser: 'Devika/Irene', customer: 'Dillards Cremieux Jeans' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Devika', factory: 'ABE', merchandiser: 'Devika/Irene', customer: 'Cutter & Buck' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Devika', factory: 'ABE', merchandiser: 'Devika/Irene', customer: 'SIMMS' },
  { salesManager: '', salesExecutive: 'Arnaud', merchandisingManager: 'Devika', factory: 'ABE', merchandiser: 'Devika/Irene', customer: 'David Donahue' },
];

export function buildSeedOrgNodes(ownerId = 'local-preview'): OrgNode[] {
  return RAW_ORG_MATRIX.map((row, idx) => ({
    id: `org-seed-${String(idx + 1).padStart(3, '0')}`,
    ownerId,
    ...row,
  }));
}

export function buildSeedCostOrdEntries(ownerId = 'local-preview'): CostOrdEntry[] {
  return [
    {
      id: 'entry-seed-001',
      ownerId,
      date: '2026-12-01',
      season: 'S27',
      customer: 'Kway',
      style: 'KWAY 244',
      color: '',
      entryType: 'Costing',
      status: 'Terminé',
      cu: 1.7,
      fabricType: 'Check 2.4 cm',
      url: 'https://prnt.sc/Ype83XrHRnyd',
      salesManager: '',
      salesExecutive: 'Zo',
      merchandisingManager: 'Ravaka',
      factory: 'TANA',
      merchandiser: 'Nampionina',
      notes: '',
    },
    {
      id: 'entry-seed-002',
      ownerId,
      date: '2026-12-01',
      season: 'SS27',
      customer: 'EDGARS',
      style: 'Arneta Shirt',
      color: '',
      entryType: 'Costing',
      status: 'Terminé',
      cu: 1.38,
      fabricType: 'plain PD',
      url: 'https://prnt.sc/wP61cqNykQYj',
      salesManager: '',
      salesExecutive: 'Zo',
      merchandisingManager: 'Ravaka',
      factory: 'TANA',
      merchandiser: 'Nampionina',
      notes: '',
    },
    {
      id: 'entry-seed-003',
      ownerId,
      date: '2026-12-01',
      season: 'SS27',
      customer: 'Uniq Mens + Ladies',
      style: 'UNQ-OXF-112',
      color: 'Sky Blue',
      entryType: 'Ordering',
      status: 'Terminé',
      cu: 1.52,
      fabricType: 'Oxford 40s',
      url: 'https://prnt.sc/Ype83XrHRnyd',
      salesManager: '',
      salesExecutive: 'Zo',
      merchandisingManager: 'Ravaka',
      factory: 'TANA',
      merchandiser: 'Nirilanto',
      notes: 'Bulk order confirmé',
    },
    {
      id: 'entry-seed-004',
      ownerId,
      date: '2026-11-30',
      season: 'AW27',
      customer: 'Devred',
      style: 'DEV-LIN-08',
      color: 'Navy',
      entryType: 'Costing',
      status: 'Validé',
      cu: 1.64,
      fabricType: 'Linen Cotton Blend',
      url: 'https://prnt.sc/wP61cqNykQYj',
      salesManager: '',
      salesExecutive: 'Khusboo',
      merchandisingManager: 'Tsiry',
      factory: 'TANA',
      merchandiser: 'Ando',
      notes: '',
    },
  ];
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  const monthLabel = months[(m - 1 + 12) % 12] || '';
  return `${d} ${monthLabel} ${y}`;
}

export function formatCompactDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  const monthLabel = months[(m - 1 + 12) % 12] || '';
  return `${d} ${monthLabel} ${String(y).slice(-2)}`;
}

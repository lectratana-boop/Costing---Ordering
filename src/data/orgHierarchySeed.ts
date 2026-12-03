import { CostOrdEntry, OrgNode, TechMember, TechRelation } from '../types/costOrd';

type OrgSeedRow = Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>;

function deriveMensLadies(customer: string): { customerMens: string; customerLadies: string } {
  const lower = customer.toLowerCase();
  const hasMens = /\bmens\b/.test(lower);
  const hasLadies = /\bladies\b/.test(lower);
  if (hasMens && hasLadies) {
    const base = customer
      .replace(/mens\s*\+\s*ladies/i, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
    return {
      customerMens: `${base} Mens`.trim(),
      customerLadies: `${base} Ladies`.trim(),
    };
  }
  if (hasMens) return { customerMens: customer, customerLadies: '' };
  if (hasLadies) return { customerMens: '', customerLadies: customer };
  return { customerMens: '', customerLadies: '' };
}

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

export function buildSeedTechMembers(ownerId = 'local-preview'): TechMember[] {
  const patternTechs = [
    { name: 'Williamn', factory: 'ABE' },
    { name: 'Lova', factory: 'ABE' },
    { name: 'Nicolas', factory: 'ABE' },
    { name: 'Haja', factory: 'TANA' },
    { name: 'Tiana Nantenaina', factory: 'ABE' },
    { name: 'Niaina', factory: 'ABE' },
    { name: 'Michel RAFARALAHY', factory: 'TANA' },
    { name: 'Joh', factory: 'TANA' },
  ];
  const garmentTechs = [
    { name: 'Sandra R', factory: 'TANA' },
    { name: 'Annie', factory: 'ABE' },
    { name: 'Tom na Toky manitra', factory: 'ABE' },
    { name: 'Josoa', factory: 'TANA' },
    { name: 'Miantsa fitia', factory: 'ABE' },
    { name: 'Andrianina', factory: 'TANA' },
  ];
  return [
    ...patternTechs.map((t, idx) => ({
      id: `tech-pt-${String(idx + 1).padStart(3, '0')}`,
      ownerId,
      roleType: 'patternTech' as const,
      name: t.name,
      factory: t.factory,
    })),
    ...garmentTechs.map((t, idx) => ({
      id: `tech-gt-${String(idx + 1).padStart(3, '0')}`,
      ownerId,
      roleType: 'garmentTech' as const,
      name: t.name,
      factory: t.factory,
    })),
  ];
}

export function buildSeedTechRelations(ownerId = 'local-preview'): TechRelation[] {
  const rows: Omit<TechRelation, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>[] = [
    { patternTech: 'Williamn', garmentTech: 'Sandra R', customerLadies: 'Cap union', customerMens: '' },
    { patternTech: 'Williamn', garmentTech: 'Annie', customerLadies: 'Pringles', customerMens: '' },
    { patternTech: 'Lova', garmentTech: 'Sandra R', customerLadies: '', customerMens: 'Cap union' },
    { patternTech: 'Lova', garmentTech: 'Tom na Toky manitra', customerLadies: 'Brooks', customerMens: 'Brooks' },
    { patternTech: 'Nicolas', garmentTech: 'Josoa', customerLadies: '', customerMens: 'dillard Rowm/ daniel cremieux/cremieix jeans' },
    { patternTech: 'Haja', garmentTech: 'Miantsa fitia', customerLadies: '', customerMens: 'Pringles' },
    { patternTech: 'Haja', garmentTech: 'Josoa', customerLadies: '', customerMens: 'Kway' },
    { patternTech: 'Tiana Nantenaina', garmentTech: 'Josoa', customerLadies: '', customerMens: 'Spitz' },
    { patternTech: 'Niaina', garmentTech: 'Annie', customerLadies: '', customerMens: 'JCREW and Boys' },
    { patternTech: 'Michel RAFARALAHY', garmentTech: 'Sandra R', customerLadies: '', customerMens: 'Woolworths' },
    { patternTech: 'Joh', garmentTech: 'Andrianina', customerLadies: 'Woolworths', customerMens: '' },
  ];

  return rows.map((row, idx) => ({
    id: `rel-seed-${String(idx + 1).padStart(3, '0')}`,
    ownerId,
    ...row,
  }));
}

function getTechSummaryForSeedCustomer(customer: string): {
  customerMens?: string;
  customerLadies?: string;
  garmentTech?: string;
  patternTech?: string;
} {
  const norm = normalizeText(customer);
  if (norm === 'pringle mens + ladies') {
    return {
      customerLadies: 'Pringles',
      customerMens: 'Pringles',
      garmentTech: 'Annie (L) / Miantsa fitia (M)',
      patternTech: 'Williamn (L) / Haja (M)',
    };
  }
  if (norm === 'woolworths t48' || norm === 'ww edit' || norm === 'ww icon' || norm === 'ww t43') {
    return {
      customerLadies: 'Woolworths',
      customerMens: 'Woolworths',
      garmentTech: 'Andrianina (L) / Sandra R (M)',
      patternTech: 'Joh (L) / Michel RAFARALAHY (M)',
    };
  }
  if (norm === 'brooks brothers dress shirts' || norm === 'brooks brothers sport shirts') {
    return {
      customerLadies: 'Brooks',
      customerMens: 'Brooks',
      garmentTech: 'Tom na Toky manitra',
      patternTech: 'Lova',
    };
  }
  if (norm === 'kway') {
    return {
      customerMens: 'Kway',
      garmentTech: 'Josoa',
      patternTech: 'Haja',
    };
  }
  if (norm === 'spitz') {
    return {
      customerMens: 'Spitz',
      garmentTech: 'Josoa',
      patternTech: 'Tiana Nantenaina',
    };
  }
  if (norm === 'j crew' || norm === 'dillards boys') {
    return {
      customerMens: 'JCREW and Boys',
      garmentTech: 'Annie',
      patternTech: 'Niaina',
    };
  }
  if (
    norm === 'dillards rowm' ||
    norm === 'dillards daniel cremieux' ||
    norm === 'dillards cremieux jeans' ||
    norm === 'dillards cremieux signature'
  ) {
    return {
      customerMens: 'dillard Rowm/ daniel cremieux/cremieix jeans',
      garmentTech: 'Josoa',
      patternTech: 'Nicolas',
    };
  }
  return {};
}

const CUSTOMER_KEYWORD_GROUPS: string[][] = [
  ['pringle', 'pringles'],
  ['woolworths', 'ww edit', 'ww icon', 'ww t43', 'ww t48'],
  ['brooks', 'brooks brothers'],
  ['j crew', 'jcrew'],
  ['dillards boys', 'jcrew and boys'],
  ['dillards rowm', 'dillard rowm', 'daniel cremieux', 'cremieux jeans', 'cremieix jeans'],
  ['kway'],
  ['spitz'],
  ['cap union'],
];

export function doesTextMatchCustomerAlias(textA: string, textB: string): boolean {
  const a = normalizeText(textA);
  const b = normalizeText(textB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= 4 && b.includes(a)) return true;
  if (b.length >= 4 && a.includes(b)) return true;

  for (const group of CUSTOMER_KEYWORD_GROUPS) {
    const matchA = group.some((kw) => a.includes(kw));
    const matchB = group.some((kw) => b.includes(kw));
    if (matchA && matchB) return true;
  }
  return false;
}

export function doesTechRelationMatchCustomer(rel: TechRelation, customerName: string): boolean {
  return (
    doesTextMatchCustomerAlias(rel.customerLadies, customerName) ||
    doesTextMatchCustomerAlias(rel.customerMens, customerName)
  );
}

export function buildSeedOrgNodes(ownerId = 'local-preview'): OrgNode[] {
  return RAW_ORG_MATRIX.map((row, idx) => {
    const ml = deriveMensLadies(row.customer);
    const tech = getTechSummaryForSeedCustomer(row.customer);
    return {
      id: `org-seed-${String(idx + 1).padStart(3, '0')}`,
      ownerId,
      ...row,
      customerMens: tech.customerMens ?? ml.customerMens,
      customerLadies: tech.customerLadies ?? ml.customerLadies,
      garmentTech: tech.garmentTech ?? '',
      patternTech: tech.patternTech ?? '',
    };
  });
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
    {
      id: 'entry-seed-005',
      ownerId,
      date: '2026-11-26',
      season: 'SS27',
      customer: 'Woolworths T48',
      style: 'WW-POPLIN-48',
      color: 'White',
      entryType: 'Ordering',
      status: 'Validé',
      cu: 1.45,
      fabricType: 'Poplin 50s',
      url: 'https://prnt.sc/Ype83XrHRnyd',
      salesManager: '',
      salesExecutive: 'Zo',
      merchandisingManager: 'Ravaka',
      factory: 'TANA',
      merchandiser: 'Mireille',
      notes: 'Ordering semaine précédente',
    },
    {
      id: 'entry-seed-006',
      ownerId,
      date: '2026-11-19',
      season: 'SS27',
      customer: 'Mango Mens',
      style: 'MNG-DENIM-21',
      color: 'Indigo',
      entryType: 'Ordering',
      status: 'Terminé',
      cu: 1.82,
      fabricType: 'Chambray 6oz',
      url: 'https://prnt.sc/wP61cqNykQYj',
      salesManager: '',
      salesExecutive: 'Rabin',
      merchandisingManager: 'Tsiry',
      factory: 'ABE',
      merchandiser: 'Christina',
      notes: 'Ordering archivé S47',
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

const SHORT_MONTHS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

export function formatShortDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthLabel = SHORT_MONTHS[(m - 1 + 12) % 12] || '';
  return `${d} ${monthLabel} ${y}`;
}

export function formatCompactDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [, m, d] = isoDate.split('-').map(Number);
  const monthLabel = SHORT_MONTHS[(m - 1 + 12) % 12] || '';
  return `${d} ${monthLabel}`;
}

function parseUtcDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIsoDateUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekStartIso(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const dt = parseUtcDate(isoDate);
  const day = dt.getUTCDay(); // 0=Sun, 1=Mon, ...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return toIsoDateUtc(dt);
}

export function getCurrentWeekStartIso(): string {
  return getWeekStartIso(getTodayIso());
}

export function getWeekEndIso(weekStartIso: string): string {
  if (!weekStartIso || !/^\d{4}-\d{2}-\d{2}$/.test(weekStartIso)) return weekStartIso;
  const dt = parseUtcDate(weekStartIso);
  dt.setUTCDate(dt.getUTCDate() + 6);
  return toIsoDateUtc(dt);
}

export function getIsoWeekNumber(isoDate: string): number {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 0;
  const dt = parseUtcDate(isoDate);
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  return Math.ceil(((dt.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export function formatWeekRangeLabel(weekStartIso: string): string {
  if (!weekStartIso || !/^\d{4}-\d{2}-\d{2}$/.test(weekStartIso)) return weekStartIso;
  const endIso = getWeekEndIso(weekStartIso);
  const weekNum = getIsoWeekNumber(weekStartIso);
  const [sy, sm, sd] = weekStartIso.split('-').map(Number);
  const [ey, em, ed] = endIso.split('-').map(Number);
  const sMon = SHORT_MONTHS[(sm - 1 + 12) % 12] || '';
  const eMon = SHORT_MONTHS[(em - 1 + 12) % 12] || '';
  if (sy === ey && sm === em) {
    return `Sem. ${weekNum} · ${sd}–${ed} ${eMon} ${ey}`;
  }
  return `Sem. ${weekNum} · ${sd} ${sMon} – ${ed} ${eMon} ${ey}`;
}

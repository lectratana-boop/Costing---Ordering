import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronRight,
  Edit2,
  GitBranch,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  CostOrdEntry,
  OrgNode,
  SearchCategory,
  TechMember,
  TechRelation,
} from '../types/costOrd';
import {
  doesTechRelationMatchCustomer,
  doesTextMatchCustomerAlias,
  formatShortDate,
  normalizeText,
} from '../data/orgHierarchySeed';

interface GenealogyExplorerProps {
  orgNodes: OrgNode[];
  techMembers: TechMember[];
  techRelations: TechRelation[];
  entries: CostOrdEntry[];
  onAddOrgNode: () => void;
  onOpenTechListsModal: () => void;
  onEditOrgNode: (node: OrgNode) => void;
  onDeleteOrgNode: (node: OrgNode) => void;
  onCreateEntryForLineage: (node: OrgNode) => void;
  onOpenEntry: (entry: CostOrdEntry) => void;
}

const CATEGORY_OPTIONS: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'Toutes catégories' },
  { id: 'customer', label: 'Customer' },
  { id: 'customerMens', label: 'Customer Mens' },
  { id: 'customerLadies', label: 'Customer Ladies' },
  { id: 'merchandiser', label: 'Merchandiser' },
  { id: 'garmentTech', label: 'Garment Tech' },
  { id: 'patternTech', label: 'Pattern Tech' },
  { id: 'factory', label: 'Factorie' },
  { id: 'merchandisingManager', label: 'Merch. Manager' },
  { id: 'salesExecutive', label: 'Sales Executive' },
  { id: 'salesManager', label: 'Sales Manager' },
];

const EXEC_CARD_PALETTES = [
  {
    header: 'bg-gradient-to-r from-[#0e2654] via-[#173a7a] to-[#1e40af] border-b border-blue-900/60 text-white',
    bevel: 'shadow-[0_14px_28px_-14px_rgba(13,33,73,0.28),0_4px_10px_-3px_rgba(37,99,235,0.14)] border-blue-200/80',
  },
  {
    header: 'bg-gradient-to-r from-[#1e1b4b] via-[#312e81] to-[#4c1d95] border-b border-indigo-900/60 text-white',
    bevel: 'shadow-[0_14px_28px_-14px_rgba(49,46,129,0.28),0_4px_10px_-3px_rgba(124,58,237,0.14)] border-violet-200/80',
  },
  {
    header: 'bg-gradient-to-r from-[#064e3b] via-[#047857] to-[#0f766e] border-b border-emerald-900/60 text-white',
    bevel: 'shadow-[0_14px_28px_-14px_rgba(6,78,59,0.26),0_4px_10px_-3px_rgba(16,185,129,0.14)] border-emerald-200/80',
  },
  {
    header: 'bg-gradient-to-r from-[#0c4a6e] via-[#0369a1] to-[#1d4ed8] border-b border-sky-900/60 text-white',
    bevel: 'shadow-[0_14px_28px_-14px_rgba(12,74,110,0.26),0_4px_10px_-3px_rgba(2,132,199,0.14)] border-sky-200/80',
  },
  {
    header: 'bg-gradient-to-r from-[#581c87] via-[#7e22ce] to-[#4338ca] border-b border-purple-900/60 text-white',
    bevel: 'shadow-[0_14px_28px_-14px_rgba(88,28,135,0.26),0_4px_10px_-3px_rgba(147,51,234,0.14)] border-purple-200/80',
  },
];

function getFactorySurfaceClass(factory: string): string {
  const f = factory.toUpperCase();
  if (f.includes('TANA')) return 'bg-sky-50/75 border-sky-200';
  if (f.includes('ABE')) return 'bg-emerald-50/75 border-emerald-200';
  if (f.includes('MRU')) return 'bg-amber-50/75 border-amber-200';
  return 'bg-violet-50/75 border-violet-200';
}

const PASTEL_ROW_CLASSES = [
  'bg-white',
  'bg-sky-50/85',
  'bg-pink-50/80',
  'bg-violet-50/85',
];

function getNodeFieldValue(node: OrgNode, cat: Exclude<SearchCategory, 'all'>): string {
  return (node[cat] || '').trim();
}

function getCreatedMillis(item: { id: string; createdAt?: unknown }): number {
  const ca = item.createdAt as
    | { toMillis?: () => number; seconds?: number; nanoseconds?: number }
    | number
    | string
    | undefined;
  if (typeof ca === 'number' && !Number.isNaN(ca)) return ca;
  if (typeof ca === 'string') {
    const parsed = Date.parse(ca);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (ca && typeof ca === 'object') {
    if (typeof ca.toMillis === 'function') return ca.toMillis();
    if (typeof ca.seconds === 'number') {
      return ca.seconds * 1000 + Math.floor((ca.nanoseconds || 0) / 1e6);
    }
  }
  const idMatch = item.id.match(/^(?:entry|task|org|tech|rel)-(\d{10,16})-/);
  if (idMatch) return Number(idMatch[1]) || 0;
  return 0;
}

interface ExecGroup {
  salesExecutive: string;
  salesManagers: string[];
  managers: {
    merchandisingManager: string;
    factories: {
      factory: string;
      merchandisers: {
        merchandiser: string;
        nodes: OrgNode[];
      }[];
    }[];
  }[];
}

export const GenealogyExplorer: React.FC<GenealogyExplorerProps> = ({
  orgNodes,
  techMembers,
  techRelations,
  entries,
  onAddOrgNode,
  onOpenTechListsModal,
  onEditOrgNode,
  onDeleteOrgNode,
  onCreateEntryForLineage,
  onOpenEntry,
}) => {
  const [category, setCategory] = useState<SearchCategory>('all');
  const [selectedValue, setSelectedValue] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const categoryValues = useMemo(() => {
    const cat = category;
    if (cat === 'all') return [];
    const set = new Set<string>();
    orgNodes.forEach((n) => {
      const val = getNodeFieldValue(n, cat);
      if (val) set.add(val);
    });
    if (cat === 'garmentTech') {
      techMembers
        .filter((t) => t.roleType === 'garmentTech')
        .forEach((t) => {
          if (t.name.trim()) set.add(t.name.trim());
        });
      techRelations.forEach((r) => {
        if (r.garmentTech.trim()) set.add(r.garmentTech.trim());
      });
    }
    if (cat === 'patternTech') {
      techMembers
        .filter((t) => t.roleType === 'patternTech')
        .forEach((t) => {
          if (t.name.trim()) set.add(t.name.trim());
        });
      techRelations.forEach((r) => {
        if (r.patternTech.trim()) set.add(r.patternTech.trim());
      });
    }
    if (cat === 'customerLadies') {
      techRelations.forEach((r) => {
        if (r.customerLadies.trim()) set.add(r.customerLadies.trim());
      });
    }
    if (cat === 'customerMens') {
      techRelations.forEach((r) => {
        if (r.customerMens.trim()) set.add(r.customerMens.trim());
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [orgNodes, techMembers, techRelations, category]);

  const filteredNodes = useMemo(() => {
    const q = normalizeText(searchQuery);
    const sel = normalizeText(selectedValue);
    const cat = category;

    // Precompute matching relations when filtering by Tech or Ladies/Mens
    const matchingRelsForSelected =
      cat !== 'all' && sel
        ? techRelations.filter((r) => {
            if (cat === 'garmentTech') return normalizeText(r.garmentTech) === sel;
            if (cat === 'patternTech') return normalizeText(r.patternTech) === sel;
            if (cat === 'customerLadies') return normalizeText(r.customerLadies) === sel;
            if (cat === 'customerMens') return normalizeText(r.customerMens) === sel;
            if (cat === 'customer') return doesTechRelationMatchCustomer(r, selectedValue);
            return false;
          })
        : [];

    return orgNodes.filter((node) => {
      const linkedRels = techRelations.filter((r) =>
        doesTechRelationMatchCustomer(r, node.customer)
      );

      if (cat !== 'all' && sel) {
        const directMatch = normalizeText(getNodeFieldValue(node, cat)) === sel;
        let relMatch = false;
        if (cat === 'garmentTech') {
          relMatch =
            linkedRels.some((r) => normalizeText(r.garmentTech) === sel) ||
            normalizeText(node.garmentTech || '').includes(sel);
        } else if (cat === 'patternTech') {
          relMatch =
            linkedRels.some((r) => normalizeText(r.patternTech) === sel) ||
            normalizeText(node.patternTech || '').includes(sel);
        } else if (cat === 'customerLadies') {
          relMatch = matchingRelsForSelected.some((r) =>
            doesTextMatchCustomerAlias(r.customerLadies, node.customer)
          );
        } else if (cat === 'customerMens') {
          relMatch = matchingRelsForSelected.some((r) =>
            doesTextMatchCustomerAlias(r.customerMens, node.customer)
          );
        } else if (cat === 'customer') {
          relMatch = doesTextMatchCustomerAlias(node.customer, selectedValue);
        }
        if (!directMatch && !relMatch) {
          return false;
        }
      }
      if (!q) return true;

      if (cat === 'all') {
        const nodeTextMatch =
          normalizeText(node.salesManager).includes(q) ||
          normalizeText(node.salesExecutive).includes(q) ||
          normalizeText(node.merchandisingManager).includes(q) ||
          normalizeText(node.factory).includes(q) ||
          normalizeText(node.merchandiser).includes(q) ||
          normalizeText(node.customer).includes(q) ||
          normalizeText(node.customerMens || '').includes(q) ||
          normalizeText(node.customerLadies || '').includes(q) ||
          normalizeText(node.garmentTech || '').includes(q) ||
          normalizeText(node.patternTech || '').includes(q);
        const relTextMatch = linkedRels.some(
          (r) =>
            normalizeText(r.patternTech).includes(q) ||
            normalizeText(r.garmentTech).includes(q) ||
            normalizeText(r.customerLadies).includes(q) ||
            normalizeText(r.customerMens).includes(q)
        );
        return nodeTextMatch || relTextMatch;
      }

      const fieldMatch = normalizeText(getNodeFieldValue(node, cat)).includes(q);
      if (fieldMatch) return true;
      if (cat === 'garmentTech') {
        return linkedRels.some((r) => normalizeText(r.garmentTech).includes(q));
      }
      if (cat === 'patternTech') {
        return linkedRels.some((r) => normalizeText(r.patternTech).includes(q));
      }
      if (cat === 'customerLadies') {
        return linkedRels.some((r) => normalizeText(r.customerLadies).includes(q));
      }
      if (cat === 'customerMens') {
        return linkedRels.some((r) => normalizeText(r.customerMens).includes(q));
      }
      return false;
    });
  }, [orgNodes, techRelations, category, selectedValue, searchQuery]);

  const filteredTechRelations = useMemo(() => {
    const q = normalizeText(searchQuery);
    const sel = normalizeText(selectedValue);
    const cat = category;

    return techRelations.filter((rel) => {
      if (cat !== 'all' && sel) {
        if (cat === 'patternTech' && normalizeText(rel.patternTech) !== sel) return false;
        if (cat === 'garmentTech' && normalizeText(rel.garmentTech) !== sel) return false;
        if (cat === 'customerLadies' && normalizeText(rel.customerLadies) !== sel) return false;
        if (cat === 'customerMens' && normalizeText(rel.customerMens) !== sel) return false;
        if (cat === 'customer' && !doesTechRelationMatchCustomer(rel, selectedValue)) {
          return false;
        }
        if (
          cat === 'merchandiser' ||
          cat === 'factory' ||
          cat === 'merchandisingManager' ||
          cat === 'salesExecutive' ||
          cat === 'salesManager'
        ) {
          const matchesFilteredCustomer = filteredNodes.some((n) =>
            doesTechRelationMatchCustomer(rel, n.customer)
          );
          if (!matchesFilteredCustomer) return false;
        }
      }

      if (!q) return true;

      const directTextMatch =
        normalizeText(rel.patternTech).includes(q) ||
        normalizeText(rel.garmentTech).includes(q) ||
        normalizeText(rel.customerLadies).includes(q) ||
        normalizeText(rel.customerMens).includes(q);
      const nodeCustomerMatch = filteredNodes.some((n) =>
        doesTechRelationMatchCustomer(rel, n.customer)
      );
      return directTextMatch || nodeCustomerMatch;
    });
  }, [techRelations, filteredNodes, category, selectedValue, searchQuery]);

  const customerRelationSummary = useMemo(() => {
    const uniq = (arr: (string | undefined)[]) =>
      Array.from(new Set(arr.map((v) => (v || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'fr')
      );

    const ladiesTechPairs: string[] = [];
    const mensTechPairs: string[] = [];
    filteredTechRelations.forEach((rel) => {
      if (rel.customerLadies) {
        ladiesTechPairs.push(
          `${rel.garmentTech || '—'} (PT: ${rel.patternTech || '—'})`
        );
      }
      if (rel.customerMens) {
        mensTechPairs.push(
          `${rel.garmentTech || '—'} (PT: ${rel.patternTech || '—'})`
        );
      }
    });

    const garmentTechList = uniq([
      ...filteredTechRelations.map((r) => {
        if (!r.garmentTech) return '';
        if (r.customerLadies && r.customerMens) return `${r.garmentTech} (L & M)`;
        if (r.customerLadies) return `${r.garmentTech} (Ladies)`;
        if (r.customerMens) return `${r.garmentTech} (Mens)`;
        return r.garmentTech;
      }),
      ...(filteredTechRelations.length === 0 ? filteredNodes.map((n) => n.garmentTech) : []),
    ]);

    const patternTechList = uniq([
      ...filteredTechRelations.map((r) => {
        if (!r.patternTech) return '';
        if (r.customerLadies && r.customerMens) return `${r.patternTech} (L & M)`;
        if (r.customerLadies) return `${r.patternTech} (Ladies)`;
        if (r.customerMens) return `${r.patternTech} (Mens)`;
        return r.patternTech;
      }),
      ...(filteredTechRelations.length === 0 ? filteredNodes.map((n) => n.patternTech) : []),
    ]);

    return {
      customers: uniq([
        ...filteredNodes.map((n) => n.customer),
        ...filteredTechRelations.map((r) => r.customerLadies),
        ...filteredTechRelations.map((r) => r.customerMens),
      ]),
      customerMens: uniq([
        ...filteredNodes.map((n) => n.customerMens),
        ...filteredTechRelations.map((r) => r.customerMens),
      ]),
      customerLadies: uniq([
        ...filteredNodes.map((n) => n.customerLadies),
        ...filteredTechRelations.map((r) => r.customerLadies),
      ]),
      merchandisers: uniq(filteredNodes.map((n) => n.merchandiser)),
      garmentTechs: garmentTechList,
      patternTechs: patternTechList,
      factories: uniq(filteredNodes.map((n) => n.factory)),
      salesExecutives: uniq(filteredNodes.map((n) => n.salesExecutive)),
      merchManagers: uniq(filteredNodes.map((n) => n.merchandisingManager)),
    };
  }, [filteredNodes, filteredTechRelations]);

  const treeData = useMemo<ExecGroup[]>(() => {
    const execMap = new Map<string, OrgNode[]>();
    filteredNodes.forEach((n) => {
      const key = n.salesExecutive || 'Non assigné';
      const arr = execMap.get(key) || [];
      arr.push(n);
      execMap.set(key, arr);
    });

    return Array.from(execMap.entries()).map(([salesExecutive, execNodes]) => {
      const salesManagers = Array.from(
        new Set(execNodes.map((n) => n.salesManager).filter(Boolean))
      );

      const mgrMap = new Map<string, OrgNode[]>();
      execNodes.forEach((n) => {
        const mKey = n.merchandisingManager || 'Non assigné';
        const arr = mgrMap.get(mKey) || [];
        arr.push(n);
        mgrMap.set(mKey, arr);
      });

      const managers = Array.from(mgrMap.entries()).map(
        ([merchandisingManager, mgrNodes]) => {
          const facMap = new Map<string, OrgNode[]>();
          mgrNodes.forEach((n) => {
            const fKey = n.factory || 'Autre';
            const arr = facMap.get(fKey) || [];
            arr.push(n);
            facMap.set(fKey, arr);
          });

          const factories = Array.from(facMap.entries()).map(([factory, facNodes]) => {
            const merchMap = new Map<string, OrgNode[]>();
            facNodes.forEach((n) => {
              const mrKey = n.merchandiser || 'Non assigné';
              const arr = merchMap.get(mrKey) || [];
              arr.push(n);
              merchMap.set(mrKey, arr);
            });

            const merchandisers = Array.from(merchMap.entries()).map(
              ([merchandiser, nodes]) => ({
                merchandiser,
                nodes: [...nodes].sort((a, b) => a.customer.localeCompare(b.customer, 'fr')),
              })
            );

            return { factory, merchandisers };
          });

          return { merchandisingManager, factories };
        }
      );

      return { salesExecutive, salesManagers, managers };
    });
  }, [filteredNodes]);

  const relatedEntries = useMemo(() => {
    const sorted = [...entries].sort((a, b) => {
      const d = b.date.localeCompare(a.date);
      if (d !== 0) return d;
      return getCreatedMillis(b) - getCreatedMillis(a);
    });
    const q = normalizeText(searchQuery);
    const sel = normalizeText(selectedValue);
    if (!q && !sel) {
      return sorted.slice(0, 8);
    }

    const matchingCustomers = new Set(filteredNodes.map((n) => normalizeText(n.customer)));

    return sorted.filter((e) => {
      if (category !== 'all' && sel) {
        if (category === 'customer') return normalizeText(e.customer) === sel;
        if (category === 'merchandiser') return normalizeText(e.merchandiser) === sel;
        if (category === 'factory') return normalizeText(e.factory) === sel;
        if (category === 'merchandisingManager') return normalizeText(e.merchandisingManager) === sel;
        if (category === 'salesExecutive') return normalizeText(e.salesExecutive) === sel;
        if (category === 'salesManager') return normalizeText(e.salesManager) === sel;
        return matchingCustomers.has(normalizeText(e.customer));
      }
      return (
        matchingCustomers.has(normalizeText(e.customer)) ||
        (q &&
          (normalizeText(e.customer).includes(q) ||
            normalizeText(e.merchandiser).includes(q) ||
            normalizeText(e.salesExecutive).includes(q) ||
            normalizeText(e.factory).includes(q)))
      );
    });
  }, [entries, filteredNodes, category, selectedValue, searchQuery]);

  const handleCategoryChange = (nextCategory: SearchCategory) => {
    setCategory(nextCategory);
    setSelectedValue('');
  };

  const handlePivotSelect = (cat: SearchCategory, val: string) => {
    setCategory(cat);
    setSelectedValue(val);
    setSearchQuery('');
  };

  const handleReset = () => {
    setCategory('all');
    setSelectedValue('');
    setSearchQuery('');
  };

  const hasActiveFilter = category !== 'all' || Boolean(selectedValue) || Boolean(searchQuery);
  const showRelationCard =
    (filteredNodes.length > 0 || filteredTechRelations.length > 0) &&
    (Boolean(selectedValue) ||
      Boolean(searchQuery.trim()) ||
      category === 'customer' ||
      category === 'customerMens' ||
      category === 'customerLadies' ||
      category === 'patternTech' ||
      category === 'garmentTech');

  return (
    <div className="space-y-5">
      {/* Unified Search & Category 3D Panel */}
      <section className="bg-white/95 border border-slate-200/90 rounded-2xl p-4 space-y-3.5 surface-3d">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#0d2149]">
              Recherche Généalogique Unifiée
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Sélectionnez un Customer (Mens / Ladies), Merchandiser, Garment Tech ou Pattern Tech pour afficher toutes ses relations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl btn-3d-danger cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser
              </button>
            )}
            <button
              type="button"
              onClick={onOpenTechListsModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl btn-3d-violet cursor-pointer whitespace-nowrap"
            >
              <Scissors className="w-3.5 h-3.5" />
              Mettre à jour Garment & Pattern Tech
            </button>
            <button
              type="button"
              onClick={onAddOrgNode}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl btn-3d-electric cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter un rattachement
            </button>
          </div>
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-blue-50/85 border border-blue-200/80 rounded-xl w-full">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleCategoryChange(opt.id)}
              className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                category === opt.id
                  ? 'bg-[#0d2149] text-white shadow-xs'
                  : 'text-slate-700 hover:text-[#0d2149] hover:bg-white/70'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Dual Search Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {category !== 'all' ? (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Choisir dans {CATEGORY_OPTIONS.find((c) => c.id === category)?.label}
              </label>
              <select
                value={selectedValue}
                onChange={(e) => setSelectedValue(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-sky-50/40 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
              >
                <option value="">
                  — Tous ({categoryValues.length}) —
                </option>
                {categoryValues.map((val) => (
                  <option key={val} value={val}>
                    {val}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-end">
              <div className="w-full px-3 py-2 text-xs text-slate-700 bg-indigo-50/70 border border-indigo-200 rounded-lg">
                Astuce : choisissez Customer, Customer Mens/Ladies, Garment Tech ou Pattern Tech pour afficher les relations associées.
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Recherche texte instantanée
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Taper Pringles, Woolworths, Williamn, Sandra R, Kway..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50/60 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Summary line */}
        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-700">
          <span className="font-semibold text-slate-900 tabular-nums">
            {filteredNodes.length} {filteredNodes.length > 1 ? 'lignées trouvées' : 'lignée trouvée'}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {filteredTechRelations.length} relation(s) Pattern / Garment Tech
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {customerRelationSummary.merchandisers.length} Merchandiser(s)
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {customerRelationSummary.factories.length} Usine(s)
          </span>
        </div>
      </section>

      {/* Customer Relationship Summary Card (Merch, Garment Tech, Pattern Tech, Mens/Ladies) */}
      {showRelationCard && (
        <section className="bg-gradient-to-r from-sky-50/95 via-blue-50/90 to-violet-50/90 border border-blue-200/80 rounded-2xl p-4 space-y-3 surface-3d-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0d2149]">
                Relations directes : {customerRelationSummary.customers.slice(0, 6).join(', ')}
                {customerRelationSummary.customers.length > 6 ? '…' : ''}
              </h3>
              <p className="text-xs text-slate-600">
                Tous les Merchandisers, Garment Tech, Pattern Tech et segments Ladies / Mens en relation.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenTechListsModal}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl btn-3d-violet cursor-pointer whitespace-nowrap"
            >
              Modifier Techs / Mens & Ladies
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="bg-white/95 border border-slate-200/90 rounded-xl p-2.5 shadow-[0_4px_12px_-6px_rgba(15,23,42,0.12)]">
              <div className="text-[11px] font-semibold text-slate-500">Customer Ladies / Mens</div>
              <div className="mt-1 text-xs font-medium text-slate-900 space-y-0.5">
                <div>
                  <span className="text-slate-500">Ladies :</span>{' '}
                  {customerRelationSummary.customerLadies.join(', ') || '—'}
                </div>
                <div>
                  <span className="text-slate-500">Mens :</span>{' '}
                  {customerRelationSummary.customerMens.join(', ') || '—'}
                </div>
              </div>
            </div>

            <div className="bg-sky-50/75 border border-sky-200/80 rounded-xl p-2.5 shadow-[0_4px_12px_-6px_rgba(14,116,144,0.12)]">
              <div className="text-[11px] font-semibold text-slate-500">Merchandiser(s)</div>
              <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
                {customerRelationSummary.merchandisers.length > 0 ? (
                  customerRelationSummary.merchandisers.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handlePivotSelect('merchandiser', m)}
                      className="text-xs font-bold text-blue-800 hover:underline text-left cursor-pointer"
                    >
                      {m}
                    </button>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">—</span>
                )}
              </div>
            </div>

            <div className="bg-emerald-50/75 border border-emerald-200/80 rounded-xl p-2.5 shadow-[0_4px_12px_-6px_rgba(4,120,87,0.12)]">
              <div className="text-[11px] font-semibold text-slate-500">Pattern Tech(s)</div>
              <div className="mt-1 space-y-0.5">
                {customerRelationSummary.patternTechs.length > 0 ? (
                  customerRelationSummary.patternTechs.map((pt) => (
                    <div key={pt} className="text-xs font-bold text-emerald-900">
                      {pt}
                    </div>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">Non assigné</span>
                )}
              </div>
            </div>

            <div className="bg-violet-50/75 border border-violet-200/80 rounded-xl p-2.5 shadow-[0_4px_12px_-6px_rgba(109,40,217,0.12)]">
              <div className="text-[11px] font-semibold text-slate-500">Garment Tech(s)</div>
              <div className="mt-1 space-y-0.5">
                {customerRelationSummary.garmentTechs.length > 0 ? (
                  customerRelationSummary.garmentTechs.map((gt) => (
                    <div key={gt} className="text-xs font-bold text-violet-900">
                      {gt}
                    </div>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">Non assigné</span>
                )}
              </div>
            </div>

            <div className="bg-pink-50/70 border border-pink-200/80 rounded-xl p-2.5 shadow-[0_4px_12px_-6px_rgba(190,24,93,0.1)]">
              <div className="text-[11px] font-semibold text-slate-500">Équipe & Factorie</div>
              <div className="mt-1 text-xs text-slate-800 space-y-0.5">
                <div>
                  <span className="text-slate-500">Sales :</span>{' '}
                  <span className="font-semibold">
                    {customerRelationSummary.salesExecutives.join(', ') || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Mgr :</span>{' '}
                  <span className="font-semibold">
                    {customerRelationSummary.merchManagers.join(', ') || '—'}
                  </span>
                  {customerRelationSummary.factories.length > 0 && (
                    <>
                      {' · '}
                      <span className="font-mono-tabular font-bold text-blue-900">
                        {customerRelationSummary.factories.join(', ')}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Pattern Tech & Garment Tech ↔ Customer Ladies / Mens Table */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden surface-3d">
        <div className="px-4 py-3 border-b border-slate-200 bg-gradient-to-r from-sky-50 via-blue-50/85 to-violet-50/80 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0d2149]">
              Matrice Pattern Tech & Garment Tech ↔ Customer Ladies / Mens ({filteredTechRelations.length})
            </h3>
            <p className="text-xs text-slate-600">
              Cliquez sur un nom pour filtrer les lignées associées dans l’arbre.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTechListsModal}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl btn-3d-violet cursor-pointer whitespace-nowrap"
          >
            <Edit2 className="w-3 h-3" />
            Mettre à jour la matrice
          </button>
        </div>

        {filteredTechRelations.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-600">
            Aucune relation Pattern / Garment Tech ne correspond à ce filtre.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="table-head-3d border-b border-blue-900 font-bold text-xs">
                  <th className="py-2 px-2.5 border-r border-blue-800/70 whitespace-nowrap">Pattern tech</th>
                  <th className="py-2 px-2.5 border-r border-blue-800/70 whitespace-nowrap">Garment tech</th>
                  <th className="py-2 px-2.5 border-r border-blue-800/70 whitespace-nowrap">Customer ladies</th>
                  <th className="py-2 px-2.5 whitespace-nowrap">Customer Mens</th>
                </tr>
              </thead>
              <tbody>
                {filteredTechRelations.map((rel, idx) => (
                  <tr
                    key={rel.id}
                    className={`border-b border-slate-200/90 transition-colors hover:bg-blue-100/70 leading-tight ${
                      PASTEL_ROW_CLASSES[idx % PASTEL_ROW_CLASSES.length]
                    }`}
                  >
                    <td className="py-1 px-2.5 border-r border-slate-200/75 whitespace-nowrap">
                      {rel.patternTech ? (
                        <button
                          type="button"
                          onClick={() => handlePivotSelect('patternTech', rel.patternTech)}
                          className="font-semibold text-emerald-800 hover:underline cursor-pointer"
                        >
                          {rel.patternTech}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-1 px-2.5 border-r border-slate-200/75 whitespace-nowrap">
                      {rel.garmentTech ? (
                        <button
                          type="button"
                          onClick={() => handlePivotSelect('garmentTech', rel.garmentTech)}
                          className="font-semibold text-blue-800 hover:underline cursor-pointer"
                        >
                          {rel.garmentTech}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className={`py-1 px-2.5 border-r border-slate-200/75 whitespace-nowrap ${
                        rel.customerLadies ? 'text-slate-900 font-medium' : 'text-slate-400'
                      }`}
                    >
                      {rel.customerLadies ? (
                        <button
                          type="button"
                          onClick={() => handlePivotSelect('customerLadies', rel.customerLadies)}
                          className="hover:text-blue-700 hover:underline cursor-pointer"
                        >
                          {rel.customerLadies}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className={`py-1 px-2.5 whitespace-nowrap ${
                        rel.customerMens ? 'text-slate-900 font-medium' : 'text-slate-400'
                      }`}
                    >
                      {rel.customerMens ? (
                        <button
                          type="button"
                          onClick={() => handlePivotSelect('customerMens', rel.customerMens)}
                          className="hover:text-blue-700 hover:underline cursor-pointer"
                        >
                          {rel.customerMens}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 3D Pastel Genealogy Cards */}
      {filteredNodes.length === 0 ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center space-y-3 surface-3d">
          <GitBranch className="w-8 h-8 text-blue-400 mx-auto" />
          <p className="text-sm font-medium text-slate-900">
            Aucun rattachement dans l’arbre principal pour ce filtre
          </p>
          <p className="text-xs text-slate-600">
            Modifiez votre critère ou consultez la matrice Pattern / Garment Tech ci-dessus.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2 text-xs font-semibold rounded-xl btn-3d-electric cursor-pointer"
          >
            Afficher tout l’arbre
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {treeData.map((exec, execIdx) => {
            const palette = EXEC_CARD_PALETTES[execIdx % EXEC_CARD_PALETTES.length];
            return (
              <div
                key={exec.salesExecutive}
                className={`bg-white border rounded-2xl overflow-hidden flex flex-col ${palette.bevel}`}
              >
                {/* Sales Executive Dark Blue / Jewel 3D Header */}
                <div className={`px-5 py-3 flex items-center justify-between gap-4 ${palette.header}`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                      <UserCheck className="w-4 h-4 text-white" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-blue-100/90">Sales Executive</div>
                      <button
                        type="button"
                        onClick={() => handlePivotSelect('salesExecutive', exec.salesExecutive)}
                        className="text-base font-bold text-white hover:underline text-left truncate cursor-pointer"
                      >
                        {exec.salesExecutive}
                      </button>
                    </div>
                  </div>
                  {exec.salesManagers.length > 0 && (
                    <div className="text-right text-xs text-blue-100/90 shrink-0">
                      <div>Sales Manager</div>
                      <div className="font-semibold text-white">
                        {exec.salesManagers.join(', ')}
                      </div>
                    </div>
                  )}
                </div>

                {/* Managers -> Factories -> Merchandisers -> Customers */}
                <div className="divide-y divide-slate-200">
                  {exec.managers.map((mgr) => (
                    <div key={mgr.merchandisingManager} className="p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs text-slate-700 pb-1.5 border-b border-slate-200">
                        <span className="text-slate-500">Merchandising Manager :</span>
                        <button
                          type="button"
                          onClick={() =>
                            handlePivotSelect('merchandisingManager', mgr.merchandisingManager)
                          }
                          className="font-bold text-[#0d2149] hover:text-blue-700 hover:underline cursor-pointer"
                        >
                          {mgr.merchandisingManager}
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {mgr.factories.map((fac) => (
                          <div
                            key={fac.factory}
                            className={`rounded-2xl border p-3 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] ${getFactorySurfaceClass(fac.factory)}`}
                          >
                            <div className="flex items-center gap-2">
                              <Building2 className="w-3.5 h-3.5 text-[#0d2149]" />
                              <span className="text-xs text-slate-600">Factorie :</span>
                              <button
                                type="button"
                                onClick={() => handlePivotSelect('factory', fac.factory)}
                                className="text-xs font-bold text-[#0d2149] hover:underline cursor-pointer"
                              >
                                {fac.factory}
                              </button>
                            </div>

                            <div className="space-y-2">
                              {fac.merchandisers.map((merch) => (
                                <div
                                  key={merch.merchandiser}
                                  className="bg-white border border-slate-200/90 rounded-xl overflow-hidden shadow-[0_6px_14px_-8px_rgba(15,23,42,0.18)]"
                                >
                                  <div className="px-3 py-1.5 bg-gradient-to-r from-sky-50 via-blue-50/85 to-violet-50/75 border-b border-slate-200 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Users className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                                      <span className="text-xs text-slate-500">Merchandiser :</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handlePivotSelect('merchandiser', merch.merchandiser)
                                        }
                                        className="text-xs font-bold text-[#0d2149] hover:text-blue-700 hover:underline truncate cursor-pointer"
                                      >
                                        {merch.merchandiser}
                                      </button>
                                    </div>
                                    <span className="text-[11px] font-semibold text-blue-900/80 tabular-nums shrink-0">
                                      {merch.nodes.length} client{merch.nodes.length > 1 ? 's' : ''}
                                    </span>
                                  </div>

                                  <div className="divide-y divide-slate-200/80">
                                    {merch.nodes.map((node, nodeIdx) => (
                                      <div
                                        key={node.id}
                                        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs transition-colors ${
                                          PASTEL_ROW_CLASSES[nodeIdx % PASTEL_ROW_CLASSES.length]
                                        } hover:bg-blue-100/70`}
                                      >
                                        <div className="min-w-0 flex-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handlePivotSelect('customer', node.customer)
                                            }
                                            className="font-semibold text-slate-900 hover:text-blue-700 text-left flex items-center gap-1 min-w-0 cursor-pointer"
                                          >
                                            <ChevronRight className="w-3 h-3 text-blue-500 shrink-0" />
                                            <span className="truncate">{node.customer}</span>
                                          </button>
                                          {(node.customerMens ||
                                            node.customerLadies ||
                                            node.garmentTech ||
                                            node.patternTech) && (
                                            <div className="pl-4 text-[11px] text-slate-600 flex flex-wrap items-center gap-x-1.5 leading-tight mt-0.5">
                                              {node.customerLadies && (
                                                <span>Ladies: {node.customerLadies}</span>
                                              )}
                                              {node.customerLadies && node.customerMens && (
                                                <span aria-hidden="true">·</span>
                                              )}
                                              {node.customerMens && (
                                                <span>Mens: {node.customerMens}</span>
                                              )}
                                              {(node.customerMens || node.customerLadies) &&
                                                (node.garmentTech || node.patternTech) && (
                                                  <span aria-hidden="true">·</span>
                                                )}
                                              {node.patternTech && (
                                                <span className="text-emerald-800 font-medium">
                                                  PT: {node.patternTech}
                                                </span>
                                              )}
                                              {node.patternTech && node.garmentTech && (
                                                <span aria-hidden="true">·</span>
                                              )}
                                              {node.garmentTech && (
                                                <span className="text-blue-800 font-medium">
                                                  GT: {node.garmentTech}
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => onCreateEntryForLineage(node)}
                                            className="px-2 py-0.5 text-[11px] font-semibold rounded-lg btn-3d-electric cursor-pointer whitespace-nowrap"
                                          >
                                            + Cost/Ord
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onEditOrgNode(node)}
                                            aria-label={`Modifier ${node.customer}`}
                                            className="p-1 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                                          >
                                            <Edit2 className="w-3.5 h-3.5" />
                                          </button>
                                          {confirmDeleteId === node.id ? (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                onDeleteOrgNode(node);
                                                setConfirmDeleteId(null);
                                              }}
                                              className="px-2 py-0.5 text-[11px] font-semibold rounded-lg btn-3d-danger cursor-pointer"
                                            >
                                              Confirmer
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteId(node.id)}
                                              aria-label={`Supprimer ${node.customer}`}
                                              className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Flat Lineage Recap Table with Garment Tech, Pattern Tech, Customer Mens, Customer Ladies */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden surface-3d">
        <div className="px-4 py-3 border-b border-slate-200 bg-gradient-to-r from-sky-50 via-blue-50/85 to-violet-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0d2149]">
              Tableau Récapitulatif de la Sélection
            </h3>
            <p className="text-xs text-slate-600">
              Correspondance directe : Sales, Merch. Manager, Factorie, Merchandiser, Customer Mens / Ladies, Garment Tech et Pattern Tech.
            </p>
          </div>
          <span className="text-xs font-mono-tabular font-semibold text-[#0d2149]">
            {filteredNodes.length} ligne{filteredNodes.length > 1 ? 's' : ''}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="table-head-3d border-b border-blue-900 font-bold text-xs">
                <th className="py-2 px-2 whitespace-nowrap border-r border-blue-800/70">Sales Exec</th>
                <th className="py-2 px-2 whitespace-nowrap border-r border-blue-800/70">Merch. Mgr</th>
                <th className="py-2 px-2 whitespace-nowrap border-r border-blue-800/70">Fac.</th>
                <th className="py-2 px-2 whitespace-nowrap border-r border-blue-800/70">Merchandiser</th>
                <th className="py-2 px-2 whitespace-nowrap border-r border-blue-800/70">Customer</th>
                <th className="py-2 px-2 whitespace-nowrap border-r border-blue-800/70">Cust. Ladies</th>
                <th className="py-2 px-2 whitespace-nowrap border-r border-blue-800/70">Cust. Mens</th>
                <th className="py-2 px-2 whitespace-nowrap border-r border-blue-800/70">Pattern Tech</th>
                <th className="py-2 px-2 whitespace-nowrap border-r border-blue-800/70">Garment Tech</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredNodes.map((node, idx) => (
                <tr
                  key={node.id}
                  className={`border-b border-slate-200/90 transition-colors hover:bg-blue-100/70 leading-tight ${
                    PASTEL_ROW_CLASSES[idx % PASTEL_ROW_CLASSES.length]
                  }`}
                >
                  <td className="py-1 px-2 font-semibold text-slate-900 border-r border-slate-200/75 whitespace-nowrap">
                    {node.salesExecutive}
                  </td>
                  <td className="py-1 px-2 text-slate-800 border-r border-slate-200/75 whitespace-nowrap">
                    {node.merchandisingManager}
                  </td>
                  <td className="py-1 px-2 font-mono-tabular font-semibold text-blue-900 border-r border-slate-200/75 whitespace-nowrap">
                    {node.factory}
                  </td>
                  <td className="py-1 px-2 text-slate-900 border-r border-slate-200/75 whitespace-nowrap">
                    {node.merchandiser}
                  </td>
                  <td className="py-1 px-2 font-semibold text-slate-900 border-r border-slate-200/75 whitespace-nowrap">
                    {node.customer}
                  </td>
                  <td className="py-1 px-2 text-slate-700 border-r border-slate-200/75 whitespace-nowrap">
                    {node.customerLadies || '—'}
                  </td>
                  <td className="py-1 px-2 text-slate-700 border-r border-slate-200/75 whitespace-nowrap">
                    {node.customerMens || '—'}
                  </td>
                  <td className="py-1 px-2 text-emerald-800 font-medium border-r border-slate-200/75 whitespace-nowrap">
                    {node.patternTech || '—'}
                  </td>
                  <td className="py-1 px-2 text-blue-800 font-medium border-r border-slate-200/75 whitespace-nowrap">
                    {node.garmentTech || '—'}
                  </td>
                  <td className="py-1 px-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onCreateEntryForLineage(node)}
                      className="text-blue-700 hover:text-blue-900 hover:underline font-semibold cursor-pointer whitespace-nowrap text-xs"
                    >
                      + Saisir Cost/Ord
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Related Costing & Ordering Entries */}
      <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden surface-3d">
        <div className="px-4 py-3 border-b border-slate-200 bg-gradient-to-r from-violet-50 via-sky-50/80 to-blue-50/85 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0d2149]">
              Costings & Orderings associés ({relatedEntries.length})
            </h3>
            <p className="text-xs text-slate-600">
              Fiches quotidiennes reliées aux clients ou équipes affichés ci-dessus.
            </p>
          </div>
        </div>
        {relatedEntries.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-600">
            Aucune fiche Costing ou Ordering enregistrée pour cette sélection pour le moment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="table-head-3d border-b border-blue-900 font-bold text-xs">
                  <th className="py-2 px-2.5 border-r border-blue-800/70">Date</th>
                  <th className="py-2 px-2.5 border-r border-blue-800/70">Saison</th>
                  <th className="py-2 px-2.5 border-r border-blue-800/70">Customer</th>
                  <th className="py-2 px-2.5 border-r border-blue-800/70">Style</th>
                  <th className="py-2 px-2.5 border-r border-blue-800/70">Type</th>
                  <th className="py-2 px-2.5 text-right border-r border-blue-800/70">CU</th>
                  <th className="py-2 px-2.5 border-r border-blue-800/70">Type Fabric</th>
                  <th className="py-2 px-2.5 text-right">Ouvrir</th>
                </tr>
              </thead>
              <tbody>
                {relatedEntries.map((entry, idx) => (
                  <tr
                    key={entry.id}
                    className={`border-b border-slate-200/90 transition-colors hover:bg-blue-100/70 leading-tight ${
                      PASTEL_ROW_CLASSES[idx % PASTEL_ROW_CLASSES.length]
                    }`}
                  >
                    <td className="py-1 px-2.5 font-mono-tabular text-slate-800 whitespace-nowrap border-r border-slate-200/75">
                      {formatShortDate(entry.date)}
                    </td>
                    <td className="py-1 px-2.5 text-slate-800 border-r border-slate-200/75">{entry.season}</td>
                    <td className="py-1 px-2.5 font-semibold text-slate-900 border-r border-slate-200/75">
                      {entry.customer}
                    </td>
                    <td className="py-1 px-2.5 text-slate-900 border-r border-slate-200/75">{entry.style}</td>
                    <td
                      className={`py-1 px-2.5 font-bold border-r border-slate-200/75 ${
                        entry.entryType === 'Costing'
                          ? 'bg-yellow-200/90 text-yellow-950'
                          : entry.entryType === 'Ordering'
                          ? 'bg-green-200/85 text-green-950'
                          : entry.entryType === 'Lining'
                          ? 'bg-cyan-300/85 text-cyan-950'
                          : 'bg-fuchsia-300/80 text-fuchsia-950'
                      }`}
                    >
                      {entry.entryType} · {entry.status}
                    </td>
                    <td className="py-0.5 px-2 text-right font-mono-tabular font-semibold text-slate-900 border-r border-slate-200">
                      {entry.cu.toFixed(2)}
                    </td>
                    <td className="py-0.5 px-2 text-slate-700 border-r border-slate-200">
                      {entry.fabricType || '—'}
                    </td>
                    <td className="py-0.5 px-2 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry)}
                        className="text-indigo-700 hover:underline font-semibold cursor-pointer text-xs"
                      >
                        Modifier
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

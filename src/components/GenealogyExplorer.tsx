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
    header: 'bg-gradient-to-r from-sky-100 via-blue-50 to-indigo-100 border-b border-sky-200 text-slate-900',
    bevel: 'shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_0_0_#bae6fd,0_10px_20px_-8px_rgba(14,116,144,0.14)] border-sky-300',
  },
  {
    header: 'bg-gradient-to-r from-emerald-100 via-teal-50 to-cyan-100 border-b border-emerald-200 text-slate-900',
    bevel: 'shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_0_0_#a7f3d0,0_10px_20px_-8px_rgba(4,120,87,0.14)] border-emerald-300',
  },
  {
    header: 'bg-gradient-to-r from-violet-100 via-purple-50 to-fuchsia-100 border-b border-violet-200 text-slate-900',
    bevel: 'shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_0_0_#ddd6fe,0_10px_20px_-8px_rgba(109,40,217,0.14)] border-violet-300',
  },
  {
    header: 'bg-gradient-to-r from-amber-100 via-orange-50 to-yellow-100 border-b border-amber-200 text-slate-900',
    bevel: 'shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_0_0_#fde68a,0_10px_20px_-8px_rgba(180,83,9,0.14)] border-amber-300',
  },
  {
    header: 'bg-gradient-to-r from-rose-100 via-pink-50 to-orange-100 border-b border-rose-200 text-slate-900',
    bevel: 'shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_0_0_#fecdd3,0_10px_20px_-8px_rgba(190,18,60,0.12)] border-rose-300',
  },
];

function getFactorySurfaceClass(factory: string): string {
  const f = factory.toUpperCase();
  if (f.includes('TANA')) return 'bg-sky-50/70 border-sky-200';
  if (f.includes('ABE')) return 'bg-emerald-50/70 border-emerald-200';
  if (f.includes('MRU')) return 'bg-amber-50/70 border-amber-200';
  return 'bg-violet-50/70 border-violet-200';
}

function getNodeFieldValue(node: OrgNode, cat: Exclude<SearchCategory, 'all'>): string {
  return (node[cat] || '').trim();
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
    const q = normalizeText(searchQuery);
    const sel = normalizeText(selectedValue);
    if (!q && !sel) {
      return entries.slice(0, 8);
    }

    const matchingCustomers = new Set(filteredNodes.map((n) => normalizeText(n.customer)));

    return entries.filter((e) => {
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
      <section className="bg-white/95 border border-slate-300 rounded-xl p-4 space-y-3.5 surface-3d">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 btn-3d-light cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser
              </button>
            )}
            <button
              type="button"
              onClick={onOpenTechListsModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 btn-3d-light cursor-pointer whitespace-nowrap"
            >
              <Scissors className="w-3.5 h-3.5 text-emerald-700" />
              Mettre à jour Garment & Pattern Tech
            </button>
            <button
              type="button"
              onClick={onAddOrgNode}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 btn-3d cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter un rattachement
            </button>
          </div>
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-sky-100/70 border border-sky-200 rounded-lg w-full">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleCategoryChange(opt.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                category === opt.id
                  ? 'bg-white text-slate-900 shadow-[0_2px_0_0_#cbd5e1]'
                  : 'text-slate-700 hover:text-slate-900'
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
        <section className="bg-gradient-to-r from-indigo-50/90 via-sky-50/85 to-emerald-50/85 border border-indigo-200 rounded-xl p-4 space-y-3 surface-3d-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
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
              className="px-2.5 py-1 text-xs font-semibold text-indigo-800 bg-white border border-indigo-200 rounded-md hover:bg-indigo-50 cursor-pointer whitespace-nowrap"
            >
              Modifier Techs / Mens & Ladies
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div className="bg-white/95 border border-slate-300 rounded-lg p-2.5">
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

            <div className="bg-white/95 border border-slate-300 rounded-lg p-2.5">
              <div className="text-[11px] font-semibold text-slate-500">Merchandiser(s)</div>
              <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
                {customerRelationSummary.merchandisers.length > 0 ? (
                  customerRelationSummary.merchandisers.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handlePivotSelect('merchandiser', m)}
                      className="text-xs font-bold text-indigo-800 hover:underline text-left cursor-pointer"
                    >
                      {m}
                    </button>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">—</span>
                )}
              </div>
            </div>

            <div className="bg-white/95 border border-slate-300 rounded-lg p-2.5">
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

            <div className="bg-white/95 border border-slate-300 rounded-lg p-2.5">
              <div className="text-[11px] font-semibold text-slate-500">Garment Tech(s)</div>
              <div className="mt-1 space-y-0.5">
                {customerRelationSummary.garmentTechs.length > 0 ? (
                  customerRelationSummary.garmentTechs.map((gt) => (
                    <div key={gt} className="text-xs font-bold text-sky-900">
                      {gt}
                    </div>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">Non assigné</span>
                )}
              </div>
            </div>

            <div className="bg-white/95 border border-slate-300 rounded-lg p-2.5">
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
                      <span className="font-mono-tabular font-bold text-sky-900">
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
      <section className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d">
        <div className="px-4 py-2.5 border-b border-slate-300 bg-gradient-to-r from-emerald-100/75 via-sky-50/75 to-indigo-100/75 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Matrice Pattern Tech & Garment Tech ↔ Customer Ladies / Mens ({filteredTechRelations.length})
            </h3>
            <p className="text-xs text-slate-600">
              Cliquez sur un nom pour filtrer les lignées associées dans l’arbre.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTechListsModal}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 rounded-md hover:bg-emerald-50 cursor-pointer whitespace-nowrap"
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
                <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700 font-bold text-xs">
                  <th className="py-1 px-2 border-r border-slate-200 whitespace-nowrap">Pattern tech</th>
                  <th className="py-1 px-2 border-r border-slate-200 whitespace-nowrap">Garment tech</th>
                  <th className="py-1 px-2 border-r border-slate-200 whitespace-nowrap">Customer ladies</th>
                  <th className="py-1 px-2 whitespace-nowrap">Customer Mens</th>
                </tr>
              </thead>
              <tbody>
                {filteredTechRelations.map((rel, idx) => (
                  <tr
                    key={rel.id}
                    className={`border-b border-slate-300 transition-colors hover:bg-indigo-50/70 leading-tight ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-emerald-50/25'
                    }`}
                  >
                    <td className="py-0.5 px-2 border-r border-slate-200 whitespace-nowrap">
                      {rel.patternTech ? (
                        <button
                          type="button"
                          onClick={() => handlePivotSelect('patternTech', rel.patternTech)}
                          className="font-semibold text-emerald-900 hover:underline cursor-pointer"
                        >
                          {rel.patternTech}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-0.5 px-2 border-r border-slate-200 whitespace-nowrap">
                      {rel.garmentTech ? (
                        <button
                          type="button"
                          onClick={() => handlePivotSelect('garmentTech', rel.garmentTech)}
                          className="font-semibold text-sky-900 hover:underline cursor-pointer"
                        >
                          {rel.garmentTech}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className={`py-0.5 px-2 border-r border-slate-200 whitespace-nowrap ${
                        rel.customerLadies ? 'text-slate-900 font-medium' : 'bg-rose-50/70 text-slate-400'
                      }`}
                    >
                      {rel.customerLadies ? (
                        <button
                          type="button"
                          onClick={() => handlePivotSelect('customerLadies', rel.customerLadies)}
                          className="hover:text-indigo-700 hover:underline cursor-pointer"
                        >
                          {rel.customerLadies}
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td
                      className={`py-0.5 px-2 whitespace-nowrap ${
                        rel.customerMens ? 'text-slate-900 font-medium' : 'bg-slate-50/60 text-slate-400'
                      }`}
                    >
                      {rel.customerMens ? (
                        <button
                          type="button"
                          onClick={() => handlePivotSelect('customerMens', rel.customerMens)}
                          className="hover:text-indigo-700 hover:underline cursor-pointer"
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
        <div className="bg-white border border-slate-300 rounded-xl p-10 text-center space-y-3 surface-3d">
          <GitBranch className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-900">
            Aucun rattachement dans l’arbre principal pour ce filtre
          </p>
          <p className="text-xs text-slate-600">
            Modifiez votre critère ou consultez la matrice Pattern / Garment Tech ci-dessus.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2 text-xs font-medium text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 btn-3d cursor-pointer"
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
                className={`bg-white border rounded-xl overflow-hidden flex flex-col ${palette.bevel}`}
              >
                {/* Sales Executive Light Pastel 3D Header */}
                <div className={`px-5 py-3 flex items-center justify-between gap-4 ${palette.header}`}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <UserCheck className="w-4 h-4 text-slate-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-slate-600">Sales Executive</div>
                      <button
                        type="button"
                        onClick={() => handlePivotSelect('salesExecutive', exec.salesExecutive)}
                        className="text-base font-bold text-slate-900 hover:underline text-left truncate cursor-pointer"
                      >
                        {exec.salesExecutive}
                      </button>
                    </div>
                  </div>
                  {exec.salesManagers.length > 0 && (
                    <div className="text-right text-xs text-slate-700 shrink-0">
                      <div>Sales Manager</div>
                      <div className="font-semibold text-slate-900">
                        {exec.salesManagers.join(', ')}
                      </div>
                    </div>
                  )}
                </div>

                {/* Managers -> Factories -> Merchandisers -> Customers */}
                <div className="divide-y divide-slate-300">
                  {exec.managers.map((mgr) => (
                    <div key={mgr.merchandisingManager} className="p-4 space-y-3">
                      <div className="flex items-center gap-2 text-xs text-slate-700 pb-1.5 border-b border-slate-200">
                        <span className="text-slate-500">Merchandising Manager :</span>
                        <button
                          type="button"
                          onClick={() =>
                            handlePivotSelect('merchandisingManager', mgr.merchandisingManager)
                          }
                          className="font-bold text-slate-900 hover:text-indigo-700 hover:underline cursor-pointer"
                        >
                          {mgr.merchandisingManager}
                        </button>
                      </div>

                      <div className="space-y-2.5">
                        {mgr.factories.map((fac) => (
                          <div
                            key={fac.factory}
                            className={`rounded-xl border p-3 space-y-2.5 ${getFactorySurfaceClass(fac.factory)}`}
                          >
                            <div className="flex items-center gap-2">
                              <Building2 className="w-3.5 h-3.5 text-slate-700" />
                              <span className="text-xs text-slate-600">Factorie :</span>
                              <button
                                type="button"
                                onClick={() => handlePivotSelect('factory', fac.factory)}
                                className="text-xs font-bold text-slate-900 hover:underline cursor-pointer"
                              >
                                {fac.factory}
                              </button>
                            </div>

                            <div className="space-y-2">
                              {fac.merchandisers.map((merch) => (
                                <div
                                  key={merch.merchandiser}
                                  className="bg-white border border-slate-300 rounded-lg overflow-hidden shadow-[0_2px_0_0_#cbd5e1]"
                                >
                                  <div className="px-3 py-1.5 bg-slate-100/85 border-b border-slate-300 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <Users className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                                      <span className="text-xs text-slate-500">Merchandiser :</span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handlePivotSelect('merchandiser', merch.merchandiser)
                                        }
                                        className="text-xs font-bold text-slate-900 hover:text-indigo-700 hover:underline truncate cursor-pointer"
                                      >
                                        {merch.merchandiser}
                                      </button>
                                    </div>
                                    <span className="text-[11px] font-medium text-slate-600 tabular-nums shrink-0">
                                      {merch.nodes.length} client{merch.nodes.length > 1 ? 's' : ''}
                                    </span>
                                  </div>

                                  <div className="divide-y divide-slate-300">
                                    {merch.nodes.map((node, nodeIdx) => (
                                      <div
                                        key={node.id}
                                        className={`flex items-center justify-between gap-2 px-2.5 py-1 text-xs transition-colors ${
                                          nodeIdx % 2 === 0 ? 'bg-white' : 'bg-sky-50/40'
                                        } hover:bg-indigo-50/70`}
                                      >
                                        <div className="min-w-0 flex-1">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handlePivotSelect('customer', node.customer)
                                            }
                                            className="font-semibold text-slate-900 hover:text-indigo-700 text-left flex items-center gap-1 min-w-0 cursor-pointer"
                                          >
                                            <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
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
                                                <span className="text-sky-800 font-medium">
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
                                            className="px-2 py-0.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded transition-colors cursor-pointer whitespace-nowrap"
                                          >
                                            + Cost/Ord
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onEditOrgNode(node)}
                                            aria-label={`Modifier ${node.customer}`}
                                            className="p-1 text-slate-500 hover:text-slate-900 rounded transition-colors cursor-pointer"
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
                                              className="px-2 py-0.5 text-[11px] font-medium text-white bg-red-600 rounded hover:bg-red-700 cursor-pointer"
                                            >
                                              Confirmer
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteId(node.id)}
                                              aria-label={`Supprimer ${node.customer}`}
                                              className="p-1 text-slate-500 hover:text-red-700 rounded transition-colors cursor-pointer"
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
      <section className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d">
        <div className="px-4 py-3 border-b border-slate-300 bg-gradient-to-r from-sky-100/70 via-indigo-50/70 to-emerald-100/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tableau Récapitulatif de la Sélection
            </h3>
            <p className="text-xs text-slate-600">
              Correspondance directe : Sales, Merch. Manager, Factorie, Merchandiser, Customer Mens / Ladies, Garment Tech et Pattern Tech.
            </p>
          </div>
          <span className="text-xs font-mono-tabular font-medium text-slate-700">
            {filteredNodes.length} ligne{filteredNodes.length > 1 ? 's' : ''}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700 font-bold text-xs">
                <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Sales Exec</th>
                <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Merch. Mgr</th>
                <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Fac.</th>
                <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Merchandiser</th>
                <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Customer</th>
                <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Cust. Ladies</th>
                <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Cust. Mens</th>
                <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Pattern Tech</th>
                <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Garment Tech</th>
                <th className="py-1 px-1.5 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredNodes.map((node, idx) => (
                <tr
                  key={node.id}
                  className={`border-b border-slate-300 transition-colors hover:bg-indigo-50/70 leading-tight ${
                    idx % 2 === 0 ? 'bg-white' : 'bg-sky-50/35'
                  }`}
                >
                  <td className="py-0.5 px-1.5 font-semibold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                    {node.salesExecutive}
                  </td>
                  <td className="py-0.5 px-1.5 text-slate-800 border-r border-slate-200 whitespace-nowrap">
                    {node.merchandisingManager}
                  </td>
                  <td className="py-0.5 px-1.5 font-mono-tabular font-semibold text-sky-900 bg-sky-50/50 border-r border-slate-200 whitespace-nowrap">
                    {node.factory}
                  </td>
                  <td className="py-0.5 px-1.5 text-slate-900 border-r border-slate-200 whitespace-nowrap">
                    {node.merchandiser}
                  </td>
                  <td className="py-0.5 px-1.5 font-semibold text-slate-900 border-r border-slate-200 whitespace-nowrap">
                    {node.customer}
                  </td>
                  <td className="py-0.5 px-1.5 text-slate-700 border-r border-slate-200 whitespace-nowrap">
                    {node.customerLadies || '—'}
                  </td>
                  <td className="py-0.5 px-1.5 text-slate-700 border-r border-slate-200 whitespace-nowrap">
                    {node.customerMens || '—'}
                  </td>
                  <td className="py-0.5 px-1.5 text-emerald-900 font-medium border-r border-slate-200 whitespace-nowrap">
                    {node.patternTech || '—'}
                  </td>
                  <td className="py-0.5 px-1.5 text-sky-900 font-medium border-r border-slate-200 whitespace-nowrap">
                    {node.garmentTech || '—'}
                  </td>
                  <td className="py-0.5 px-1.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onCreateEntryForLineage(node)}
                      className="text-indigo-700 hover:underline font-semibold cursor-pointer whitespace-nowrap text-xs"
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
      <section className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d">
        <div className="px-4 py-2.5 border-b border-slate-300 bg-gradient-to-r from-emerald-100/70 via-teal-50/60 to-sky-100/70 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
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
                <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700 font-bold text-xs">
                  <th className="py-1 px-2 border-r border-slate-200">Date</th>
                  <th className="py-1 px-2 border-r border-slate-200">Saison</th>
                  <th className="py-1 px-2 border-r border-slate-200">Customer</th>
                  <th className="py-1 px-2 border-r border-slate-200">Style</th>
                  <th className="py-1 px-2 border-r border-slate-200">Type</th>
                  <th className="py-1 px-2 text-right border-r border-slate-200">CU</th>
                  <th className="py-1 px-2 border-r border-slate-200">Type Fabric</th>
                  <th className="py-1 px-2 text-right">Ouvrir</th>
                </tr>
              </thead>
              <tbody>
                {relatedEntries.map((entry, idx) => (
                  <tr
                    key={entry.id}
                    className={`border-b border-slate-300 transition-colors hover:bg-indigo-50/70 leading-tight ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-emerald-50/30'
                    }`}
                  >
                    <td className="py-0.5 px-2 font-mono-tabular text-slate-800 whitespace-nowrap border-r border-slate-200">
                      {formatShortDate(entry.date)}
                    </td>
                    <td className="py-0.5 px-2 text-slate-800 border-r border-slate-200">{entry.season}</td>
                    <td className="py-0.5 px-2 font-semibold text-slate-900 border-r border-slate-200">
                      {entry.customer}
                    </td>
                    <td className="py-0.5 px-2 text-slate-900 border-r border-slate-200">{entry.style}</td>
                    <td
                      className={`py-0.5 px-2 font-bold border-r border-slate-200 ${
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

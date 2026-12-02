import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronRight,
  Edit2,
  GitBranch,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  CostOrdEntry,
  OrgNode,
  SearchCategory,
} from '../types/costOrd';
import { formatShortDate, normalizeText } from '../data/orgHierarchySeed';

interface GenealogyExplorerProps {
  orgNodes: OrgNode[];
  entries: CostOrdEntry[];
  onAddOrgNode: () => void;
  onEditOrgNode: (node: OrgNode) => void;
  onDeleteOrgNode: (node: OrgNode) => void;
  onCreateEntryForLineage: (node: OrgNode) => void;
  onOpenEntry: (entry: CostOrdEntry) => void;
}

const CATEGORY_OPTIONS: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'Toutes catégories' },
  { id: 'customer', label: 'Customer' },
  { id: 'merchandiser', label: 'Merchandiser' },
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
  entries,
  onAddOrgNode,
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
    if (category === 'all') return [];
    const set = new Set<string>();
    orgNodes.forEach((n) => {
      const val = n[category];
      if (val && val.trim()) {
        set.add(val.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [orgNodes, category]);

  const filteredNodes = useMemo(() => {
    const q = normalizeText(searchQuery);
    const sel = normalizeText(selectedValue);

    return orgNodes.filter((node) => {
      if (category !== 'all' && sel) {
        if (normalizeText(node[category] || '') !== sel) {
          return false;
        }
      }
      if (!q) return true;

      if (category === 'all') {
        return (
          normalizeText(node.salesManager).includes(q) ||
          normalizeText(node.salesExecutive).includes(q) ||
          normalizeText(node.merchandisingManager).includes(q) ||
          normalizeText(node.factory).includes(q) ||
          normalizeText(node.merchandiser).includes(q) ||
          normalizeText(node.customer).includes(q)
        );
      }
      return normalizeText(node[category] || '').includes(q);
    });
  }, [orgNodes, category, selectedValue, searchQuery]);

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

  return (
    <div className="space-y-6">
      {/* Unified Search & Category 3D Panel */}
      <section className="bg-white/95 border border-slate-300 rounded-xl p-5 space-y-4 surface-3d">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recherche Généalogique Unifiée
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Sélectionnez une catégorie (ex: Merchandiser, Customer, Factorie) ou saisissez un nom pour afficher toute la lignée.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 btn-3d-light cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser
              </button>
            )}
            <button
              type="button"
              onClick={onAddOrgNode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 btn-3d cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter un rattachement
            </button>
          </div>
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-sky-100/70 border border-sky-200 rounded-lg w-fit max-w-full overflow-x-auto">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleCategoryChange(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap shrink-0 ${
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
                Astuce : choisissez une catégorie ci-dessus (ex. Merchandiser ou Customer) pour sélectionner directement un nom dans la liste.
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
                placeholder="Taper Nirilanto, Uniq Mens + Ladies, TANA, Zo..."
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
            {treeData.length} Sales Executive{treeData.length > 1 ? 's' : ''}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {new Set(filteredNodes.map((n) => n.merchandiser)).size} Merchandiser(s)
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {new Set(filteredNodes.map((n) => n.factory)).size} Usine(s)
          </span>
        </div>
      </section>

      {/* 3D Pastel Genealogy Cards */}
      {filteredNodes.length === 0 ? (
        <div className="bg-white border border-slate-300 rounded-xl p-10 text-center space-y-3 surface-3d">
          <GitBranch className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-900">
            Aucun résultat dans l’arbre généalogique
          </p>
          <p className="text-xs text-slate-600">
            Modifiez votre critère de recherche ou ajoutez un nouveau rattachement.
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
                <div className={`px-5 py-3.5 flex items-center justify-between gap-4 ${palette.header}`}>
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
                    <div key={mgr.merchandisingManager} className="p-5 space-y-4">
                      <div className="flex items-center gap-2 text-xs text-slate-700 pb-2 border-b border-slate-200">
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

                      <div className="space-y-3">
                        {mgr.factories.map((fac) => (
                          <div
                            key={fac.factory}
                            className={`rounded-xl border p-3.5 space-y-3 ${getFactorySurfaceClass(fac.factory)}`}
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

                            <div className="space-y-2.5">
                              {fac.merchandisers.map((merch) => (
                                <div
                                  key={merch.merchandiser}
                                  className="bg-white border border-slate-300 rounded-lg overflow-hidden shadow-[0_2px_0_0_#cbd5e1]"
                                >
                                  <div className="px-3 py-2 bg-slate-100/85 border-b border-slate-300 flex items-center justify-between gap-2">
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
                                        className={`flex items-center justify-between gap-2 px-2.5 py-1 text-[11px] transition-colors ${
                                          nodeIdx % 2 === 0 ? 'bg-white' : 'bg-sky-50/40'
                                        } hover:bg-indigo-50/70`}
                                      >
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handlePivotSelect('customer', node.customer)
                                          }
                                          className="font-medium text-slate-900 hover:text-indigo-700 text-left flex items-center gap-1.5 min-w-0 cursor-pointer"
                                        >
                                          <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                                          <span className="truncate">{node.customer}</span>
                                        </button>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => onCreateEntryForLineage(node)}
                                            className="px-2 py-1 text-[11px] font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded transition-colors cursor-pointer whitespace-nowrap"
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

      {/* Flat Lineage Recap Table with Full Visible Lines */}
      <section className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d">
        <div className="px-5 py-4 border-b border-slate-300 bg-gradient-to-r from-sky-100/70 via-indigo-50/70 to-emerald-100/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tableau Récapitulatif de la Sélection
            </h3>
            <p className="text-xs text-slate-600">
              Correspondance directe entre Sales Manager, Sales Executive, Merchandising Manager, Factorie, Merchandiser et Customer.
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
                <th className="py-1 px-2 whitespace-nowrap border-r border-slate-200">Sales Manager</th>
                <th className="py-1 px-2 whitespace-nowrap border-r border-slate-200">Sales Executive</th>
                <th className="py-1 px-2 whitespace-nowrap border-r border-slate-200">Merch. Manager</th>
                <th className="py-1 px-2 whitespace-nowrap border-r border-slate-200">Factorie</th>
                <th className="py-1 px-2 whitespace-nowrap border-r border-slate-200">Merchandiser</th>
                <th className="py-1 px-2 whitespace-nowrap border-r border-slate-200">Customer</th>
                <th className="py-1 px-2 text-right whitespace-nowrap">Action</th>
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
                  <td className="py-0.5 px-2 text-slate-600 border-r border-slate-200">
                    {node.salesManager || '—'}
                  </td>
                  <td className="py-0.5 px-2 font-semibold text-slate-900 border-r border-slate-200">
                    {node.salesExecutive}
                  </td>
                  <td className="py-0.5 px-2 text-slate-800 border-r border-slate-200">
                    {node.merchandisingManager}
                  </td>
                  <td className="py-0.5 px-2 font-mono-tabular font-semibold text-sky-900 bg-sky-50/50 border-r border-slate-200">
                    {node.factory}
                  </td>
                  <td className="py-0.5 px-2 text-slate-900 border-r border-slate-200">
                    {node.merchandiser}
                  </td>
                  <td className="py-0.5 px-2 font-semibold text-slate-900 border-r border-slate-200">
                    {node.customer}
                  </td>
                  <td className="py-0.5 px-2 text-right">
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
                    <td className="py-0.5 px-2 font-semibold text-slate-800 border-r border-slate-200">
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

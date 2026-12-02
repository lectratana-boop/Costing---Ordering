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
    const matchingMerchs = new Set(filteredNodes.map((n) => normalizeText(n.merchandiser)));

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
      {/* Unified Search & Category Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recherche Généalogique Unifiée
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sélectionnez une catégorie (ex: Merchandiser, Customer, Factorie) ou saisissez un nom pour afficher toute la lignée.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser
              </button>
            )}
            <button
              type="button"
              onClick={onAddOrgNode}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter un rattachement
            </button>
          </div>
        </div>

        {/* Category Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit max-w-full overflow-x-auto">
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleCategoryChange(opt.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                category === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Dual Search Controls: Quick Dropdown + Live Input */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {category !== 'all' ? (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Choisir dans {CATEGORY_OPTIONS.find((c) => c.id === category)?.label}
              </label>
              <select
                value={selectedValue}
                onChange={(e) => setSelectedValue(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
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
              <div className="w-full px-3 py-2 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg">
                Astuce : choisissez une catégorie ci-dessus (ex. Merchandiser ou Customer) pour sélectionner directement un nom dans la liste.
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Recherche texte instantanée
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Taper Nirilanto, Uniq Mens + Ladies, TANA, Zo..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>
        </div>

        {/* Summary KPI line (no pills, clean typographic separators) */}
        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-600">
          <span className="font-medium text-slate-900 tabular-nums">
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

      {/* Genealogy Tree Display */}
      {filteredNodes.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <GitBranch className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-900">
            Aucun résultat dans l’arbre généalogique
          </p>
          <p className="text-xs text-slate-500">
            Modifiez votre critère de recherche ou ajoutez un nouveau rattachement.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Afficher tout l’arbre
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {treeData.map((exec) => (
            <div
              key={exec.salesExecutive}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
            >
              {/* Sales Executive Header */}
              <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserCheck className="w-4 h-4 text-slate-300 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-300">Sales Executive</div>
                    <button
                      type="button"
                      onClick={() => handlePivotSelect('salesExecutive', exec.salesExecutive)}
                      className="text-base font-semibold hover:underline text-left truncate cursor-pointer"
                    >
                      {exec.salesExecutive}
                    </button>
                  </div>
                </div>
                {exec.salesManagers.length > 0 && (
                  <div className="text-right text-xs text-slate-300 shrink-0">
                    <div>Sales Manager</div>
                    <div className="font-medium text-white">
                      {exec.salesManagers.join(', ')}
                    </div>
                  </div>
                )}
              </div>

              {/* Managers -> Factories -> Merchandisers -> Customers */}
              <div className="divide-y divide-slate-200">
                {exec.managers.map((mgr) => (
                  <div key={mgr.merchandisingManager} className="p-5 space-y-4">
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <span className="text-slate-400">Merchandising Manager :</span>
                      <button
                        type="button"
                        onClick={() =>
                          handlePivotSelect('merchandisingManager', mgr.merchandisingManager)
                        }
                        className="font-semibold text-slate-900 hover:text-blue-700 hover:underline cursor-pointer"
                      >
                        {mgr.merchandisingManager}
                      </button>
                    </div>

                    <div className="space-y-4 pl-3 border-l border-slate-200">
                      {mgr.factories.map((fac) => (
                        <div key={fac.factory} className="space-y-3">
                          <div className="flex items-center gap-2">
                            <Building2 className="w-3.5 h-3.5 text-slate-500" />
                            <span className="text-xs text-slate-500">Factorie :</span>
                            <button
                              type="button"
                              onClick={() => handlePivotSelect('factory', fac.factory)}
                              className="text-xs font-semibold text-blue-800 hover:underline cursor-pointer"
                            >
                              {fac.factory}
                            </button>
                          </div>

                          <div className="space-y-2.5 pl-4">
                            {fac.merchandisers.map((merch) => (
                              <div
                                key={merch.merchandiser}
                                className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                    <span className="text-xs text-slate-500">Merchandiser :</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handlePivotSelect('merchandiser', merch.merchandiser)
                                      }
                                      className="text-sm font-semibold text-slate-900 hover:text-blue-700 hover:underline truncate cursor-pointer"
                                    >
                                      {merch.merchandiser}
                                    </button>
                                  </div>
                                  <span className="text-xs text-slate-500 tabular-nums shrink-0">
                                    {merch.nodes.length} client{merch.nodes.length > 1 ? 's' : ''}
                                  </span>
                                </div>

                                <div className="divide-y divide-slate-200/70 bg-white border border-slate-200 rounded-md">
                                  {merch.nodes.map((node) => (
                                    <div
                                      key={node.id}
                                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-slate-50 transition-colors"
                                    >
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handlePivotSelect('customer', node.customer)
                                        }
                                        className="font-medium text-slate-900 hover:text-blue-700 text-left flex items-center gap-1.5 min-w-0 cursor-pointer"
                                      >
                                        <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
                                        <span className="truncate">{node.customer}</span>
                                      </button>

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => onCreateEntryForLineage(node)}
                                          className="px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50 rounded transition-colors cursor-pointer whitespace-nowrap"
                                        >
                                          + Cost/Ord
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onEditOrgNode(node)}
                                          aria-label={`Modifier ${node.customer}`}
                                          className="p-1 text-slate-400 hover:text-slate-900 rounded transition-colors cursor-pointer"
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
                                            className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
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
          ))}
        </div>
      )}

      {/* Flat Lineage Recap Table + Linked Costings/Orderings */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Tableau Récapitulatif de la Sélection
            </h3>
            <p className="text-xs text-slate-500">
              Correspondance directe entre Sales Manager, Sales Executive, Merchandising Manager, Factorie, Merchandiser et Customer.
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500">
            {filteredNodes.length} ligne{filteredNodes.length > 1 ? 's' : ''}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                <th className="py-2.5 px-4 whitespace-nowrap">Sales Manager</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Sales Executive</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Merch. Manager</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Factorie</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Merchandiser</th>
                <th className="py-2.5 px-4 whitespace-nowrap">Customer</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredNodes.map((node) => (
                <tr key={node.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-2.5 px-4 text-slate-500">
                    {node.salesManager || '—'}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {node.salesExecutive}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">
                    {node.merchandisingManager}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tabular font-medium text-blue-800">
                    {node.factory}
                  </td>
                  <td className="py-2.5 px-4 text-slate-800">{node.merchandiser}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {node.customer}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onCreateEntryForLineage(node)}
                      className="text-blue-700 hover:underline font-medium cursor-pointer whitespace-nowrap"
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
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Costings & Orderings associés ({relatedEntries.length})
            </h3>
            <p className="text-xs text-slate-500">
              Fiches quotidiennes reliées aux clients ou équipes affichés ci-dessus.
            </p>
          </div>
        </div>
        {relatedEntries.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Aucune fiche Costing ou Ordering enregistrée pour cette sélection pour le moment.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-4">Saison</th>
                  <th className="py-2.5 px-4">Customer</th>
                  <th className="py-2.5 px-4">Style</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4 text-right">CU</th>
                  <th className="py-2.5 px-4">Type Fabric</th>
                  <th className="py-2.5 px-4 text-right">Ouvrir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {relatedEntries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-4 font-mono-tabular text-slate-700 whitespace-nowrap">
                      {formatShortDate(entry.date)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{entry.season}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{entry.customer}</td>
                    <td className="py-2.5 px-4 text-slate-800">{entry.style}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-800">
                      {entry.entryType} · {entry.status}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-tabular text-slate-900">
                      {entry.cu.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{entry.fabricType || '—'}</td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenEntry(entry)}
                        className="text-blue-700 hover:underline font-medium cursor-pointer"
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

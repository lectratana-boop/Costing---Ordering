import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Download,
  Edit2,
  ExternalLink,
  Layers,
  List,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CostOrdEntry,
  EntryStatus,
  EntryType,
  OrgNode,
  SearchCategory,
} from '../types/costOrd';
import { formatShortDate, normalizeText } from '../data/orgHierarchySeed';

interface DailyDatabaseViewProps {
  entries: CostOrdEntry[];
  orgNodes: OrgNode[];
  isAdmin: boolean;
  onAddNew: () => void;
  onEditEntry: (entry: CostOrdEntry) => void;
  onDuplicateEntry: (entry: CostOrdEntry) => void;
  onDeleteEntry: (entry: CostOrdEntry) => void;
  onUpdateStatus: (entry: CostOrdEntry, nextStatus: EntryStatus) => Promise<void>;
}

const FILTER_CATEGORIES: { id: SearchCategory; label: string }[] = [
  { id: 'all', label: 'Toutes catégories' },
  { id: 'customer', label: 'Customer' },
  { id: 'factory', label: 'Factorie' },
  { id: 'salesExecutive', label: 'Sales Executive' },
  { id: 'merchandiser', label: 'Merchandiser' },
  { id: 'merchandisingManager', label: 'Merch. Manager' },
  { id: 'salesManager', label: 'Sales Manager' },
];

export const DailyDatabaseView: React.FC<DailyDatabaseViewProps> = ({
  entries,
  orgNodes,
  isAdmin,
  onAddNew,
  onEditEntry,
  onDuplicateEntry,
  onDeleteEntry,
  onUpdateStatus,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | EntryType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | EntryStatus>('ALL');
  const [seasonFilter, setSeasonFilter] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [categoryValue, setCategoryValue] = useState('');
  const [groupByDay, setGroupByDay] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const uniqueDates = useMemo(() => {
    return Array.from(new Set(entries.map((e) => e.date).filter(Boolean))).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [entries]);

  const uniqueSeasons = useMemo(() => {
    return Array.from(new Set(entries.map((e) => e.season).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'fr')
    );
  }, [entries]);

  const categoryValues = useMemo(() => {
    if (category === 'all') return [];
    const set = new Set<string>();
    orgNodes.forEach((n) => {
      if (n[category]) set.add(n[category]);
    });
    entries.forEach((e) => {
      const val = e[category];
      if (val) set.add(val);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [category, orgNodes, entries]);

  const filteredEntries = useMemo(() => {
    const q = normalizeText(searchQuery);
    const catVal = normalizeText(categoryValue);

    return entries
      .filter((entry) => {
        if (selectedDate && entry.date !== selectedDate) return false;
        if (typeFilter !== 'ALL' && entry.entryType !== typeFilter) return false;
        if (statusFilter !== 'ALL' && entry.status !== statusFilter) return false;
        if (seasonFilter && entry.season !== seasonFilter) return false;

        if (category !== 'all' && catVal) {
          if (normalizeText(entry[category] || '') !== catVal) return false;
        }

        if (!q) return true;
        return (
          normalizeText(entry.customer).includes(q) ||
          normalizeText(entry.style).includes(q) ||
          normalizeText(entry.color).includes(q) ||
          normalizeText(entry.fabricType).includes(q) ||
          normalizeText(entry.season).includes(q) ||
          normalizeText(entry.salesExecutive).includes(q) ||
          normalizeText(entry.merchandisingManager).includes(q) ||
          normalizeText(entry.merchandiser).includes(q) ||
          normalizeText(entry.factory).includes(q) ||
          normalizeText(entry.notes).includes(q)
        );
      })
      .sort((a, b) => {
        const d = b.date.localeCompare(a.date);
        if (d !== 0) return d;
        return a.customer.localeCompare(b.customer, 'fr');
      });
  }, [
    entries,
    searchQuery,
    selectedDate,
    typeFilter,
    statusFilter,
    seasonFilter,
    category,
    categoryValue,
  ]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, CostOrdEntry[]>();
    filteredEntries.forEach((e) => {
      const list = map.get(e.date) || [];
      list.push(e);
      map.set(e.date, list);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries]);

  const stats = useMemo(() => {
    const total = filteredEntries.length;
    const costingDone = filteredEntries.filter(
      (e) => e.entryType === 'Costing' && (e.status === 'Terminé' || e.status === 'Validé')
    ).length;
    const orderingDone = filteredEntries.filter(
      (e) => e.entryType === 'Ordering' && (e.status === 'Terminé' || e.status === 'Validé')
    ).length;
    const avgCu =
      total > 0
        ? filteredEntries.reduce((acc, item) => acc + (Number(item.cu) || 0), 0) / total
        : 0;
    return { total, costingDone, orderingDone, avgCu };
  }, [filteredEntries]);

  const handleCopyUrl = (id: string, url: string) => {
    if (!url) return;
    navigator.clipboard?.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Saison',
      'Customer',
      'Style',
      'Couleur',
      'Costing / Ordering',
      'Statut',
      'CU',
      'Type Fabric',
      'Lien URL',
      'Sales Executive',
      'Merchandising Manager',
      'Factorie',
      'Merchandiser',
      'Sales Manager',
      'Notes',
    ];
    const escapeCell = (v: string | number) => {
      const s = String(v ?? '');
      if (s.includes('"') || s.includes(';') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const rows = filteredEntries.map((e) =>
      [
        e.date,
        e.season,
        e.customer,
        e.style,
        e.color,
        e.entryType,
        e.status,
        e.cu,
        e.fabricType,
        e.url,
        e.salesExecutive,
        e.merchandisingManager,
        e.factory,
        e.merchandiser,
        e.salesManager,
        e.notes,
      ]
        .map(escapeCell)
        .join(';')
    );
    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `cost-ord-${selectedDate || 'export'}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedDate('');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setSeasonFilter('');
    setCategory('all');
    setCategoryValue('');
  };

  const hasFilters =
    Boolean(searchQuery) ||
    Boolean(selectedDate) ||
    typeFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    Boolean(seasonFilter) ||
    category !== 'all';

  const renderRow = (entry: CostOrdEntry) => {
    const isLocked = entry.status === 'Validé' && !isAdmin;
    const lineageParts = [
      entry.salesExecutive,
      entry.merchandisingManager,
      entry.factory,
      entry.merchandiser,
    ].filter(Boolean);

    return (
      <tr key={entry.id} className="hover:bg-slate-50/90 transition-colors">
        <td className="py-2.5 px-3 font-mono-tabular text-xs text-slate-700 whitespace-nowrap">
          {formatShortDate(entry.date)}
        </td>
        <td className="py-2.5 px-3 text-xs font-medium text-slate-800 whitespace-nowrap">
          {entry.season}
        </td>
        <td className="py-2.5 px-3 min-w-[190px]">
          <div className="text-xs font-semibold text-slate-900">{entry.customer}</div>
          {lineageParts.length > 0 && (
            <div className="text-[11px] text-slate-500 truncate max-w-[240px]">
              {lineageParts.join(' · ')}
            </div>
          )}
        </td>
        <td className="py-2.5 px-3 text-xs font-medium text-slate-900 min-w-[140px]">
          {entry.style}
        </td>
        <td className="py-2.5 px-3 text-xs text-slate-600 whitespace-nowrap">
          {entry.color || '—'}
        </td>
        <td className="py-2.5 px-3 text-xs whitespace-nowrap">
          <span
            className={`font-semibold ${
              entry.entryType === 'Costing' ? 'text-blue-800' : 'text-emerald-700'
            }`}
          >
            {entry.entryType}
          </span>
        </td>
        <td className="py-2.5 px-3 text-xs whitespace-nowrap">
          <select
            aria-label={`Statut pour ${entry.style}`}
            disabled={isLocked}
            value={entry.status}
            onChange={(e) => onUpdateStatus(entry, e.target.value as EntryStatus)}
            className={`text-xs font-medium bg-transparent border border-slate-200 rounded-md px-2 py-1 focus:outline-none focus:border-slate-900 ${
              entry.status === 'Validé'
                ? 'text-emerald-700'
                : entry.status === 'Terminé'
                ? 'text-slate-900'
                : 'text-amber-700'
            } ${isLocked ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer hover:border-slate-400'}`}
          >
            <option value="En cours">En cours</option>
            <option value="Terminé">Terminé</option>
            <option value="Validé">Validé</option>
          </select>
        </td>
        <td className="py-2.5 px-3 text-xs text-right font-mono-tabular font-medium text-slate-900 whitespace-nowrap">
          {Number(entry.cu).toFixed(2)}
        </td>
        <td className="py-2.5 px-3 text-xs text-slate-700 min-w-[130px]">
          {entry.fabricType || '—'}
        </td>
        <td className="py-2.5 px-3 text-xs whitespace-nowrap">
          {entry.url ? (
            <div className="inline-flex items-center gap-1.5">
              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
              >
                <span>Lien</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => handleCopyUrl(entry.id, entry.url)}
                aria-label="Copier le lien"
                className="p-1 text-slate-400 hover:text-slate-800 rounded cursor-pointer"
              >
                {copiedId === entry.id ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          ) : (
            <span className="text-slate-400">—</span>
          )}
        </td>
        <td className="py-2.5 px-3 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => onEditEntry(entry)}
              aria-label={`Modifier ${entry.style}`}
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateEntry(entry)}
              aria-label={`Dupliquer ${entry.style}`}
              title="Dupliquer cette ligne"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            {!isLocked && (
              confirmDeleteId === entry.id ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteEntry(entry);
                    setConfirmDeleteId(null);
                  }}
                  className="px-2 py-1 text-[11px] font-medium text-white bg-red-600 rounded hover:bg-red-700 cursor-pointer"
                >
                  Confirmer
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(entry.id)}
                  aria-label={`Supprimer ${entry.style}`}
                  className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )
            )}
          </div>
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-5">
      {/* 4-Column KPI Strip (single elevation, clean hairline dividers) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs text-slate-500">Total entrées affichées</div>
          <div className="text-2xl font-semibold text-slate-900 font-mono-tabular mt-1">
            {stats.total}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Costings finis / validés</div>
          <div className="text-2xl font-semibold text-blue-800 font-mono-tabular mt-1">
            {stats.costingDone}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">Orderings finis / validés</div>
          <div className="text-2xl font-semibold text-emerald-700 font-mono-tabular mt-1">
            {stats.orderingDone}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-slate-500">CU moyen (Consommation)</div>
          <div className="text-2xl font-semibold text-slate-900 font-mono-tabular mt-1">
            {stats.avgCu.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Filters & Controls Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Type Filter */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['ALL', 'Costing', 'Ordering'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    typeFilter === t
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'ALL' ? 'Tous' : t}
                </button>
              ))}
            </div>

            {/* Grouping Mode Toggle */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setGroupByDay(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  groupByDay ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Par jour
              </button>
              <button
                type="button"
                onClick={() => setGroupByDay(false)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  !groupByDay ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Tableau plat
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Exporter CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {/* Search Input */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher style, fabric, client, couleur..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
            />
          </div>

          {/* Date Filter */}
          <div className="relative">
            <select
              aria-label="Filtrer par jour"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
            >
              <option value="">Toutes les dates</option>
              {uniqueDates.map((d) => (
                <option key={d} value={d}>
                  {formatShortDate(d)}
                </option>
              ))}
            </select>
          </div>

          {/* Season + Status */}
          <div className="flex gap-2">
            <select
              aria-label="Filtrer par saison"
              value={seasonFilter}
              onChange={(e) => setSeasonFilter(e.target.value)}
              className="w-1/2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
            >
              <option value="">Saison</option>
              {uniqueSeasons.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrer par statut"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | EntryStatus)}
              className="w-1/2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
            >
              <option value="ALL">Statut</option>
              <option value="En cours">En cours</option>
              <option value="Terminé">Terminé</option>
              <option value="Validé">Validé</option>
            </select>
          </div>

          {/* Category Hierarchy Filter */}
          <div>
            <select
              aria-label="Catégorie hiérarchique"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as SearchCategory);
                setCategoryValue('');
              }}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
            >
              {FILTER_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Category Value */}
          <div>
            <select
              aria-label="Valeur de catégorie"
              disabled={category === 'all'}
              value={categoryValue}
              onChange={(e) => setCategoryValue(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:outline-none focus:border-slate-900"
            >
              <option value="">
                {category === 'all' ? 'Choisir catégorie...' : `Tous (${categoryValues.length})`}
              </option>
              {categoryValues.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Data Table(s) */}
      {filteredEntries.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-3">
          <Calendar className="w-8 h-8 text-slate-300 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900">
            Aucune fiche Costing ou Ordering ne correspond à vos filtres
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Ajoutez une nouvelle entrée quotidienne ou réinitialisez les filtres pour afficher l’ensemble de la base de données.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            )}
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvelle entrée
            </button>
          </div>
        </div>
      ) : groupByDay ? (
        <div className="space-y-4">
          {groupedByDate.map(([dateKey, dayEntries]) => {
            const dayCostings = dayEntries.filter((e) => e.entryType === 'Costing').length;
            const dayOrderings = dayEntries.filter((e) => e.entryType === 'Ordering').length;
            const dayDone = dayEntries.filter(
              (e) => e.status === 'Terminé' || e.status === 'Validé'
            ).length;

            return (
              <section
                key={dateKey}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-slate-600" />
                    <span className="text-sm font-semibold text-slate-900 font-mono-tabular">
                      {formatShortDate(dateKey)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
                    <span>{dayEntries.length} fiche{dayEntries.length > 1 ? 's' : ''}</span>
                    <span aria-hidden="true">·</span>
                    <span>{dayCostings} Costing</span>
                    <span aria-hidden="true">·</span>
                    <span>{dayOrderings} Ordering</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-emerald-700">{dayDone} fini(s)</span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-white">
                        <th className="py-2 px-3 whitespace-nowrap">Date</th>
                        <th className="py-2 px-3 whitespace-nowrap">Saison</th>
                        <th className="py-2 px-3 whitespace-nowrap">Customer / Lignée</th>
                        <th className="py-2 px-3 whitespace-nowrap">Style</th>
                        <th className="py-2 px-3 whitespace-nowrap">Couleur</th>
                        <th className="py-2 px-3 whitespace-nowrap">Costing / Ord</th>
                        <th className="py-2 px-3 whitespace-nowrap">Statut</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">CU</th>
                        <th className="py-2 px-3 whitespace-nowrap">Type Fabric</th>
                        <th className="py-2 px-3 whitespace-nowrap">Lien URL</th>
                        <th className="py-2 px-3 text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {dayEntries.map(renderRow)}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 bg-slate-50">
                  <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Saison</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Customer / Lignée</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Style</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Couleur</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Costing / Ord</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Statut</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">CU</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Type Fabric</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Lien URL</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredEntries.map(renderRow)}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

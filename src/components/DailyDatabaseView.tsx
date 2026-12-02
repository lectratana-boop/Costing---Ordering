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

const DAY_HEADER_GRADIENTS = [
  'bg-gradient-to-r from-sky-100/85 via-blue-50/80 to-indigo-100/75',
  'bg-gradient-to-r from-emerald-100/80 via-teal-50/80 to-cyan-100/75',
  'bg-gradient-to-r from-violet-100/80 via-purple-50/80 to-fuchsia-100/70',
  'bg-gradient-to-r from-amber-100/80 via-orange-50/80 to-rose-100/70',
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

  const renderRow = (entry: CostOrdEntry, idx: number) => {
    const isLocked = entry.status === 'Validé' && !isAdmin;
    const lineageParts = [
      entry.salesExecutive,
      entry.merchandisingManager,
      entry.factory,
      entry.merchandiser,
    ].filter(Boolean);

    const rowBgOptions = [
      'bg-white',
      'bg-sky-50/45',
      'bg-emerald-50/35',
      'bg-violet-50/35',
    ];
    const rowTint = rowBgOptions[idx % rowBgOptions.length];

    const statusSelectStyle =
      entry.status === 'Validé'
        ? 'bg-emerald-100/80 text-emerald-900 border-emerald-300'
        : entry.status === 'Terminé'
        ? 'bg-sky-100/80 text-sky-900 border-sky-300'
        : 'bg-amber-100/80 text-amber-900 border-amber-300';

    return (
      <tr
        key={entry.id}
        className={`${rowTint} border-b border-slate-300 hover:bg-indigo-50/75 transition-colors`}
      >
        <td className="py-2.5 px-3 font-mono-tabular text-xs font-medium text-slate-800 whitespace-nowrap border-r border-slate-200">
          {formatShortDate(entry.date)}
        </td>
        <td className="py-2.5 px-3 text-xs font-semibold text-indigo-900 whitespace-nowrap border-r border-slate-200 bg-indigo-50/35">
          {entry.season}
        </td>
        <td className="py-2.5 px-3 min-w-[190px] border-r border-slate-200">
          <div className="text-xs font-semibold text-slate-900">{entry.customer}</div>
          {lineageParts.length > 0 && (
            <div className="text-[11px] text-slate-600 truncate max-w-[240px]">
              {lineageParts.join(' · ')}
            </div>
          )}
        </td>
        <td className="py-2.5 px-3 text-xs font-semibold text-slate-900 min-w-[140px] border-r border-slate-200">
          {entry.style}
        </td>
        <td className="py-2.5 px-3 text-xs text-slate-700 whitespace-nowrap border-r border-slate-200">
          {entry.color || '—'}
        </td>
        <td
          className={`py-2.5 px-3 text-xs whitespace-nowrap border-r border-slate-200 font-semibold ${
            entry.entryType === 'Costing'
              ? 'bg-sky-100/60 text-blue-900'
              : 'bg-emerald-100/60 text-emerald-900'
          }`}
        >
          {entry.entryType}
        </td>
        <td className="py-2.5 px-3 text-xs whitespace-nowrap border-r border-slate-200">
          <select
            aria-label={`Statut pour ${entry.style}`}
            disabled={isLocked}
            value={entry.status}
            onChange={(e) => onUpdateStatus(entry, e.target.value as EntryStatus)}
            className={`text-xs font-medium border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-slate-900/15 ${statusSelectStyle} ${
              isLocked ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <option value="En cours">En cours</option>
            <option value="Terminé">Terminé</option>
            <option value="Validé">Validé</option>
          </select>
        </td>
        <td className="py-2.5 px-3 text-xs text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap border-r border-slate-200 bg-amber-50/40">
          {Number(entry.cu).toFixed(2)}
        </td>
        <td className="py-2.5 px-3 text-xs text-slate-800 min-w-[130px] border-r border-slate-200">
          {entry.fabricType || '—'}
        </td>
        <td className="py-2.5 px-3 text-xs whitespace-nowrap border-r border-slate-200">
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
                className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
              >
                {copiedId === entry.id ? (
                  <Check className="w-3 h-3 text-emerald-700" />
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
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-300 rounded-md transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateEntry(entry)}
              aria-label={`Dupliquer ${entry.style}`}
              title="Dupliquer cette ligne"
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-300 rounded-md transition-colors cursor-pointer"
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
                  className="p-1.5 text-slate-600 hover:text-red-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 rounded-md transition-colors cursor-pointer"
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
      {/* 4-Column 3D Pastel KPI Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-4 bg-gradient-to-br from-sky-50 to-blue-100/80 border border-sky-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_0_0_#bae6fd,0_8px_16px_-6px_rgba(14,116,144,0.12)]">
          <div className="text-xs font-medium text-sky-900/80">Total entrées affichées</div>
          <div className="text-2xl font-bold text-slate-900 font-mono-tabular mt-1">
            {stats.total}
          </div>
        </div>
        <div className="rounded-xl p-4 bg-gradient-to-br from-indigo-50 to-violet-100/80 border border-indigo-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_0_0_#c7d2fe,0_8px_16px_-6px_rgba(67,56,202,0.12)]">
          <div className="text-xs font-medium text-indigo-900/80">Costings finis / validés</div>
          <div className="text-2xl font-bold text-indigo-900 font-mono-tabular mt-1">
            {stats.costingDone}
          </div>
        </div>
        <div className="rounded-xl p-4 bg-gradient-to-br from-emerald-50 to-teal-100/80 border border-emerald-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_0_0_#a7f3d0,0_8px_16px_-6px_rgba(4,120,87,0.12)]">
          <div className="text-xs font-medium text-emerald-900/80">Orderings finis / validés</div>
          <div className="text-2xl font-bold text-emerald-900 font-mono-tabular mt-1">
            {stats.orderingDone}
          </div>
        </div>
        <div className="rounded-xl p-4 bg-gradient-to-br from-amber-50 to-orange-100/80 border border-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_4px_0_0_#fde68a,0_8px_16px_-6px_rgba(180,83,9,0.12)]">
          <div className="text-xs font-medium text-amber-900/80">CU moyen (Consommation)</div>
          <div className="text-2xl font-bold text-amber-950 font-mono-tabular mt-1">
            {stats.avgCu.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Filters & Controls 3D Toolbar */}
      <section className="bg-white/95 border border-slate-300 rounded-xl p-4 space-y-3 surface-3d-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* Segmented Type Filter */}
            <div className="flex items-center gap-1 p-1 bg-sky-100/70 border border-sky-200 rounded-lg">
              {(['ALL', 'Costing', 'Ordering'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    typeFilter === t
                      ? 'bg-white text-slate-900 shadow-[0_2px_0_0_#cbd5e1]'
                      : 'text-slate-700 hover:text-slate-900'
                  }`}
                >
                  {t === 'ALL' ? 'Tous' : t}
                </button>
              ))}
            </div>

            {/* Grouping Mode Toggle */}
            <div className="flex items-center gap-1 p-1 bg-violet-100/70 border border-violet-200 rounded-lg">
              <button
                type="button"
                onClick={() => setGroupByDay(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  groupByDay
                    ? 'bg-white text-slate-900 shadow-[0_2px_0_0_#cbd5e1]'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                Par jour
              </button>
              <button
                type="button"
                onClick={() => setGroupByDay(false)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  !groupByDay
                    ? 'bg-white text-slate-900 shadow-[0_2px_0_0_#cbd5e1]'
                    : 'text-slate-700 hover:text-slate-900'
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 btn-3d-light cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 btn-3d-light cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Exporter CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {/* Search Input */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher style, fabric, client, couleur..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
            />
          </div>

          {/* Date Filter */}
          <div>
            <select
              aria-label="Filtrer par jour"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-sky-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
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
              className="w-1/2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-indigo-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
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
              className="w-1/2 px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-emerald-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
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
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-amber-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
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

      {/* Data Table(s) with Full Visible Row & Column Lines */}
      {filteredEntries.length === 0 ? (
        <div className="bg-white border border-slate-300 rounded-xl p-12 text-center space-y-3 surface-3d">
          <Calendar className="w-8 h-8 text-slate-400 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-900">
            Aucune fiche Costing ou Ordering ne correspond à vos filtres
          </h3>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Ajoutez une nouvelle entrée quotidienne ou réinitialisez les filtres pour afficher l’ensemble de la base de données.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg btn-3d-light cursor-pointer"
              >
                Réinitialiser les filtres
              </button>
            )}
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 btn-3d cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvelle entrée
            </button>
          </div>
        </div>
      ) : groupByDay ? (
        <div className="space-y-5">
          {groupedByDate.map(([dateKey, dayEntries], dayIdx) => {
            const dayCostings = dayEntries.filter((e) => e.entryType === 'Costing').length;
            const dayOrderings = dayEntries.filter((e) => e.entryType === 'Ordering').length;
            const dayDone = dayEntries.filter(
              (e) => e.status === 'Terminé' || e.status === 'Validé'
            ).length;
            const headerBg = DAY_HEADER_GRADIENTS[dayIdx % DAY_HEADER_GRADIENTS.length];

            return (
              <section
                key={dateKey}
                className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d"
              >
                <div
                  className={`px-4 py-3 ${headerBg} border-b border-slate-300 flex flex-wrap items-center justify-between gap-2`}
                >
                  <div className="flex items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-slate-800" />
                    <span className="text-sm font-bold text-slate-900 font-mono-tabular">
                      {formatShortDate(dateKey)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-800 tabular-nums font-medium">
                    <span>{dayEntries.length} fiche{dayEntries.length > 1 ? 's' : ''}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-blue-900">{dayCostings} Costing</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-900">{dayOrderings} Ordering</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-indigo-900 font-semibold">{dayDone} fini(s)</span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b-2 border-slate-300 text-[11px] font-semibold text-slate-700 bg-slate-100/90">
                        <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Date</th>
                        <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Saison</th>
                        <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Customer / Lignée</th>
                        <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Style</th>
                        <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Couleur</th>
                        <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Costing / Ord</th>
                        <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Statut</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap border-r border-slate-200">CU</th>
                        <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Type Fabric</th>
                        <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Lien URL</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dayEntries.map((entry, idx) => renderRow(entry, idx))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-300 text-[11px] font-semibold text-slate-700 bg-gradient-to-r from-sky-100/80 via-indigo-50/80 to-emerald-100/70">
                  <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Date</th>
                  <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Saison</th>
                  <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Customer / Lignée</th>
                  <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Style</th>
                  <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Couleur</th>
                  <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Costing / Ord</th>
                  <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Statut</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap border-r border-slate-200">CU</th>
                  <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Type Fabric</th>
                  <th className="py-2.5 px-3 whitespace-nowrap border-r border-slate-200">Lien URL</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.map((entry, idx) => renderRow(entry, idx))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

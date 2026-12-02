import React from 'react';
import { Download, Layers, List, RotateCcw, Search } from 'lucide-react';
import { EntryStatus, EntryType, SearchCategory } from '../types/costOrd';
import { formatShortDate } from '../data/orgHierarchySeed';

export interface DatabaseFiltersState {
  searchQuery: string;
  selectedDate: string;
  typeFilter: 'ALL' | EntryType;
  statusFilter: 'ALL' | EntryStatus;
  seasonFilter: string;
  category: SearchCategory;
  categoryValue: string;
  groupByDay: boolean;
}

interface SidebarDatabaseControlsProps {
  filters: DatabaseFiltersState;
  onChangeFilters: (next: Partial<DatabaseFiltersState>) => void;
  onResetFilters: () => void;
  hasFilters: boolean;
  uniqueDates: string[];
  uniqueSeasons: string[];
  categoryValues: string[];
  stats: {
    total: number;
    costingDone: number;
    orderingDone: number;
    avgCu: number;
  };
  onExportCsv: () => void;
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

export const SidebarDatabaseControls: React.FC<SidebarDatabaseControlsProps> = ({
  filters,
  onChangeFilters,
  onResetFilters,
  hasFilters,
  uniqueDates,
  uniqueSeasons,
  categoryValues,
  stats,
  onExportCsv,
}) => {
  return (
    <div className="space-y-2.5">
      {/* Compact 2x2 3D Pastel KPI Tiles */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-lg px-2.5 py-1.5 bg-gradient-to-br from-sky-50 to-blue-100/80 border border-sky-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_0_0_#bae6fd]">
          <div className="text-[10px] font-medium text-sky-900/80 truncate">Total fiches</div>
          <div className="text-base font-bold text-slate-900 font-mono-tabular leading-tight">
            {stats.total}
          </div>
        </div>
        <div className="rounded-lg px-2.5 py-1.5 bg-gradient-to-br from-indigo-50 to-violet-100/80 border border-indigo-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_0_0_#c7d2fe]">
          <div className="text-[10px] font-medium text-indigo-900/80 truncate">Costing fini</div>
          <div className="text-base font-bold text-indigo-900 font-mono-tabular leading-tight">
            {stats.costingDone}
          </div>
        </div>
        <div className="rounded-lg px-2.5 py-1.5 bg-gradient-to-br from-emerald-50 to-teal-100/80 border border-emerald-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_0_0_#a7f3d0]">
          <div className="text-[10px] font-medium text-emerald-900/80 truncate">Ordering fini</div>
          <div className="text-base font-bold text-emerald-900 font-mono-tabular leading-tight">
            {stats.orderingDone}
          </div>
        </div>
        <div className="rounded-lg px-2.5 py-1.5 bg-gradient-to-br from-amber-50 to-orange-100/80 border border-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_0_0_#fde68a]">
          <div className="text-[10px] font-medium text-amber-900/80 truncate">CU moyen</div>
          <div className="text-base font-bold text-amber-950 font-mono-tabular leading-tight">
            {stats.avgCu.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Compact 3D Filter Stack */}
      <div className="bg-white/90 border border-slate-300 rounded-xl p-2.5 space-y-2 surface-3d-sm">
        {/* Segmented Type Filter */}
        <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-sky-100/70 border border-sky-200 rounded-lg">
          {(['ALL', 'Costing', 'Ordering'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => onChangeFilters({ typeFilter: t })}
              className={`py-1 text-[11px] font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                filters.typeFilter === t
                  ? 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              {t === 'ALL' ? 'Tous' : t}
            </button>
          ))}
        </div>

        {/* Grouping Mode */}
        <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-violet-100/70 border border-violet-200 rounded-lg">
          <button
            type="button"
            onClick={() => onChangeFilters({ groupByDay: true })}
            className={`inline-flex items-center justify-center gap-1 py-1 text-[11px] font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
              filters.groupByDay
                ? 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Layers className="w-3 h-3" />
            Par jour
          </button>
          <button
            type="button"
            onClick={() => onChangeFilters({ groupByDay: false })}
            className={`inline-flex items-center justify-center gap-1 py-1 text-[11px] font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
              !filters.groupByDay
                ? 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <List className="w-3 h-3" />
            Tableau plat
          </button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) => onChangeFilters({ searchQuery: e.target.value })}
            placeholder="Style, fabric, client..."
            className="w-full pl-8 pr-2.5 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        {/* Date Filter */}
        <select
          aria-label="Filtrer par jour"
          value={filters.selectedDate}
          onChange={(e) => onChangeFilters({ selectedDate: e.target.value })}
          className="w-full px-2.5 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-sky-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
        >
          <option value="">Toutes les dates</option>
          {uniqueDates.map((d) => (
            <option key={d} value={d}>
              {formatShortDate(d)}
            </option>
          ))}
        </select>

        {/* Season + Status */}
        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="Filtrer par saison"
            value={filters.seasonFilter}
            onChange={(e) => onChangeFilters({ seasonFilter: e.target.value })}
            className="w-full px-2 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-indigo-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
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
            value={filters.statusFilter}
            onChange={(e) =>
              onChangeFilters({ statusFilter: e.target.value as 'ALL' | EntryStatus })
            }
            className="w-full px-2 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-emerald-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
          >
            <option value="ALL">Statut</option>
            <option value="En cours">En cours</option>
            <option value="Terminé">Terminé</option>
            <option value="Validé">Validé</option>
          </select>
        </div>

        {/* Category Hierarchy Filter */}
        <select
          aria-label="Catégorie hiérarchique"
          value={filters.category}
          onChange={(e) =>
            onChangeFilters({
              category: e.target.value as SearchCategory,
              categoryValue: '',
            })
          }
          className="w-full px-2.5 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-amber-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
        >
          {FILTER_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        {filters.category !== 'all' && (
          <select
            aria-label="Valeur de catégorie"
            value={filters.categoryValue}
            onChange={(e) => onChangeFilters({ categoryValue: e.target.value })}
            className="w-full px-2.5 py-1.5 text-[11px] border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
          >
            <option value="">Tous ({categoryValues.length})</option>
            {categoryValues.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}

        {/* Export & Reset */}
        <div className="flex items-center gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={onExportCsv}
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 btn-3d-light cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3 h-3" />
            Exporter CSV
          </button>
          {hasFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              title="Réinitialiser les filtres"
              aria-label="Réinitialiser les filtres"
              className="inline-flex items-center justify-center px-2.5 py-1.5 text-[11px] font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 btn-3d-light cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

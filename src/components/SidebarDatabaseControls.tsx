import React from 'react';
import { Archive, CalendarRange, Download, Layers, List, RotateCcw, Search } from 'lucide-react';
import { EntrySearchCategory, EntryStatus, EntryType } from '../types/costOrd';
import { formatShortDate } from '../data/orgHierarchySeed';

export type PeriodScope = 'current_week' | 'archives' | 'all';
export type GroupMode = 'week' | 'day' | 'flat';

export interface DatabaseFiltersState {
  searchQuery: string;
  selectedDate: string;
  typeFilter: 'ALL' | EntryType;
  statusFilter: 'ALL' | EntryStatus;
  seasonFilter: string;
  category: EntrySearchCategory;
  categoryValue: string;
  periodScope: PeriodScope;
  groupMode: GroupMode;
}

interface SidebarDatabaseControlsProps {
  filters: DatabaseFiltersState;
  onChangeFilters: (next: Partial<DatabaseFiltersState>) => void;
  onResetFilters: () => void;
  hasFilters: boolean;
  isSearchExpandingArchives: boolean;
  archivedOrderingCount: number;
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

const FILTER_CATEGORIES: { id: EntrySearchCategory; label: string }[] = [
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
  isSearchExpandingArchives,
  archivedOrderingCount,
  uniqueDates,
  uniqueSeasons,
  categoryValues,
  stats,
  onExportCsv,
}) => {
  return (
    <div className="space-y-2">
      {/* Compact 2x2 3D Pastel KPI Tiles */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="rounded-lg px-2 py-1 bg-gradient-to-br from-sky-50 to-blue-100/80 border border-sky-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_0_0_#bae6fd]">
          <div className="text-[10px] font-medium text-sky-900/80 truncate">Affichées</div>
          <div className="text-base font-bold text-slate-900 font-mono-tabular leading-tight">
            {stats.total}
          </div>
        </div>
        <div className="rounded-lg px-2 py-1 bg-gradient-to-br from-yellow-100 to-yellow-200/85 border border-yellow-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_0_0_#fde047]">
          <div className="text-[10px] font-medium text-yellow-950/85 truncate">Costing fini</div>
          <div className="text-base font-bold text-yellow-950 font-mono-tabular leading-tight">
            {stats.costingDone}
          </div>
        </div>
        <div className="rounded-lg px-2 py-1 bg-gradient-to-br from-green-100 to-green-200/85 border border-green-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_0_0_#86efac]">
          <div className="text-[10px] font-medium text-green-950/85 truncate">Ordering fini</div>
          <div className="text-base font-bold text-green-950 font-mono-tabular leading-tight">
            {stats.orderingDone}
          </div>
        </div>
        <div className="rounded-lg px-2 py-1 bg-gradient-to-br from-amber-50 to-orange-100/80 border border-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_0_0_#fde68a]">
          <div className="text-[10px] font-medium text-amber-900/80 truncate">CU moyen</div>
          <div className="text-base font-bold text-amber-950 font-mono-tabular leading-tight">
            {stats.avgCu.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Period Scope: Cette semaine vs Archives (< cette semaine) */}
      <div className="bg-white/90 border border-slate-300 rounded-xl p-2 space-y-1.5 surface-3d-sm">
        <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-amber-100/60 border border-amber-200 rounded-lg">
          <button
            type="button"
            onClick={() => onChangeFilters({ periodScope: 'current_week' })}
            className={`py-1 px-1 text-[10px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
              filters.periodScope === 'current_week'
                ? 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Semaine
          </button>
          <button
            type="button"
            onClick={() => onChangeFilters({ periodScope: 'archives' })}
            className={`inline-flex items-center justify-center gap-0.5 py-1 px-1 text-[10px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
              filters.periodScope === 'archives'
                ? 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Archive className="w-2.5 h-2.5 shrink-0" />
            <span>Arch. ({archivedOrderingCount})</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeFilters({ periodScope: 'all' })}
            className={`py-1 px-1 text-[10px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
              filters.periodScope === 'all'
                ? 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            Tout
          </button>
        </div>

        {/* Search Input (Automatically includes Archives!) */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) => onChangeFilters({ searchQuery: e.target.value })}
            placeholder="Rechercher (inclut archives)..."
            className="w-full pl-8 pr-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-slate-50/70 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
          />
        </div>

        {isSearchExpandingArchives && (
          <div className="text-[10px] font-medium text-indigo-800 bg-indigo-50 border border-indigo-200 rounded px-2 py-1 leading-tight">
            Recherche élargie aux Orderings des semaines précédentes.
          </div>
        )}

        {/* Segmented Type Filter */}
        <div className="grid grid-cols-5 gap-0.5 p-0.5 bg-slate-100 border border-slate-300 rounded-lg">
          {(['ALL', 'Costing', 'Ordering', 'Lining', 'Contrast'] as const).map((t) => {
            const activeClass =
              t === 'Costing'
                ? 'bg-yellow-300 text-yellow-950 shadow-[0_1px_0_0_#ca8a04]'
                : t === 'Ordering'
                ? 'bg-green-200 text-green-950 shadow-[0_1px_0_0_#16a34a]'
                : t === 'Lining'
                ? 'bg-cyan-300 text-cyan-950 shadow-[0_1px_0_0_#0891b2]'
                : t === 'Contrast'
                ? 'bg-fuchsia-300 text-fuchsia-950 shadow-[0_1px_0_0_#c026d3]'
                : 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]';
            return (
              <button
                key={t}
                type="button"
                onClick={() => onChangeFilters({ typeFilter: t })}
                className={`py-1 px-0.5 text-[10px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap truncate ${
                  filters.typeFilter === t
                    ? activeClass
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                {t === 'ALL' ? 'Tous' : t}
              </button>
            );
          })}
        </div>

        {/* Grouping Mode: Par semaine / Par jour / Plat */}
        <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-violet-100/70 border border-violet-200 rounded-lg">
          <button
            type="button"
            onClick={() => onChangeFilters({ groupMode: 'week' })}
            className={`inline-flex items-center justify-center gap-0.5 py-1 text-[10px] font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
              filters.groupMode === 'week'
                ? 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <CalendarRange className="w-2.5 h-2.5" />
            Sem.
          </button>
          <button
            type="button"
            onClick={() => onChangeFilters({ groupMode: 'day' })}
            className={`inline-flex items-center justify-center gap-0.5 py-1 text-[10px] font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
              filters.groupMode === 'day'
                ? 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Layers className="w-2.5 h-2.5" />
            Jour
          </button>
          <button
            type="button"
            onClick={() => onChangeFilters({ groupMode: 'flat' })}
            className={`inline-flex items-center justify-center gap-0.5 py-1 text-[10px] font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
              filters.groupMode === 'flat'
                ? 'bg-white text-slate-900 shadow-[0_1px_0_0_#cbd5e1]'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <List className="w-2.5 h-2.5" />
            Plat
          </button>
        </div>

        {/* Date Filter */}
        <select
          aria-label="Filtrer par jour"
          value={filters.selectedDate}
          onChange={(e) => onChangeFilters({ selectedDate: e.target.value })}
          className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded-lg bg-sky-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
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
            className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded-lg bg-indigo-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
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
            className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded-lg bg-emerald-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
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
              category: e.target.value as EntrySearchCategory,
              categoryValue: '',
            })
          }
          className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded-lg bg-amber-50/50 text-slate-900 focus:bg-white focus:outline-none focus:border-slate-900"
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
            className="w-full px-2 py-1 text-[11px] border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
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
            className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-slate-800 bg-emerald-50 border border-emerald-300 rounded-lg hover:bg-emerald-100 btn-3d-light cursor-pointer whitespace-nowrap"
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
              className="inline-flex items-center justify-center px-2.5 py-1 text-[11px] font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-lg hover:bg-rose-100 btn-3d-light cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

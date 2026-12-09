import React, { useState } from 'react';
import {
  Archive,
  Calendar,
  CalendarRange,
  Check,
  Copy,
  Edit2,
  ExternalLink,
  Plus,
  Trash2,
} from 'lucide-react';
import { CostOrdEntry, EntryStatus } from '../types/costOrd';
import {
  formatCompactDate,
  formatShortDate,
  formatWeekRangeLabel,
} from '../data/orgHierarchySeed';
import { GroupMode, PeriodScope } from './SidebarDatabaseControls';

interface DailyDatabaseViewProps {
  filteredEntries: CostOrdEntry[];
  groupedByWeek: [string, CostOrdEntry[]][];
  groupedByDate: [string, CostOrdEntry[]][];
  groupMode: GroupMode;
  periodScope: PeriodScope;
  currentWeekStartIso: string;
  isSearchExpandingArchives: boolean;
  hasFilters: boolean;
  isAdmin: boolean;
  onResetFilters: () => void;
  onAddNew: () => void;
  onEditEntry: (entry: CostOrdEntry) => void;
  onDuplicateEntry: (entry: CostOrdEntry) => void;
  onDeleteEntry: (entry: CostOrdEntry) => void;
  onUpdateStatus: (entry: CostOrdEntry, nextStatus: EntryStatus) => Promise<void>;
}

const GROUP_HEADER_GRADIENTS = [
  'bg-gradient-to-r from-sky-50 via-blue-50/90 to-indigo-50/85',
  'bg-gradient-to-r from-blue-50 via-indigo-50/85 to-violet-50/85',
  'bg-gradient-to-r from-violet-50 via-pink-50/75 to-sky-50/85',
  'bg-gradient-to-r from-emerald-50/85 via-sky-50/85 to-blue-50/85',
];

const PASTEL_ROW_CLASSES = [
  'bg-white',
  'bg-sky-50/85',
  'bg-pink-50/80',
  'bg-violet-50/85',
];

export const DailyDatabaseView: React.FC<DailyDatabaseViewProps> = ({
  filteredEntries,
  groupedByWeek,
  groupedByDate,
  groupMode,
  periodScope,
  currentWeekStartIso,
  isSearchExpandingArchives,
  hasFilters,
  isAdmin,
  onResetFilters,
  onAddNew,
  onEditEntry,
  onDuplicateEntry,
  onDeleteEntry,
  onUpdateStatus,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleCopyUrl = (id: string, url: string) => {
    if (!url) return;
    navigator.clipboard?.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const renderRow = (entry: CostOrdEntry, idx: number) => {
    const isLocked = entry.status === 'Validé' && !isAdmin;
    const isArchived = entry.date < currentWeekStartIso;
    const lineageParts = [
      entry.salesExecutive,
      entry.factory,
      entry.merchandiser,
    ].filter(Boolean);

    const rowTint = PASTEL_ROW_CLASSES[idx % PASTEL_ROW_CLASSES.length];

    const statusSelectStyle =
      entry.status === 'Validé'
        ? 'bg-emerald-100 text-emerald-900 border-emerald-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_0_0_#6ee7b7]'
        : entry.status === 'Terminé'
        ? 'bg-green-100 text-green-900 border-green-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_0_0_#86efac]'
        : 'bg-amber-100 text-amber-900 border-amber-400 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_0_0_#fcd34d]';

    return (
      <tr
        key={entry.id}
        className={`${rowTint} border-b border-slate-200/90 hover:bg-blue-100/70 transition-colors leading-none`}
      >
        <td className="py-1 px-1.5 font-mono-tabular text-[13px] font-medium text-slate-800 whitespace-nowrap border-r border-slate-200/75">
          <span>{formatCompactDate(entry.date)}</span>
          {isArchived && (
            <span className="ml-1 text-[10px] font-sans font-semibold text-amber-800">
              · Arch.
            </span>
          )}
        </td>
        <td className="py-1 px-1.5 text-[13px] font-semibold text-blue-950 whitespace-nowrap border-r border-slate-200/75">
          {entry.season}
        </td>
        <td
          className="py-1 px-1.5 text-[13px] font-semibold text-slate-900 whitespace-nowrap max-w-[135px] truncate border-r border-slate-200/75"
          title={entry.customer}
        >
          {entry.customer}
        </td>
        <td
          className="py-1 px-1.5 text-[12px] text-slate-600 whitespace-nowrap max-w-[135px] truncate border-r border-slate-200/75"
          title={[entry.salesExecutive, entry.merchandisingManager, entry.factory, entry.merchandiser].filter(Boolean).join(' · ')}
        >
          {lineageParts.join(' · ') || '—'}
        </td>
        <td
          className="py-1 px-1.5 text-[13px] font-semibold text-slate-900 whitespace-nowrap max-w-[125px] truncate border-r border-slate-200/75"
          title={entry.style}
        >
          {entry.style}
        </td>
        <td
          className={`py-1 px-1.5 text-[13px] whitespace-nowrap border-r border-slate-200/90 font-bold ${
            entry.entryType === 'Costing'
              ? 'bg-yellow-200/90 text-yellow-950'
              : entry.entryType === 'Ordering'
              ? 'bg-green-200/85 text-green-950'
              : entry.entryType === 'Lining'
              ? 'bg-cyan-300/85 text-cyan-950'
              : 'bg-fuchsia-300/80 text-fuchsia-950'
          }`}
        >
          {entry.entryType}
        </td>
        <td className="py-1 px-1 text-[12px] whitespace-nowrap border-r border-slate-200/75">
          <select
            aria-label={`Statut pour ${entry.style}`}
            disabled={isLocked}
            value={entry.status}
            onChange={(e) => onUpdateStatus(entry, e.target.value as EntryStatus)}
            className={`text-[11px] font-semibold border rounded-lg px-1.5 py-0.5 leading-tight focus:outline-none focus:ring-2 focus:ring-blue-400/50 ${statusSelectStyle} ${
              isLocked ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <option value="En cours">En cours</option>
            <option value="Terminé">Terminé</option>
            <option value="Validé">Validé</option>
          </select>
        </td>
        <td className="py-1 px-1.5 text-[13px] text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap border-r border-slate-200/75">
          {Number(entry.cu).toFixed(2)}
        </td>
        <td
          className="py-1 px-1.5 text-[13px] text-slate-800 whitespace-nowrap max-w-[105px] truncate border-r border-slate-200/75"
          title={entry.fabricType}
        >
          {entry.fabricType || '—'}
        </td>
        <td className="py-1 px-1.5 text-[13px] whitespace-nowrap border-r border-slate-200/75">
          {entry.url ? (
            <div className="inline-flex items-center gap-1">
              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-blue-700 hover:text-blue-900 hover:underline font-semibold"
              >
                <span>Lien</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => handleCopyUrl(entry.id, entry.url)}
                aria-label="Copier le lien"
                className="p-0.5 text-slate-500 hover:text-violet-700 hover:bg-violet-50 rounded-md cursor-pointer transition-colors"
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
        <td className="py-1 px-1.5 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onEditEntry(entry)}
              aria-label={`Modifier ${entry.style}`}
              className="p-1 text-blue-700 hover:text-white hover:bg-blue-600 rounded-lg transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateEntry(entry)}
              aria-label={`Dupliquer ${entry.style}`}
              title="Dupliquer cette ligne"
              className="p-1 text-violet-700 hover:text-white hover:bg-violet-600 rounded-lg transition-colors cursor-pointer"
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
                  className="px-1.5 py-0.5 text-[11px] font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 shadow-xs cursor-pointer"
                >
                  OK
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(entry.id)}
                  aria-label={`Supprimer ${entry.style}`}
                  className="p-1 text-rose-600 hover:text-white hover:bg-rose-600 rounded-lg transition-colors cursor-pointer"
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

  const renderTableHead = () => (
    <thead>
      <tr className="table-head-3d border-b border-blue-900 text-[11px] font-bold tracking-wide">
        <th className="py-1.5 px-1.5 whitespace-nowrap border-r border-blue-800/70">Date</th>
        <th className="py-1.5 px-1.5 whitespace-nowrap border-r border-blue-800/70">Saison</th>
        <th className="py-1.5 px-1.5 whitespace-nowrap border-r border-blue-800/70">Customer</th>
        <th className="py-1.5 px-1.5 whitespace-nowrap border-r border-blue-800/70">Lignée</th>
        <th className="py-1.5 px-1.5 whitespace-nowrap border-r border-blue-800/70">Style</th>
        <th className="py-1.5 px-1.5 whitespace-nowrap border-r border-blue-800/70">Type</th>
        <th className="py-1.5 px-1.5 whitespace-nowrap border-r border-blue-800/70">Statut</th>
        <th className="py-1.5 px-1.5 text-right whitespace-nowrap border-r border-blue-800/70">CU</th>
        <th className="py-1.5 px-1.5 whitespace-nowrap border-r border-blue-800/70">Fabric</th>
        <th className="py-1.5 px-1.5 whitespace-nowrap border-r border-blue-800/70">Lien</th>
        <th className="py-1.5 px-1.5 text-right whitespace-nowrap">Act.</th>
      </tr>
    </thead>
  );

  if (filteredEntries.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3 surface-3d">
        <Calendar className="w-8 h-8 text-blue-600 mx-auto" />
        <h3 className="text-sm font-bold text-[#0d2149]">
          {periodScope === 'current_week' && !isSearchExpandingArchives
            ? 'Aucune fiche enregistrée pour cette semaine'
            : 'Aucune fiche Costing ou Ordering ne correspond à vos filtres'}
        </h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          {periodScope === 'current_week' && !isSearchExpandingArchives
            ? 'Les Orderings des semaines précédentes sont classés dans Archives. Tapez un mot-clé dans Rechercher ou cliquez sur Arch. à gauche pour les consulter.'
            : 'Ajoutez une nouvelle entrée ou réinitialisez les filtres depuis le panneau de gauche.'}
        </p>
        <div className="flex items-center justify-center gap-2.5 pt-1">
          {hasFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="px-4 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl btn-3d-light cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          )}
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl btn-3d-electric cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Nouvelle entrée
          </button>
        </div>
      </div>
    );
  }

  if (groupMode === 'week') {
    return (
      <div className="space-y-3">
        {groupedByWeek.map(([weekStart, weekEntries], weekIdx) => {
          const isCurrentWeek = weekStart === currentWeekStartIso;
          const weekCostings = weekEntries.filter((e) => e.entryType === 'Costing').length;
          const weekOrderings = weekEntries.filter((e) => e.entryType === 'Ordering').length;
          const weekLinings = weekEntries.filter((e) => e.entryType === 'Lining').length;
          const weekContrasts = weekEntries.filter((e) => e.entryType === 'Contrast').length;
          const weekDone = weekEntries.filter(
            (e) => e.status === 'Terminé' || e.status === 'Validé'
          ).length;
          const headerBg = GROUP_HEADER_GRADIENTS[weekIdx % GROUP_HEADER_GRADIENTS.length];

          return (
            <section
              key={weekStart}
              className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden surface-3d"
            >
              <div
                className={`px-3.5 py-1.5 ${headerBg} border-b border-slate-200 flex flex-wrap items-center justify-between gap-2`}
              >
                <div className="flex items-center gap-2">
                  {isCurrentWeek ? (
                    <CalendarRange className="w-4 h-4 text-blue-700" />
                  ) : (
                    <Archive className="w-4 h-4 text-amber-700" />
                  )}
                  <span className="text-[13px] font-bold text-[#0d2149] font-mono-tabular">
                    {formatWeekRangeLabel(weekStart)}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    · {isCurrentWeek ? 'Semaine en cours' : 'Archive'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-800 tabular-nums font-medium">
                  <span>{weekEntries.length} fiche{weekEntries.length > 1 ? 's' : ''}</span>
                  <span aria-hidden="true">·</span>
                  <span className="px-2 py-0.5 rounded-lg bg-yellow-200/90 text-yellow-950 font-semibold border border-yellow-300/80">
                    {weekCostings} Costing
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-green-200/85 text-green-950 font-semibold border border-green-300/80">
                    {weekOrderings} Ordering
                  </span>
                  {weekLinings > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-cyan-300/85 text-cyan-950 font-semibold border border-cyan-400/70">
                      {weekLinings} Lining
                    </span>
                  )}
                  {weekContrasts > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-fuchsia-300/80 text-fuchsia-950 font-semibold border border-fuchsia-400/70">
                      {weekContrasts} Contrast
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 font-semibold border border-emerald-300">
                    {weekDone} fini(s)
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  {renderTableHead()}
                  <tbody>{weekEntries.map((entry, idx) => renderRow(entry, idx))}</tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  if (groupMode === 'day') {
    return (
      <div className="space-y-3">
        {groupedByDate.map(([dateKey, dayEntries], dayIdx) => {
          const dayCostings = dayEntries.filter((e) => e.entryType === 'Costing').length;
          const dayOrderings = dayEntries.filter((e) => e.entryType === 'Ordering').length;
          const dayLinings = dayEntries.filter((e) => e.entryType === 'Lining').length;
          const dayContrasts = dayEntries.filter((e) => e.entryType === 'Contrast').length;
          const dayDone = dayEntries.filter(
            (e) => e.status === 'Terminé' || e.status === 'Validé'
          ).length;
          const headerBg = GROUP_HEADER_GRADIENTS[dayIdx % GROUP_HEADER_GRADIENTS.length];

          return (
            <section
              key={dateKey}
              className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden surface-3d"
            >
              <div
                className={`px-3.5 py-1.5 ${headerBg} border-b border-slate-200 flex flex-wrap items-center justify-between gap-2`}
              >
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-700" />
                  <span className="text-[13px] font-bold text-[#0d2149] font-mono-tabular">
                    {formatShortDate(dateKey)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-800 tabular-nums font-medium">
                  <span>{dayEntries.length} fiche{dayEntries.length > 1 ? 's' : ''}</span>
                  <span aria-hidden="true">·</span>
                  <span className="px-2 py-0.5 rounded-lg bg-yellow-200/90 text-yellow-950 font-semibold border border-yellow-300/80">
                    {dayCostings} Costing
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-green-200/85 text-green-950 font-semibold border border-green-300/80">
                    {dayOrderings} Ordering
                  </span>
                  {dayLinings > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-cyan-300/85 text-cyan-950 font-semibold border border-cyan-400/70">
                      {dayLinings} Lining
                    </span>
                  )}
                  {dayContrasts > 0 && (
                    <span className="px-2 py-0.5 rounded-lg bg-fuchsia-300/80 text-fuchsia-950 font-semibold border border-fuchsia-400/70">
                      {dayContrasts} Contrast
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 font-semibold border border-emerald-300">
                    {dayDone} fini(s)
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  {renderTableHead()}
                  <tbody>{dayEntries.map((entry, idx) => renderRow(entry, idx))}</tbody>
                </table>
              </div>
            </section>
          );
        })}
      </div>
    );
  }

  return (
    <section className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden surface-3d">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          {renderTableHead()}
          <tbody>{filteredEntries.map((entry, idx) => renderRow(entry, idx))}</tbody>
        </table>
      </div>
    </section>
  );
};

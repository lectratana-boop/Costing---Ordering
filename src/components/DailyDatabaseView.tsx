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
  'bg-gradient-to-r from-sky-100/90 via-blue-50/80 to-indigo-100/80',
  'bg-gradient-to-r from-emerald-100/85 via-teal-50/80 to-cyan-100/80',
  'bg-gradient-to-r from-violet-100/85 via-purple-50/80 to-fuchsia-100/75',
  'bg-gradient-to-r from-amber-100/85 via-orange-50/80 to-rose-100/75',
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

    const rowBgOptions = [
      'bg-white',
      'bg-sky-50/45',
      'bg-emerald-50/35',
      'bg-violet-50/35',
    ];
    const rowTint = rowBgOptions[idx % rowBgOptions.length];

    const statusSelectStyle =
      entry.status === 'Validé'
        ? 'bg-emerald-100/85 text-emerald-900 border-emerald-300'
        : entry.status === 'Terminé'
        ? 'bg-sky-100/85 text-sky-900 border-sky-300'
        : 'bg-amber-100/85 text-amber-900 border-amber-300';

    return (
      <tr
        key={entry.id}
        className={`${rowTint} border-b border-slate-300 hover:bg-indigo-50/80 transition-colors leading-none`}
      >
        <td className="py-0.5 px-1.5 font-mono-tabular text-[13px] font-medium text-slate-800 whitespace-nowrap border-r border-slate-200">
          <span>{formatCompactDate(entry.date)}</span>
          {isArchived && (
            <span className="ml-1 text-[10px] font-sans font-semibold text-amber-800">
              · Arch.
            </span>
          )}
        </td>
        <td className="py-0.5 px-1.5 text-[13px] font-semibold text-indigo-900 whitespace-nowrap border-r border-slate-200 bg-indigo-50/35">
          {entry.season}
        </td>
        <td
          className="py-0.5 px-1.5 text-[13px] font-semibold text-slate-900 whitespace-nowrap max-w-[135px] truncate border-r border-slate-200"
          title={entry.customer}
        >
          {entry.customer}
        </td>
        <td
          className="py-0.5 px-1.5 text-[12px] text-slate-600 whitespace-nowrap max-w-[135px] truncate border-r border-slate-200"
          title={[entry.salesExecutive, entry.merchandisingManager, entry.factory, entry.merchandiser].filter(Boolean).join(' · ')}
        >
          {lineageParts.join(' · ') || '—'}
        </td>
        <td
          className="py-0.5 px-1.5 text-[13px] font-semibold text-slate-900 whitespace-nowrap max-w-[125px] truncate border-r border-slate-200"
          title={entry.style}
        >
          {entry.style}
        </td>
        <td
          className={`py-0.5 px-1.5 text-[13px] whitespace-nowrap border-r border-slate-300 font-bold ${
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
        <td className="py-0.5 px-1 text-[12px] whitespace-nowrap border-r border-slate-200">
          <select
            aria-label={`Statut pour ${entry.style}`}
            disabled={isLocked}
            value={entry.status}
            onChange={(e) => onUpdateStatus(entry, e.target.value as EntryStatus)}
            className={`text-[12px] font-medium border rounded px-1 py-0 leading-tight focus:outline-none focus:ring-1 focus:ring-slate-900/20 ${statusSelectStyle} ${
              isLocked ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            <option value="En cours">En cours</option>
            <option value="Terminé">Terminé</option>
            <option value="Validé">Validé</option>
          </select>
        </td>
        <td className="py-0.5 px-1.5 text-[13px] text-right font-mono-tabular font-semibold text-slate-900 whitespace-nowrap border-r border-slate-200 bg-amber-50/45">
          {Number(entry.cu).toFixed(2)}
        </td>
        <td
          className="py-0.5 px-1.5 text-[13px] text-slate-800 whitespace-nowrap max-w-[105px] truncate border-r border-slate-200"
          title={entry.fabricType}
        >
          {entry.fabricType || '—'}
        </td>
        <td className="py-0.5 px-1.5 text-[13px] whitespace-nowrap border-r border-slate-200">
          {entry.url ? (
            <div className="inline-flex items-center gap-1">
              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-blue-700 hover:underline font-medium"
              >
                <span>Lien</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <button
                type="button"
                onClick={() => handleCopyUrl(entry.id, entry.url)}
                aria-label="Copier le lien"
                className="p-0.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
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
        <td className="py-0.5 px-1 text-right whitespace-nowrap">
          <div className="inline-flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => onEditEntry(entry)}
              aria-label={`Modifier ${entry.style}`}
              className="p-0.5 text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-300 rounded transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDuplicateEntry(entry)}
              aria-label={`Dupliquer ${entry.style}`}
              title="Dupliquer cette ligne"
              className="p-0.5 text-slate-600 hover:text-slate-900 hover:bg-white border border-transparent hover:border-slate-300 rounded transition-colors cursor-pointer"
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
                  className="px-1 py-0 text-[11px] font-medium text-white bg-red-600 rounded hover:bg-red-700 cursor-pointer"
                >
                  OK
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(entry.id)}
                  aria-label={`Supprimer ${entry.style}`}
                  className="p-0.5 text-slate-600 hover:text-red-700 hover:bg-rose-50 border border-transparent hover:border-rose-200 rounded transition-colors cursor-pointer"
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

  const renderTableHead = (bgClass = 'bg-slate-100/95') => (
    <thead>
      <tr className={`border-b-2 border-slate-300 text-[11px] font-bold text-slate-700 ${bgClass}`}>
        <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Date</th>
        <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Saison</th>
        <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Customer</th>
        <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Lignée</th>
        <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Style</th>
        <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Type</th>
        <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Statut</th>
        <th className="py-1 px-1.5 text-right whitespace-nowrap border-r border-slate-200">CU</th>
        <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Fabric</th>
        <th className="py-1 px-1.5 whitespace-nowrap border-r border-slate-200">Lien</th>
        <th className="py-1 px-1.5 text-right whitespace-nowrap">Act.</th>
      </tr>
    </thead>
  );

  if (filteredEntries.length === 0) {
    return (
      <div className="bg-white border border-slate-300 rounded-xl p-8 text-center space-y-3 surface-3d">
        <Calendar className="w-7 h-7 text-slate-400 mx-auto" />
        <h3 className="text-sm font-semibold text-slate-900">
          {periodScope === 'current_week' && !isSearchExpandingArchives
            ? 'Aucune fiche enregistrée pour cette semaine'
            : 'Aucune fiche Costing ou Ordering ne correspond à vos filtres'}
        </h3>
        <p className="text-xs text-slate-600 max-w-md mx-auto">
          {periodScope === 'current_week' && !isSearchExpandingArchives
            ? 'Les Orderings des semaines précédentes sont classés dans Archives. Tapez un mot-clé dans Rechercher ou cliquez sur Arch. à gauche pour les consulter.'
            : 'Ajoutez une nouvelle entrée ou réinitialisez les filtres depuis le panneau de gauche.'}
        </p>
        <div className="flex items-center justify-center gap-2 pt-1">
          {hasFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg btn-3d-light cursor-pointer"
            >
              Réinitialiser les filtres
            </button>
          )}
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 btn-3d cursor-pointer"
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
      <div className="space-y-2.5">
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
              className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d-sm"
            >
              <div
                className={`px-3 py-1 ${headerBg} border-b border-slate-300 flex flex-wrap items-center justify-between gap-2`}
              >
                <div className="flex items-center gap-2">
                  {isCurrentWeek ? (
                    <CalendarRange className="w-3.5 h-3.5 text-indigo-800" />
                  ) : (
                    <Archive className="w-3.5 h-3.5 text-amber-800" />
                  )}
                  <span className="text-[13px] font-bold text-slate-900 font-mono-tabular">
                    {formatWeekRangeLabel(weekStart)}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    · {isCurrentWeek ? 'Semaine en cours' : 'Archive'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-800 tabular-nums font-medium">
                  <span>{weekEntries.length} fiche{weekEntries.length > 1 ? 's' : ''}</span>
                  <span aria-hidden="true">·</span>
                  <span className="px-1.5 py-0.5 rounded bg-yellow-200/90 text-yellow-950 font-semibold">
                    {weekCostings} Costing
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-green-200/85 text-green-950 font-semibold">
                    {weekOrderings} Ordering
                  </span>
                  {weekLinings > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-300/85 text-cyan-950 font-semibold">
                      {weekLinings} Lining
                    </span>
                  )}
                  {weekContrasts > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-fuchsia-300/80 text-fuchsia-950 font-semibold">
                      {weekContrasts} Contrast
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-900 font-semibold">{weekDone} fini(s)</span>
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
      <div className="space-y-2.5">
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
              className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d-sm"
            >
              <div
                className={`px-3 py-1 ${headerBg} border-b border-slate-300 flex flex-wrap items-center justify-between gap-2`}
              >
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-slate-800" />
                  <span className="text-[13px] font-bold text-slate-900 font-mono-tabular">
                    {formatShortDate(dateKey)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-800 tabular-nums font-medium">
                  <span>{dayEntries.length} fiche{dayEntries.length > 1 ? 's' : ''}</span>
                  <span aria-hidden="true">·</span>
                  <span className="px-1.5 py-0.5 rounded bg-yellow-200/90 text-yellow-950 font-semibold">
                    {dayCostings} Costing
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-green-200/85 text-green-950 font-semibold">
                    {dayOrderings} Ordering
                  </span>
                  {dayLinings > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-cyan-300/85 text-cyan-950 font-semibold">
                      {dayLinings} Lining
                    </span>
                  )}
                  {dayContrasts > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-fuchsia-300/80 text-fuchsia-950 font-semibold">
                      {dayContrasts} Contrast
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-900 font-semibold">{dayDone} fini(s)</span>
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
    <section className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          {renderTableHead('bg-gradient-to-r from-sky-100/80 via-indigo-50/80 to-emerald-100/70')}
          <tbody>{filteredEntries.map((entry, idx) => renderRow(entry, idx))}</tbody>
        </table>
      </div>
    </section>
  );
};

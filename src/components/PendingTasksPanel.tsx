import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit2,
  Maximize2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  EntryType,
  FIELD_LIMITS,
  OrgNode,
  PatternTechStatus,
  PendingTask,
  PendingTaskStatus,
} from '../types/costOrd';
import { formatCompactDate, normalizeText } from '../data/orgHierarchySeed';

export interface PendingTaskPayload {
  date: string;
  season: string;
  entryType: EntryType;
  customer: string;
  style: string;
  merchandiser: string;
  patternTechStatus: PatternTechStatus;
  quantity: number;
  status: PendingTaskStatus;
}

interface PendingTasksPanelProps {
  tasks: PendingTask[];
  customerSuggestions: string[];
  seasonSuggestions: string[];
  merchSuggestions: string[];
  orgNodes: OrgNode[];
  onAddTask: (payload: PendingTaskPayload) => Promise<void>;
  onUpdateTask: (taskId: string, payload: PendingTaskPayload) => Promise<void>;
  onToggleStatus: (task: PendingTask) => Promise<void>;
  onDeleteTask: (task: PendingTask) => Promise<void>;
  onOpenLinkedEntry?: (task: PendingTask) => void;
}

const PASTEL_ROW_CLASSES = [
  'bg-white',
  'bg-sky-50/85',
  'bg-pink-50/80',
  'bg-violet-50/85',
];

const CATEGORY_ACTIVE_STYLES: Record<EntryType, string> = {
  Costing: 'bg-yellow-300 text-yellow-950 border border-yellow-500 shadow-xs',
  Ordering: 'bg-green-200 text-green-950 border border-green-500 shadow-xs',
  Lining: 'bg-cyan-300 text-cyan-950 border border-cyan-500 shadow-xs',
  Contrast: 'bg-fuchsia-300 text-fuchsia-950 border border-fuchsia-500 shadow-xs',
};

const CATEGORY_BADGE_STYLES: Record<EntryType, string> = {
  Costing: 'bg-yellow-200/95 text-yellow-950 border-yellow-400',
  Ordering: 'bg-green-200/90 text-green-950 border-green-400',
  Lining: 'bg-cyan-300/90 text-cyan-950 border-cyan-500',
  Contrast: 'bg-fuchsia-300/85 text-fuchsia-950 border-fuchsia-400',
};

export const PendingTasksPanel: React.FC<PendingTasksPanelProps> = ({
  tasks,
  customerSuggestions,
  seasonSuggestions,
  merchSuggestions,
  orgNodes,
  onAddTask,
  onUpdateTask,
  onToggleStatus,
  onDeleteTask,
  onOpenLinkedEntry,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [date, setDate] = useState(todayIso);
  const [season, setSeason] = useState('SS27');
  const [entryType, setEntryType] = useState<EntryType>('Costing');
  const [customer, setCustomer] = useState('');
  const [style, setStyle] = useState('');
  const [merchandiser, setMerchandiser] = useState('');
  const [merchAutoFilled, setMerchAutoFilled] = useState(false);
  const [patternTechStatus, setPatternTechStatus] = useState<PatternTechStatus | ''>('');
  const [quantity, setQuantity] = useState('1');
  const [status, setStatus] = useState<PendingTaskStatus>('En cours');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PendingTaskStatus>('ALL');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDate, setEditDate] = useState(todayIso);
  const [editSeason, setEditSeason] = useState('SS27');
  const [editEntryType, setEditEntryType] = useState<EntryType>('Costing');
  const [editCustomer, setEditCustomer] = useState('');
  const [editStyle, setEditStyle] = useState('');
  const [editMerchandiser, setEditMerchandiser] = useState('');
  const [editPatternTechStatus, setEditPatternTechStatus] = useState<PatternTechStatus | ''>('');
  const [editQuantity, setEditQuantity] = useState('1');
  const [editStatus, setEditStatus] = useState<PendingTaskStatus>('En cours');
  const [editError, setEditError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const inProgress = tasks.filter((t) => t.status === 'En cours').length;
    const completed = tasks.filter((t) => t.status === 'Terminé').length;
    const totalQty = tasks.reduce((acc, t) => acc + (Number(t.quantity) || 0), 0);
    return { inProgress, completed, totalQty };
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter === 'ALL') return true;
      return t.status === statusFilter;
    });
  }, [tasks, statusFilter]);

  const findMerchForCustomer = (custName: string): string => {
    const norm = normalizeText(custName);
    if (!norm) return '';
    const exactMatches = orgNodes.filter((n) => normalizeText(n.customer) === norm);
    if (exactMatches.length > 0 && exactMatches[0].merchandiser) {
      return exactMatches[0].merchandiser;
    }
    return '';
  };

  const handleCustomerInputChange = (val: string) => {
    setCustomer(val);
    const matchedMerch = findMerchForCustomer(val);
    if (matchedMerch && (!merchandiser.trim() || merchAutoFilled)) {
      setMerchandiser(matchedMerch);
      setMerchAutoFilled(true);
    }
  };

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanSeason = season.trim().slice(0, FIELD_LIMITS.season);
    const cleanCustomer = customer.trim().slice(0, FIELD_LIMITS.customer);
    const cleanStyle = style.trim().slice(0, FIELD_LIMITS.style);
    const cleanMerch = merchandiser.trim().slice(0, FIELD_LIMITS.merchandiser);
    const parsedQty = quantity.trim() === '' ? 0 : Number(quantity.replace(',', '.'));

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setErrorMsg('Date valide requise.');
      return;
    }
    if (!cleanSeason) {
      setErrorMsg('Saison requise.');
      return;
    }
    if (!cleanCustomer) {
      setErrorMsg('Customer requis.');
      return;
    }
    if (!cleanStyle) {
      setErrorMsg('Style requis.');
      return;
    }
    if (patternTechStatus !== 'Done' && patternTechStatus !== 'Not Done') {
      setErrorMsg('Sélectionnez Pattern Tech (Done ou Not Done).');
      return;
    }
    if (Number.isNaN(parsedQty) || parsedQty < 0 || parsedQty > 1000000) {
      setErrorMsg('Nombre invalide.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddTask({
        date,
        season: cleanSeason,
        entryType,
        customer: cleanCustomer,
        style: cleanStyle,
        merchandiser: cleanMerch,
        patternTechStatus,
        quantity: parsedQty,
        status,
      });
      setCustomer('');
      setStyle('');
      setMerchandiser('');
      setMerchAutoFilled(false);
      setPatternTechStatus('');
      setQuantity('1');
      setStatus('En cours');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’ajout.');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (task: PendingTask) => {
    setConfirmDeleteId(null);
    setEditError('');
    setEditingId(task.id);
    setEditDate(task.date || todayIso);
    setEditSeason(task.season || 'SS27');
    setEditEntryType(task.entryType || 'Costing');
    setEditCustomer(task.customer);
    setEditStyle(task.style);
    setEditMerchandiser(task.merchandiser || '');
    setEditPatternTechStatus(task.patternTechStatus || '');
    setEditQuantity(String(task.quantity ?? 0));
    setEditStatus(task.status);
  };

  const saveEdit = async (taskId: string) => {
    setEditError('');
    const cleanSeason = editSeason.trim().slice(0, FIELD_LIMITS.season);
    const cleanCustomer = editCustomer.trim().slice(0, FIELD_LIMITS.customer);
    const cleanStyle = editStyle.trim().slice(0, FIELD_LIMITS.style);
    const cleanMerch = editMerchandiser.trim().slice(0, FIELD_LIMITS.merchandiser);
    const parsedQty = editQuantity.trim() === '' ? 0 : Number(editQuantity.replace(',', '.'));

    if (!editDate || !/^\d{4}-\d{2}-\d{2}$/.test(editDate)) {
      setEditError('Date invalide.');
      return;
    }
    if (!cleanSeason || !cleanCustomer || !cleanStyle || Number.isNaN(parsedQty) || parsedQty < 0) {
      setEditError('Champs requis manquants.');
      return;
    }
    if (editPatternTechStatus !== 'Done' && editPatternTechStatus !== 'Not Done') {
      setEditError('Sélectionnez Pattern Tech.');
      return;
    }

    await onUpdateTask(taskId, {
      date: editDate,
      season: cleanSeason,
      entryType: editEntryType,
      customer: cleanCustomer,
      style: cleanStyle,
      merchandiser: cleanMerch,
      patternTechStatus: editPatternTechStatus,
      quantity: parsedQty,
      status: editStatus,
    });
    setEditingId(null);
  };

  return (
    <aside
      aria-label="Tâches Pending"
      className="w-full lg:w-[315px] xl:w-[340px] shrink-0 lg:sticky lg:top-[72px] bg-white border border-slate-200/90 rounded-2xl overflow-hidden surface-3d flex flex-col"
    >
      {/* Dark-Blue 3D Header */}
      <div className="px-3 py-2.5 border-b border-blue-900 table-head-3d flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <ClipboardList className="w-3.5 h-3.5 text-sky-300 shrink-0" />
          <h2 className="text-xs font-bold text-white truncate">Tâches Pending</h2>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-semibold font-mono-tabular shrink-0">
          <span className="text-amber-300">{stats.inProgress} en cours</span>
          <span className="text-blue-300">·</span>
          <span className="text-emerald-300">{stats.completed} fini</span>
        </div>
      </div>

      {/* Quick Insert Form */}
      <form
        onSubmit={handleSubmitNew}
        className="p-2.5 border-b border-slate-200 bg-gradient-to-b from-slate-50/90 to-blue-50/40 space-y-1.5"
      >
        {/* Date & Saison */}
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Date *
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-[22px] px-1.5 py-0 text-[10px] font-mono-tabular border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Saison *
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.season}
              list="pending-season-list"
              placeholder="SS27..."
              value={season}
              onChange={(e) => setSeason(e.target.value)}
              className="w-full h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* Catégorie */}
        <div>
          <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
            Catégorie *
          </label>
          <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-slate-200/75 rounded-lg h-[22px]">
            {(['Costing', 'Ordering', 'Lining', 'Contrast'] as EntryType[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setEntryType(cat)}
                className={`text-[9.5px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap leading-none px-0.5 ${
                  entryType === cat
                    ? CATEGORY_ACTIVE_STYLES[cat]
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Customer & Style */}
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Customer *
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.customer}
              list="pending-customer-list"
              placeholder="Client..."
              value={customer}
              onChange={(e) => handleCustomerInputChange(e.target.value)}
              className="w-full h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>
          <div>
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Style *
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.style}
              placeholder="Style..."
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* Merch & Pattern Tech (Done / Not Done) */}
        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Merch
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.merchandiser}
              list="pending-merch-list"
              placeholder="Merchandiser..."
              value={merchandiser}
              onChange={(e) => {
                setMerchandiser(e.target.value);
                setMerchAutoFilled(false);
              }}
              className="w-full h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Pattern Tech <span className="text-rose-600">*</span>
            </label>
            <div
              className={`grid grid-cols-2 gap-0.5 p-0.5 rounded-lg h-[22px] border ${
                patternTechStatus === ''
                  ? 'bg-amber-50 border-amber-300'
                  : 'bg-slate-200/80 border-transparent'
              }`}
            >
              {(['Done', 'Not Done'] as PatternTechStatus[]).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => {
                    setPatternTechStatus(pt);
                    if (errorMsg.includes('Pattern Tech')) setErrorMsg('');
                  }}
                  className={`text-[9.5px] font-bold rounded-md transition-colors cursor-pointer whitespace-nowrap leading-none ${
                    patternTechStatus === pt
                      ? pt === 'Done'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pt}
                </button>
              ))}
            </div>
          </div>
        </div>

        <datalist id="pending-customer-list">
          {customerSuggestions.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <datalist id="pending-season-list">
          {seasonSuggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
        <datalist id="pending-merch-list">
          {merchSuggestions.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>

        {/* Nombre + Statut + Submit */}
        <div className="flex items-end gap-1.5">
          <div className="w-14 shrink-0">
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Nombre
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full h-[22px] px-1.5 py-0 text-[11px] font-mono-tabular border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex-1 min-w-0">
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Statut
            </label>
            <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-slate-200/80 rounded-lg h-[22px]">
              {(['En cours', 'Terminé'] as PendingTaskStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`text-[10px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap leading-none ${
                    status === st
                      ? st === 'Terminé'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-amber-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            title="Ajouter la tâche pending"
            aria-label="Ajouter la tâche pending"
            className="h-[22px] px-2.5 shrink-0 inline-flex items-center gap-0.5 text-[10px] font-semibold rounded-lg btn-3d-electric disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>OK</span>
          </button>
        </div>

        {errorMsg && <div className="text-[10px] text-rose-700 font-semibold">{errorMsg}</div>}
      </form>

      {/* Filter Bar + Total Quantity */}
      <div className="px-2.5 py-1.5 border-b border-slate-200 bg-white flex items-center justify-between gap-1.5">
        <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-slate-100 border border-slate-200 rounded-xl text-[10px]">
          {(['ALL', 'En cours', 'Terminé'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`px-1.5 py-0.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap transition-all ${
                statusFilter === f
                  ? 'bg-[#0d2149] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f === 'ALL' ? `Tous (${tasks.length})` : f}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-mono-tabular font-bold text-[#0d2149] whitespace-nowrap">
          Tot: {stats.totalQty}
        </span>
      </div>

      {/* Scrollable Tasks List */}
      <div className="overflow-y-auto max-h-[340px] lg:max-h-[calc(100vh-345px)] divide-y divide-slate-200/90 bg-white">
        {visibleTasks.length === 0 ? (
          <div className="p-4 text-center text-[11px] text-slate-500">
            Aucune tâche pending pour ce filtre.
          </div>
        ) : (
          visibleTasks.map((task, idx) => {
            const isEditing = editingId === task.id;
            const isDone = task.status === 'Terminé';
            const rowClass = PASTEL_ROW_CLASSES[idx % PASTEL_ROW_CLASSES.length];
            const taskCategory: EntryType = task.entryType || 'Costing';
            const ptStatus = task.patternTechStatus;

            if (isEditing) {
              return (
                <div key={task.id} className="p-2 bg-amber-50/85 space-y-1.5">
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="h-[22px] px-1 text-[10px] font-mono-tabular border border-amber-300 rounded-lg bg-white text-slate-900"
                    />
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.season}
                      list="pending-season-list"
                      placeholder="Saison"
                      value={editSeason}
                      onChange={(e) => setEditSeason(e.target.value)}
                      className="h-[22px] px-1.5 text-[11px] border border-amber-300 rounded-lg bg-white text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-0.5 p-0.5 bg-white border border-amber-300 rounded-lg h-[22px]">
                    {(['Costing', 'Ordering', 'Lining', 'Contrast'] as EntryType[]).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setEditEntryType(cat)}
                        className={`text-[9px] font-bold rounded-md cursor-pointer leading-none ${
                          editEntryType === cat
                            ? CATEGORY_ACTIVE_STYLES[cat]
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.customer}
                      list="pending-customer-list"
                      placeholder="Customer"
                      value={editCustomer}
                      onChange={(e) => {
                        setEditCustomer(e.target.value);
                        const m = findMerchForCustomer(e.target.value);
                        if (m && !editMerchandiser.trim()) setEditMerchandiser(m);
                      }}
                      className="h-[22px] px-1.5 text-[11px] border border-amber-300 rounded-lg bg-white text-slate-900"
                    />
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.style}
                      placeholder="Style"
                      value={editStyle}
                      onChange={(e) => setEditStyle(e.target.value)}
                      className="h-[22px] px-1.5 text-[11px] border border-amber-300 rounded-lg bg-white text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.merchandiser}
                      list="pending-merch-list"
                      placeholder="Merch"
                      value={editMerchandiser}
                      onChange={(e) => setEditMerchandiser(e.target.value)}
                      className="h-[22px] px-1.5 text-[11px] border border-amber-300 rounded-lg bg-white text-slate-900"
                    />
                    <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-white border border-amber-300 rounded-lg h-[22px]">
                      {(['Done', 'Not Done'] as PatternTechStatus[]).map((pt) => (
                        <button
                          key={pt}
                          type="button"
                          onClick={() => setEditPatternTechStatus(pt)}
                          className={`text-[9px] font-bold rounded-md cursor-pointer leading-none ${
                            editPatternTechStatus === pt
                              ? pt === 'Done'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-600 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {pt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={editQuantity}
                      onChange={(e) => setEditQuantity(e.target.value)}
                      className="w-12 h-[22px] px-1.5 text-[11px] font-mono-tabular border border-amber-300 rounded-lg bg-white text-slate-900"
                    />
                    <select
                      aria-label="Statut tâche"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as PendingTaskStatus)}
                      className="flex-1 h-[22px] px-1 text-[10px] border border-amber-300 rounded-lg bg-white text-slate-900"
                    >
                      <option value="En cours">En cours</option>
                      <option value="Terminé">Terminé</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => saveEdit(task.id)}
                      aria-label="Enregistrer"
                      className="h-[22px] px-1.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Annuler"
                      className="h-[22px] px-1.5 bg-white border border-slate-300 text-slate-600 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  {editError && <div className="text-[10px] text-rose-700 font-semibold">{editError}</div>}
                </div>
              );
            }

            return (
              <div
                key={task.id}
                className={`px-2.5 py-2 space-y-1 transition-colors hover:bg-blue-100/70 ${rowClass}`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-1">
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border leading-none shrink-0 ${CATEGORY_BADGE_STYLES[taskCategory]}`}
                      >
                        {taskCategory}
                      </span>
                      <span
                        className={`text-[11px] font-semibold truncate ${
                          isDone ? 'line-through text-slate-500' : 'text-slate-900'
                        }`}
                        title={task.customer}
                      >
                        {task.customer}
                      </span>
                      <span className="text-[9.5px] font-mono-tabular font-bold px-1 py-0 bg-blue-100/85 border border-blue-300 text-blue-950 rounded shrink-0">
                        ×{task.quantity}
                      </span>
                    </div>

                    <div
                      className={`text-[10.5px] font-medium truncate mt-0.5 ${
                        isDone ? 'text-slate-400' : 'text-slate-700'
                      }`}
                      title={task.style}
                    >
                      {task.style}
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(task)}
                      title={isDone ? 'Marquer En cours' : 'Marquer Terminé (ajoute au suivi + zoom)'}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9.5px] font-semibold rounded-lg border cursor-pointer transition-colors ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-400 hover:bg-emerald-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_0_0_#6ee7b7]'
                          : 'bg-amber-100 text-amber-900 border-amber-400 hover:bg-amber-200 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_1px_0_0_#fcd34d]'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                      ) : (
                        <Clock className="w-2.5 h-2.5 shrink-0" />
                      )}
                      <span>{task.status}</span>
                    </button>

                    {isDone && onOpenLinkedEntry && (
                      <button
                        type="button"
                        onClick={() => onOpenLinkedEntry(task)}
                        title="Ouvrir en grand zoom pour compléter (CU, Fabric, Lien...)"
                        aria-label={`Ouvrir zoom pour ${task.style}`}
                        className="p-1 text-emerald-700 hover:text-white hover:bg-emerald-600 rounded-lg cursor-pointer transition-colors"
                      >
                        <Maximize2 className="w-3 h-3" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => startEdit(task)}
                      aria-label={`Modifier ${task.style}`}
                      className="p-1 text-blue-700 hover:text-white hover:bg-blue-600 rounded-lg cursor-pointer transition-colors"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>

                    {confirmDeleteId === task.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteTask(task);
                          setConfirmDeleteId(null);
                        }}
                        className="px-1.5 py-0.5 text-[10px] font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 cursor-pointer"
                      >
                        OK
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(task.id)}
                        aria-label={`Supprimer ${task.style}`}
                        className="p-1 text-rose-600 hover:text-white hover:bg-rose-600 rounded-lg cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Metadata Strip: Date · Saison · Merch · Pattern Tech */}
                <div className="flex items-center flex-wrap gap-1 text-[9.5px] text-slate-600">
                  {task.date && (
                    <span className="font-mono-tabular font-medium text-slate-700">
                      {formatCompactDate(task.date)}
                    </span>
                  )}
                  {task.season && (
                    <span className="px-1 py-0 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded font-semibold">
                      {task.season}
                    </span>
                  )}
                  {task.merchandiser && (
                    <span className="truncate max-w-[110px]" title={`Merch: ${task.merchandiser}`}>
                      Merch: <strong className="text-slate-800">{task.merchandiser}</strong>
                    </span>
                  )}
                  {ptStatus && (
                    <span
                      className={`px-1.5 py-0 rounded border font-semibold ${
                        ptStatus === 'Done'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-rose-50 border-rose-300 text-rose-800'
                      }`}
                    >
                      Pattern: {ptStatus}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};

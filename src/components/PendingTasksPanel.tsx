import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Edit2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { FIELD_LIMITS, PendingTask, PendingTaskStatus } from '../types/costOrd';

interface PendingTasksPanelProps {
  tasks: PendingTask[];
  customerSuggestions: string[];
  onAddTask: (payload: {
    customer: string;
    style: string;
    quantity: number;
    status: PendingTaskStatus;
  }) => Promise<void>;
  onUpdateTask: (
    taskId: string,
    payload: {
      customer: string;
      style: string;
      quantity: number;
      status: PendingTaskStatus;
    }
  ) => Promise<void>;
  onToggleStatus: (task: PendingTask) => Promise<void>;
  onDeleteTask: (task: PendingTask) => Promise<void>;
}

export const PendingTasksPanel: React.FC<PendingTasksPanelProps> = ({
  tasks,
  customerSuggestions,
  onAddTask,
  onUpdateTask,
  onToggleStatus,
  onDeleteTask,
}) => {
  const [customer, setCustomer] = useState('');
  const [style, setStyle] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [status, setStatus] = useState<PendingTaskStatus>('En cours');
  const [statusFilter, setStatusFilter] = useState<'ALL' | PendingTaskStatus>('ALL');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCustomer, setEditCustomer] = useState('');
  const [editStyle, setEditStyle] = useState('');
  const [editQuantity, setEditQuantity] = useState('1');
  const [editStatus, setEditStatus] = useState<PendingTaskStatus>('En cours');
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

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanCustomer = customer.trim().slice(0, FIELD_LIMITS.customer);
    const cleanStyle = style.trim().slice(0, FIELD_LIMITS.style);
    const parsedQty = quantity.trim() === '' ? 0 : Number(quantity.replace(',', '.'));

    if (!cleanCustomer) {
      setErrorMsg('Customer requis.');
      return;
    }
    if (!cleanStyle) {
      setErrorMsg('Style requis.');
      return;
    }
    if (Number.isNaN(parsedQty) || parsedQty < 0 || parsedQty > 1000000) {
      setErrorMsg('Nombre invalide.');
      return;
    }

    setSubmitting(true);
    try {
      await onAddTask({
        customer: cleanCustomer,
        style: cleanStyle,
        quantity: parsedQty,
        status,
      });
      setCustomer('');
      setStyle('');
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
    setEditingId(task.id);
    setEditCustomer(task.customer);
    setEditStyle(task.style);
    setEditQuantity(String(task.quantity ?? 0));
    setEditStatus(task.status);
  };

  const saveEdit = async (taskId: string) => {
    const cleanCustomer = editCustomer.trim().slice(0, FIELD_LIMITS.customer);
    const cleanStyle = editStyle.trim().slice(0, FIELD_LIMITS.style);
    const parsedQty = editQuantity.trim() === '' ? 0 : Number(editQuantity.replace(',', '.'));
    if (!cleanCustomer || !cleanStyle || Number.isNaN(parsedQty) || parsedQty < 0) return;

    await onUpdateTask(taskId, {
      customer: cleanCustomer,
      style: cleanStyle,
      quantity: parsedQty,
      status: editStatus,
    });
    setEditingId(null);
  };

  return (
    <aside
      aria-label="Tâches Pending"
      className="w-full lg:w-[275px] xl:w-[295px] shrink-0 lg:sticky lg:top-[56px] bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d-sm flex flex-col"
    >
      {/* Card Header */}
      <div className="px-2.5 py-2 border-b border-slate-300 bg-gradient-to-r from-amber-100/80 via-sky-50/75 to-indigo-100/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <ClipboardList className="w-3.5 h-3.5 text-indigo-800 shrink-0" />
          <h2 className="text-xs font-bold text-slate-900 truncate">Tâches Pending</h2>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] font-semibold font-mono-tabular shrink-0">
          <span className="text-amber-900">{stats.inProgress} en cours</span>
          <span className="text-slate-400">·</span>
          <span className="text-emerald-800">{stats.completed} fini</span>
        </div>
      </div>

      {/* Quick Insert Form */}
      <form
        onSubmit={handleSubmitNew}
        className="p-2 border-b border-slate-200 bg-slate-50/70 space-y-1.5"
      >
        <div className="grid grid-cols-2 gap-1">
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
              onChange={(e) => setCustomer(e.target.value)}
              className="w-full h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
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
              className="w-full h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
            />
          </div>
        </div>

        <datalist id="pending-customer-list">
          {customerSuggestions.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>

        <div className="flex items-end gap-1">
          <div className="w-16 shrink-0">
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Nombre
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-full h-[22px] px-1.5 py-0 text-[11px] font-mono-tabular border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
            />
          </div>

          <div className="flex-1 min-w-0">
            <label className="block text-[9px] font-semibold text-slate-600 mb-0.5 leading-none">
              Statut
            </label>
            <div className="grid grid-cols-2 gap-0.5 p-0.5 bg-slate-200/75 rounded h-[22px]">
              {(['En cours', 'Terminé'] as PendingTaskStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatus(st)}
                  className={`text-[10px] font-semibold rounded transition-colors cursor-pointer whitespace-nowrap leading-none ${
                    status === st
                      ? 'bg-white text-slate-900 shadow-xs'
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
            className="h-[22px] px-2 shrink-0 inline-flex items-center gap-0.5 text-[10px] font-semibold text-white bg-indigo-700 hover:bg-indigo-800 rounded disabled:opacity-50 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>OK</span>
          </button>
        </div>

        {errorMsg && <div className="text-[10px] text-rose-700 font-medium">{errorMsg}</div>}
      </form>

      {/* Filter Bar + Total Quantity */}
      <div className="px-2 py-1 border-b border-slate-200 bg-white flex items-center justify-between gap-1.5">
        <div className="grid grid-cols-3 gap-0.5 p-0.5 bg-slate-100 rounded text-[10px]">
          {(['ALL', 'En cours', 'Terminé'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`px-1.5 py-0.5 rounded font-medium cursor-pointer whitespace-nowrap ${
                statusFilter === f
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f === 'ALL' ? `Tous (${tasks.length})` : f}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-mono-tabular font-semibold text-slate-700 whitespace-nowrap">
          Tot: {stats.totalQty}
        </span>
      </div>

      {/* Scrollable Tasks List */}
      <div className="overflow-y-auto max-h-[340px] lg:max-h-[calc(100vh-275px)] divide-y divide-slate-200 bg-white">
        {visibleTasks.length === 0 ? (
          <div className="p-4 text-center text-[11px] text-slate-500">
            Aucune tâche pending pour ce filtre.
          </div>
        ) : (
          visibleTasks.map((task, idx) => {
            const isEditing = editingId === task.id;
            const isDone = task.status === 'Terminé';

            if (isEditing) {
              return (
                <div key={task.id} className="p-2 bg-amber-50/70 space-y-1">
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.customer}
                      list="pending-customer-list"
                      value={editCustomer}
                      onChange={(e) => setEditCustomer(e.target.value)}
                      className="h-[22px] px-1.5 text-[11px] border border-amber-300 rounded bg-white text-slate-900"
                    />
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.style}
                      value={editStyle}
                      onChange={(e) => setEditStyle(e.target.value)}
                      className="h-[22px] px-1.5 text-[11px] border border-amber-300 rounded bg-white text-slate-900"
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={editQuantity}
                      onChange={(e) => setEditQuantity(e.target.value)}
                      className="w-14 h-[22px] px-1.5 text-[11px] font-mono-tabular border border-amber-300 rounded bg-white text-slate-900"
                    />
                    <select
                      aria-label="Statut tâche"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as PendingTaskStatus)}
                      className="flex-1 h-[22px] px-1 text-[10px] border border-amber-300 rounded bg-white text-slate-900"
                    >
                      <option value="En cours">En cours</option>
                      <option value="Terminé">Terminé</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => saveEdit(task.id)}
                      aria-label="Enregistrer"
                      className="h-[22px] px-1.5 bg-amber-600 text-white rounded hover:bg-amber-700 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Annuler"
                      className="h-[22px] px-1.5 bg-white border border-slate-300 text-slate-600 rounded hover:bg-slate-50 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={task.id}
                className={`px-2 py-1.5 flex items-center justify-between gap-1.5 transition-colors hover:bg-indigo-50/50 ${
                  idx % 2 === 0 ? 'bg-white' : 'bg-sky-50/30'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[11px] font-semibold truncate ${
                        isDone ? 'line-through text-slate-500' : 'text-slate-900'
                      }`}
                      title={task.customer}
                    >
                      {task.customer}
                    </span>
                    <span className="text-[10px] font-mono-tabular font-bold px-1 py-0 bg-indigo-50 border border-indigo-200 text-indigo-900 rounded shrink-0">
                      ×{task.quantity}
                    </span>
                  </div>
                  <div
                    className={`text-[10px] truncate ${
                      isDone ? 'text-slate-400' : 'text-slate-600'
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
                    title={isDone ? 'Marquer En cours' : 'Marquer Terminé'}
                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold rounded border cursor-pointer transition-colors ${
                      isDone
                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300 hover:bg-emerald-200'
                        : 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                    ) : (
                      <Clock className="w-2.5 h-2.5 shrink-0" />
                    )}
                    <span>{task.status}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => startEdit(task)}
                    aria-label={`Modifier ${task.style}`}
                    className="p-1 text-slate-500 hover:text-slate-900 rounded hover:bg-white cursor-pointer"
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
                      className="px-1 py-0.5 text-[10px] font-semibold text-white bg-rose-600 rounded hover:bg-rose-700 cursor-pointer"
                    >
                      OK
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(task.id)}
                      aria-label={`Supprimer ${task.style}`}
                      className="p-1 text-slate-500 hover:text-rose-700 rounded hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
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

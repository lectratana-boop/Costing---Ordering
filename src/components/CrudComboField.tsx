import React, { useState } from 'react';
import { Check, Edit2, Plus, Trash2, X } from 'lucide-react';
import { FIELD_LIMITS } from '../types/costOrd';

interface CrudComboFieldProps {
  label: string;
  required?: boolean;
  value: string;
  onChange: (val: string) => void;
  suggestions: string[];
  datalistId: string;
  placeholder?: string;
  maxLength: number;
  disabled?: boolean;
  compact?: boolean;
  showFactoryInCrud?: boolean;
  defaultFactory?: string;
  getCurrentFactory?: (name: string) => string;
  onAddItem?: (name: string, factory?: string) => Promise<void>;
  onEditItem?: (oldName: string, newName: string, factory?: string) => Promise<void>;
  onDeleteItem?: (name: string) => Promise<void>;
  deleteConfirmHint?: string;
  className?: string;
  inputClassName?: string;
}

type ActiveMode = 'none' | 'add' | 'edit' | 'delete';

export const CrudComboField: React.FC<CrudComboFieldProps> = ({
  label,
  required = false,
  value,
  onChange,
  suggestions,
  datalistId,
  placeholder = '',
  maxLength,
  disabled = false,
  compact = false,
  showFactoryInCrud = false,
  defaultFactory = 'TANA',
  getCurrentFactory,
  onAddItem,
  onEditItem,
  onDeleteItem,
  deleteConfirmHint,
  className = '',
  inputClassName = '',
}) => {
  const [mode, setMode] = useState<ActiveMode>('none');
  const [draftName, setDraftName] = useState('');
  const [draftFactory, setDraftFactory] = useState(defaultFactory);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const trimmedValue = value.trim();

  const openAdd = () => {
    setLocalError('');
    if (mode === 'add') {
      setMode('none');
      return;
    }
    setDraftName('');
    setDraftFactory(defaultFactory || 'TANA');
    setMode('add');
  };

  const openEdit = () => {
    if (!trimmedValue) return;
    setLocalError('');
    if (mode === 'edit') {
      setMode('none');
      return;
    }
    setDraftName(trimmedValue);
    setDraftFactory(
      getCurrentFactory ? getCurrentFactory(trimmedValue) || defaultFactory : defaultFactory
    );
    setMode('edit');
  };

  const openDelete = () => {
    if (!trimmedValue) return;
    setLocalError('');
    if (mode === 'delete') {
      setMode('none');
      return;
    }
    setMode('delete');
  };

  const handleConfirmAdd = async () => {
    const clean = draftName.trim().slice(0, maxLength);
    if (!clean) {
      setLocalError('Saisissez une valeur.');
      return;
    }
    setBusy(true);
    setLocalError('');
    try {
      if (onAddItem) {
        await onAddItem(clean, showFactoryInCrud ? draftFactory.trim().toUpperCase().slice(0, FIELD_LIMITS.factory) : undefined);
      }
      onChange(clean);
      setMode('none');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erreur lors de l’ajout.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmEdit = async () => {
    const clean = draftName.trim().slice(0, maxLength);
    if (!clean) {
      setLocalError('La valeur ne peut pas être vide.');
      return;
    }
    setBusy(true);
    setLocalError('');
    try {
      if (onEditItem) {
        await onEditItem(
          trimmedValue,
          clean,
          showFactoryInCrud ? draftFactory.trim().toUpperCase().slice(0, FIELD_LIMITS.factory) : undefined
        );
      }
      onChange(clean);
      setMode('none');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erreur lors de la modification.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    setBusy(true);
    setLocalError('');
    try {
      if (onDeleteItem && trimmedValue) {
        await onDeleteItem(trimmedValue);
      }
      onChange('');
      setMode('none');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erreur lors de la suppression.');
    } finally {
      setBusy(false);
    }
  };

  const btnSize = compact ? 'h-[30px] w-[30px]' : 'h-[34px] w-[34px]';
  const iconSize = compact ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5';

  return (
    <div className={className}>
      <label
        className={`block font-medium mb-1 ${
          compact ? 'text-[11px] text-slate-700' : 'text-xs text-slate-700'
        }`}
      >
        {label} {required && <span className="text-red-600">*</span>}
      </label>

      <div className="flex items-center gap-1">
        <input
          type="text"
          required={required}
          disabled={disabled}
          maxLength={maxLength}
          list={datalistId}
          placeholder={placeholder}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            if (mode === 'delete') setMode('none');
          }}
          className={`w-full min-w-0 border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700 ${
            compact ? 'px-2.5 py-1 text-xs h-[30px]' : 'px-2.5 py-1.5 text-xs h-[34px]'
          } ${inputClassName}`}
        />

        <button
          type="button"
          disabled={disabled}
          onClick={openAdd}
          title={`Ajouter (${label})`}
          aria-label={`Ajouter ${label}`}
          className={`${btnSize} shrink-0 inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer disabled:opacity-40 ${
            mode === 'add'
              ? 'bg-indigo-700 text-white border-indigo-800'
              : 'bg-indigo-50 text-indigo-700 border-indigo-300 hover:bg-indigo-100'
          }`}
        >
          <Plus className={iconSize} />
        </button>

        <button
          type="button"
          disabled={disabled || !trimmedValue}
          onClick={openEdit}
          title={`Modifier (${label})`}
          aria-label={`Modifier ${label}`}
          className={`${btnSize} shrink-0 inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer disabled:opacity-40 ${
            mode === 'edit'
              ? 'bg-amber-600 text-white border-amber-700'
              : 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
          }`}
        >
          <Edit2 className={iconSize} />
        </button>

        <button
          type="button"
          disabled={disabled || !trimmedValue}
          onClick={openDelete}
          title={`Supprimer (${label})`}
          aria-label={`Supprimer ${label}`}
          className={`${btnSize} shrink-0 inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer disabled:opacity-40 ${
            mode === 'delete'
              ? 'bg-rose-600 text-white border-rose-700'
              : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
          }`}
        >
          <Trash2 className={iconSize} />
        </button>
      </div>

      <datalist id={datalistId}>
        {suggestions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>

      {mode === 'add' && (
        <div className="mt-1.5 p-2 bg-indigo-50 border border-indigo-200 rounded-md space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-indigo-950">
              Nouveau · {label}
            </span>
            <button
              type="button"
              onClick={() => setMode('none')}
              aria-label="Fermer"
              className="p-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              maxLength={maxLength}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder={`Saisir ${label}...`}
              className="flex-1 min-w-[110px] px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
            />
            {showFactoryInCrud && (
              <input
                type="text"
                maxLength={FIELD_LIMITS.factory}
                value={draftFactory}
                onChange={(e) => setDraftFactory(e.target.value)}
                placeholder="Fac."
                className="w-16 px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-900 font-mono-tabular focus:outline-none focus:border-indigo-700"
              />
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmAdd}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-indigo-700 rounded hover:bg-indigo-800 disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              {busy ? '...' : 'Ajouter'}
            </button>
          </div>
          {localError && <div className="text-[11px] text-rose-700">{localError}</div>}
        </div>
      )}

      {mode === 'edit' && (
        <div className="mt-1.5 p-2 bg-amber-50 border border-amber-200 rounded-md space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-amber-950">
              Modifier · {trimmedValue}
            </span>
            <button
              type="button"
              onClick={() => setMode('none')}
              aria-label="Fermer"
              className="p-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              maxLength={maxLength}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder={`Nouveau nom...`}
              className="flex-1 min-w-[110px] px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:border-amber-700"
            />
            {showFactoryInCrud && (
              <input
                type="text"
                maxLength={FIELD_LIMITS.factory}
                value={draftFactory}
                onChange={(e) => setDraftFactory(e.target.value)}
                placeholder="Fac."
                className="w-16 px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-900 font-mono-tabular focus:outline-none focus:border-amber-700"
              />
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmEdit}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-amber-600 rounded hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-3 h-3" />
              {busy ? '...' : 'Enregistrer'}
            </button>
          </div>
          {localError && <div className="text-[11px] text-rose-700">{localError}</div>}
        </div>
      )}

      {mode === 'delete' && (
        <div className="mt-1.5 p-2 bg-rose-50 border border-rose-200 rounded-md space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-rose-900">
              {deleteConfirmHint || `Supprimer « ${trimmedValue} » ?`}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => setMode('none')}
                className="px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDelete}
                className="px-2 py-0.5 text-[11px] font-semibold text-white bg-rose-600 rounded hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {busy ? '...' : 'Confirmer'}
              </button>
            </div>
          </div>
          {localError && <div className="text-[11px] text-rose-700">{localError}</div>}
        </div>
      )}
    </div>
  );
};

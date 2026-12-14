import React, { useState } from 'react';
import { Check, Edit2, Plus, Trash2, X } from 'lucide-react';
import { FIELD_LIMITS } from '../types/costOrd';
import { normalizeText } from '../data/orgHierarchySeed';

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
  zoomed?: boolean;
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
  zoomed = false,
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
  const [targetName, setTargetName] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftFactory, setDraftFactory] = useState(defaultFactory);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const trimmedValue = value.trim();
  const hasAnyTarget = Boolean(trimmedValue) || suggestions.length > 0;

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
    if (!hasAnyTarget) return;
    setLocalError('');
    if (mode === 'edit') {
      setMode('none');
      return;
    }
    const initialTarget = trimmedValue || suggestions[0] || '';
    setTargetName(initialTarget);
    setDraftName(initialTarget);
    setDraftFactory(
      getCurrentFactory ? getCurrentFactory(initialTarget) || defaultFactory : defaultFactory
    );
    setMode('edit');
  };

  const openDelete = () => {
    if (!hasAnyTarget) return;
    setLocalError('');
    if (mode === 'delete') {
      setMode('none');
      return;
    }
    const initialTarget = trimmedValue || suggestions[0] || '';
    setTargetName(initialTarget);
    setMode('delete');
  };

  const handleSelectTargetForEdit = (selected: string) => {
    setTargetName(selected);
    setDraftName(selected);
    setDraftFactory(
      getCurrentFactory ? getCurrentFactory(selected) || defaultFactory : defaultFactory
    );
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
        await onAddItem(
          clean,
          showFactoryInCrud
            ? draftFactory.trim().toUpperCase().slice(0, FIELD_LIMITS.factory)
            : undefined
        );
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
    const source = targetName.trim() || trimmedValue;
    const clean = draftName.trim().slice(0, maxLength);
    if (!source || !clean) {
      setLocalError('La valeur ne peut pas être vide.');
      return;
    }
    setBusy(true);
    setLocalError('');
    try {
      if (onEditItem) {
        await onEditItem(
          source,
          clean,
          showFactoryInCrud
            ? draftFactory.trim().toUpperCase().slice(0, FIELD_LIMITS.factory)
            : undefined
        );
      }
      if (!trimmedValue || normalizeText(trimmedValue) === normalizeText(source)) {
        onChange(clean);
      }
      setMode('none');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erreur lors de la modification.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    const source = targetName.trim() || trimmedValue;
    if (!source) return;
    setBusy(true);
    setLocalError('');
    try {
      if (onDeleteItem) {
        await onDeleteItem(source);
      }
      if (normalizeText(trimmedValue) === normalizeText(source)) {
        onChange('');
      }
      setMode('none');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Erreur lors de la suppression.');
    } finally {
      setBusy(false);
    }
  };

  const inputHeight = zoomed
    ? 'h-9 px-3 py-1.5 text-sm rounded-lg'
    : compact
    ? 'h-[22px] px-1.5 py-0 text-[11px] rounded-md'
    : 'h-[24px] px-2 py-0.5 text-[11px] rounded-md';
  const btnSize = zoomed ? 'h-9 w-9 rounded-lg' : compact ? 'h-[22px] w-[22px] rounded-md' : 'h-[24px] w-[24px] rounded-md';
  const iconSize = zoomed ? 'w-4 h-4' : 'w-3 h-3';
  const labelClass = zoomed
    ? 'block font-semibold mb-1 text-xs text-slate-800 leading-tight'
    : 'block font-medium mb-0.5 text-[10px] text-slate-700 leading-tight';

  return (
    <div className={className}>
      <label className={labelClass}>
        {label} {required && <span className="text-red-600">*</span>}
      </label>

      <div className={`flex items-center ${zoomed ? 'gap-1.5' : 'gap-0.5'}`}>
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
          className={`w-full min-w-0 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-blue-600 ${inputHeight} ${inputClassName}`}
        />

        <button
          type="button"
          disabled={disabled}
          onClick={openAdd}
          title={`Ajouter (${label})`}
          aria-label={`Ajouter ${label}`}
          className={`${btnSize} shrink-0 inline-flex items-center justify-center border transition-colors cursor-pointer disabled:opacity-40 ${
            mode === 'add'
              ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
              : 'bg-blue-50 text-blue-700 border-blue-300 hover:bg-blue-100'
          }`}
        >
          <Plus className={iconSize} />
        </button>

        <button
          type="button"
          disabled={disabled || !hasAnyTarget}
          onClick={openEdit}
          title={`Modifier un nom existant (${label})`}
          aria-label={`Modifier ${label}`}
          className={`${btnSize} shrink-0 inline-flex items-center justify-center border transition-colors cursor-pointer disabled:opacity-40 ${
            mode === 'edit'
              ? 'bg-amber-600 text-white border-amber-700 shadow-xs'
              : 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
          }`}
        >
          <Edit2 className={iconSize} />
        </button>

        <button
          type="button"
          disabled={disabled || !hasAnyTarget}
          onClick={openDelete}
          title={`Supprimer (${label})`}
          aria-label={`Supprimer ${label}`}
          className={`${btnSize} shrink-0 inline-flex items-center justify-center border transition-colors cursor-pointer disabled:opacity-40 ${
            mode === 'delete'
              ? 'bg-rose-600 text-white border-rose-700 shadow-xs'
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
        <div className="mt-1 p-1.5 bg-indigo-50 border border-indigo-200 rounded space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-semibold text-indigo-950">
              Nouveau · {label}
            </span>
            <button
              type="button"
              onClick={() => setMode('none')}
              aria-label="Fermer"
              className="p-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <input
              type="text"
              maxLength={maxLength}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder={`Saisir ${label}...`}
              className="flex-1 min-w-[90px] h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
            />
            {showFactoryInCrud && (
              <input
                type="text"
                maxLength={FIELD_LIMITS.factory}
                value={draftFactory}
                onChange={(e) => setDraftFactory(e.target.value)}
                placeholder="Fac."
                className="w-14 h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded bg-white text-slate-900 font-mono-tabular focus:outline-none focus:border-indigo-700"
              />
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmAdd}
              className="inline-flex items-center gap-0.5 h-[22px] px-2 text-[10px] font-semibold text-white bg-indigo-700 rounded hover:bg-indigo-800 disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-2.5 h-2.5" />
              {busy ? '...' : 'OK'}
            </button>
          </div>
          {localError && <div className="text-[10px] text-rose-700">{localError}</div>}
        </div>
      )}

      {mode === 'edit' && (
        <div className="mt-1 p-1.5 bg-amber-50 border border-amber-200 rounded space-y-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-semibold text-amber-950 truncate">
              Renommer · {label}
            </span>
            <button
              type="button"
              onClick={() => setMode('none')}
              aria-label="Fermer"
              className="p-0.5 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-2.5 h-2.5" />
            </button>
          </div>
          {suggestions.length > 0 && (
            <select
              aria-label={`Choisir ${label} à modifier`}
              value={suggestions.some((s) => s === targetName) ? targetName : ''}
              onChange={(e) => {
                if (e.target.value) handleSelectTargetForEdit(e.target.value);
              }}
              className="w-full h-[22px] px-1.5 py-0 text-[11px] border border-amber-300 rounded bg-white text-slate-900 focus:outline-none focus:border-amber-700"
            >
              {!suggestions.some((s) => s === targetName) && (
                <option value="">
                  {targetName ? `Saisi : ${targetName}` : `Choisir dans la liste (${suggestions.length})...`}
                </option>
              )}
              {suggestions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}
          <div className="flex flex-wrap items-center gap-1">
            <input
              type="text"
              maxLength={maxLength}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Nouveau nom..."
              className="flex-1 min-w-[90px] h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:border-amber-700"
            />
            {showFactoryInCrud && (
              <input
                type="text"
                maxLength={FIELD_LIMITS.factory}
                value={draftFactory}
                onChange={(e) => setDraftFactory(e.target.value)}
                placeholder="Fac."
                className="w-14 h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded bg-white text-slate-900 font-mono-tabular focus:outline-none focus:border-amber-700"
              />
            )}
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmEdit}
              className="inline-flex items-center gap-0.5 h-[22px] px-2 text-[10px] font-semibold text-white bg-amber-600 rounded hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
            >
              <Check className="w-2.5 h-2.5" />
              {busy ? '...' : 'OK'}
            </button>
          </div>
          {localError && <div className="text-[10px] text-rose-700">{localError}</div>}
        </div>
      )}

      {mode === 'delete' && (
        <div className="mt-1 p-1.5 bg-rose-50 border border-rose-200 rounded space-y-1">
          {suggestions.length > 0 && (
            <select
              aria-label={`Choisir ${label} à supprimer`}
              value={suggestions.some((s) => s === targetName) ? targetName : ''}
              onChange={(e) => {
                if (e.target.value) setTargetName(e.target.value);
              }}
              className="w-full h-[22px] px-1.5 py-0 text-[11px] border border-rose-300 rounded bg-white text-slate-900 focus:outline-none focus:border-rose-700"
            >
              {!suggestions.some((s) => s === targetName) && (
                <option value="">
                  {targetName ? targetName : `Choisir dans la liste (${suggestions.length})...`}
                </option>
              )}
              {suggestions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          )}
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] font-medium text-rose-900 truncate">
              {deleteConfirmHint || `Supprimer « ${targetName || trimmedValue} » ?`}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={busy}
                onClick={() => setMode('none')}
                className="px-1.5 py-0.5 text-[10px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={busy || !(targetName || trimmedValue)}
                onClick={handleConfirmDelete}
                className="px-1.5 py-0.5 text-[10px] font-semibold text-white bg-rose-600 rounded hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {busy ? '...' : 'OK'}
              </button>
            </div>
          </div>
          {localError && <div className="text-[10px] text-rose-700">{localError}</div>}
        </div>
      )}
    </div>
  );
};

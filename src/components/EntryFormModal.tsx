import React, { useEffect, useMemo, useState } from 'react';
import { X, Link2, GitBranch, Check, Plus, Trash2 } from 'lucide-react';
import {
  CostOrdEntry,
  EntryStatus,
  EntryType,
  FIELD_LIMITS,
  OrgNode,
} from '../types/costOrd';
import { normalizeText } from '../data/orgHierarchySeed';

interface EntryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<CostOrdEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onQuickAddCustomer: (
    data: Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onQuickDeleteCustomer: (customerName: string) => Promise<number>;
  initialEntry?: CostOrdEntry | null;
  prefillLineage?: Partial<OrgNode> | null;
  orgNodes: OrgNode[];
  isAdmin: boolean;
}

const SEASON_SUGGESTIONS = ['S27', 'SS27', 'AW27', 'SS28', 'AW28'];

export const EntryFormModal: React.FC<EntryFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onQuickAddCustomer,
  onQuickDeleteCustomer,
  initialEntry,
  prefillLineage,
  orgNodes,
  isAdmin,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [date, setDate] = useState(todayIso);
  const [season, setSeason] = useState('SS27');
  const [customer, setCustomer] = useState('');
  const [style, setStyle] = useState('');
  const [color, setColor] = useState('');
  const [entryType, setEntryType] = useState<EntryType>('Costing');
  const [status, setStatus] = useState<EntryStatus>('Terminé');
  const [cu, setCu] = useState('1.50');
  const [fabricType, setFabricType] = useState('');
  const [url, setUrl] = useState('');
  const [salesManager, setSalesManager] = useState('');
  const [salesExecutive, setSalesExecutive] = useState('');
  const [merchandisingManager, setMerchandisingManager] = useState('');
  const [factory, setFactory] = useState('');
  const [merchandiser, setMerchandiser] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Quick Add / Delete Customer inside modal
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] = useState(false);
  const [customerActionBusy, setCustomerActionBusy] = useState(false);
  const [customerActionNotice, setCustomerActionNotice] = useState('');
  const [newCustName, setNewCustName] = useState('');
  const [newCustMens, setNewCustMens] = useState('');
  const [newCustLadies, setNewCustLadies] = useState('');
  const [newCustSe, setNewCustSe] = useState('');
  const [newCustMm, setNewCustMm] = useState('');
  const [newCustFactory, setNewCustFactory] = useState('');
  const [newCustMerch, setNewCustMerch] = useState('');
  const [newCustGarmentTech, setNewCustGarmentTech] = useState('');
  const [newCustPatternTech, setNewCustPatternTech] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setShowAddCustomer(false);
    setConfirmDeleteCustomer(false);
    setCustomerActionNotice('');
    if (initialEntry) {
      setDate(initialEntry.date);
      setSeason(initialEntry.season);
      setCustomer(initialEntry.customer);
      setStyle(initialEntry.style);
      setColor(initialEntry.color || '');
      setEntryType(initialEntry.entryType);
      setStatus(initialEntry.status);
      setCu(String(initialEntry.cu ?? 0));
      setFabricType(initialEntry.fabricType || '');
      setUrl(initialEntry.url || '');
      setSalesManager(initialEntry.salesManager || '');
      setSalesExecutive(initialEntry.salesExecutive || '');
      setMerchandisingManager(initialEntry.merchandisingManager || '');
      setFactory(initialEntry.factory || '');
      setMerchandiser(initialEntry.merchandiser || '');
      setNotes(initialEntry.notes || '');
    } else {
      setDate(todayIso);
      setSeason('SS27');
      setCustomer(prefillLineage?.customer || '');
      setStyle('');
      setColor('');
      setEntryType('Costing');
      setStatus('Terminé');
      setCu('');
      setFabricType('');
      setUrl('');
      setSalesManager(prefillLineage?.salesManager || '');
      setSalesExecutive(prefillLineage?.salesExecutive || '');
      setMerchandisingManager(prefillLineage?.merchandisingManager || '');
      setFactory(prefillLineage?.factory || '');
      setMerchandiser(prefillLineage?.merchandiser || '');
      setNotes('');
    }
  }, [isOpen, initialEntry, prefillLineage, todayIso]);

  const uniqueCustomers = useMemo(() => {
    const map = new Map<string, string>();
    orgNodes.forEach((n) => {
      const key = normalizeText(n.customer);
      if (key && !map.has(key)) {
        map.set(key, n.customer);
      }
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [orgNodes]);

  const orgSuggestions = useMemo(() => {
    const uniq = (arr: (string | undefined)[]) =>
      Array.from(new Set(arr.map((v) => (v || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'fr')
      );
    return {
      salesExecutives: uniq(orgNodes.map((n) => n.salesExecutive)),
      managers: uniq(orgNodes.map((n) => n.merchandisingManager)),
      factories: uniq(['TANA', 'ABE', 'MRU', ...orgNodes.map((n) => n.factory)]),
      merchandisers: uniq(orgNodes.map((n) => n.merchandiser)),
      garmentTechs: uniq(orgNodes.map((n) => n.garmentTech)),
      patternTechs: uniq(orgNodes.map((n) => n.patternTech)),
    };
  }, [orgNodes]);

  const matchingBranches = useMemo(() => {
    const norm = normalizeText(customer);
    if (!norm) return [];
    return orgNodes.filter((n) => normalizeText(n.customer) === norm);
  }, [customer, orgNodes]);

  const applyBranch = (node: OrgNode) => {
    setCustomer(node.customer);
    setSalesManager(node.salesManager || '');
    setSalesExecutive(node.salesExecutive);
    setMerchandisingManager(node.merchandisingManager);
    setFactory(node.factory);
    setMerchandiser(node.merchandiser);
  };

  const handleCustomerChange = (val: string) => {
    setCustomer(val);
    setConfirmDeleteCustomer(false);
    setCustomerActionNotice('');
    const norm = normalizeText(val);
    const exactMatches = orgNodes.filter((n) => normalizeText(n.customer) === norm);
    if (exactMatches.length === 1) {
      const match = exactMatches[0];
      setSalesManager(match.salesManager || '');
      setSalesExecutive(match.salesExecutive);
      setMerchandisingManager(match.merchandisingManager);
      setFactory(match.factory);
      setMerchandiser(match.merchandiser);
    }
  };

  const handleToggleAddCustomer = () => {
    if (showAddCustomer) {
      setShowAddCustomer(false);
      return;
    }
    setConfirmDeleteCustomer(false);
    setCustomerActionNotice('');
    const alreadyExists = matchingBranches.length > 0;
    setNewCustName(alreadyExists ? '' : customer.trim());
    setNewCustMens('');
    setNewCustLadies('');
    setNewCustSe(salesExecutive.trim());
    setNewCustMm(merchandisingManager.trim());
    setNewCustFactory(factory.trim() || 'TANA');
    setNewCustMerch(merchandiser.trim());
    setNewCustGarmentTech('');
    setNewCustPatternTech('');
    setShowAddCustomer(true);
  };

  const handleConfirmAddCustomer = async () => {
    const cleanName = newCustName.trim();
    if (!cleanName) {
      setErrorMsg('Saisissez le nom du nouveau customer.');
      return;
    }
    setErrorMsg('');
    setCustomerActionBusy(true);
    try {
      const resolvedSe = (newCustSe.trim() || 'À définir').slice(0, FIELD_LIMITS.salesExecutive);
      const resolvedMm = (newCustMm.trim() || 'À définir').slice(0, FIELD_LIMITS.merchandisingManager);
      const resolvedFactory = (newCustFactory.trim().toUpperCase() || 'TANA').slice(0, FIELD_LIMITS.factory);
      const resolvedMerch = (newCustMerch.trim() || 'À définir').slice(0, FIELD_LIMITS.merchandiser);

      await onQuickAddCustomer({
        salesManager: salesManager.trim().slice(0, FIELD_LIMITS.salesManager),
        salesExecutive: resolvedSe,
        merchandisingManager: resolvedMm,
        factory: resolvedFactory,
        merchandiser: resolvedMerch,
        customer: cleanName.slice(0, FIELD_LIMITS.customer),
        customerMens: newCustMens.trim().slice(0, FIELD_LIMITS.customerMens),
        customerLadies: newCustLadies.trim().slice(0, FIELD_LIMITS.customerLadies),
        garmentTech: newCustGarmentTech.trim().slice(0, FIELD_LIMITS.garmentTech),
        patternTech: newCustPatternTech.trim().slice(0, FIELD_LIMITS.patternTech),
      });

      setCustomer(cleanName);
      setSalesExecutive(resolvedSe);
      setMerchandisingManager(resolvedMm);
      setFactory(resolvedFactory);
      setMerchandiser(resolvedMerch);
      setShowAddCustomer(false);
      setCustomerActionNotice(`Customer « ${cleanName} » ajouté et sélectionné.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’ajout du customer.');
    } finally {
      setCustomerActionBusy(false);
    }
  };

  const handleClickDeleteCustomer = () => {
    setErrorMsg('');
    setCustomerActionNotice('');
    if (!customer.trim()) return;
    if (matchingBranches.length === 0) {
      setCustomer('');
      return;
    }
    setShowAddCustomer(false);
    setConfirmDeleteCustomer((prev) => !prev);
  };

  const handleConfirmDeleteCustomer = async () => {
    const targetName = customer.trim();
    if (!targetName) return;
    setCustomerActionBusy(true);
    try {
      const removedCount = await onQuickDeleteCustomer(targetName);
      setConfirmDeleteCustomer(false);
      setCustomer('');
      setCustomerActionNotice(
        removedCount > 0
          ? `Customer « ${targetName} » supprimé (${removedCount} lignée${removedCount > 1 ? 's' : ''}).`
          : `Champ client effacé.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la suppression du customer.');
    } finally {
      setCustomerActionBusy(false);
    }
  };

  if (!isOpen) return null;

  const isLocked = Boolean(initialEntry && initialEntry.status === 'Validé' && !isAdmin);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setErrorMsg('Veuillez saisir une date valide (AAAA-MM-JJ).');
      return;
    }
    if (!season.trim()) {
      setErrorMsg('La saison est requise (ex: S27, SS27).');
      return;
    }
    if (!customer.trim()) {
      setErrorMsg('Le client (Customer) est requis.');
      return;
    }
    if (!style.trim()) {
      setErrorMsg('Le nom ou code du Style est requis.');
      return;
    }

    const parsedCu = cu.trim() === '' ? 0 : Number(cu.replace(',', '.'));
    if (Number.isNaN(parsedCu) || parsedCu < 0 || parsedCu > 1000000) {
      setErrorMsg('Le CU doit être un nombre valide positif.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        date,
        season: season.trim().slice(0, FIELD_LIMITS.season),
        customer: customer.trim().slice(0, FIELD_LIMITS.customer),
        style: style.trim().slice(0, FIELD_LIMITS.style),
        color: color.trim().slice(0, FIELD_LIMITS.color),
        entryType,
        status,
        cu: parsedCu,
        fabricType: fabricType.trim().slice(0, FIELD_LIMITS.fabricType),
        url: url.trim().slice(0, FIELD_LIMITS.url),
        salesManager: salesManager.trim().slice(0, FIELD_LIMITS.salesManager),
        salesExecutive: salesExecutive.trim().slice(0, FIELD_LIMITS.salesExecutive),
        merchandisingManager: merchandisingManager.trim().slice(0, FIELD_LIMITS.merchandisingManager),
        factory: factory.trim().slice(0, FIELD_LIMITS.factory),
        merchandiser: merchandiser.trim().slice(0, FIELD_LIMITS.merchandiser),
        notes: notes.trim().slice(0, FIELD_LIMITS.notes),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-modal-title"
        className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden my-8 shadow-xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="entry-modal-title" className="text-lg font-semibold text-slate-900">
              {initialEntry ? 'Modifier la fiche Cost - Ord' : 'Nouvelle entrée Cost - Ord'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Renseignez le Costing ou l’Ordering terminé — la lignée client est liée automatiquement.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}

          {isLocked && (
            <div className="p-3 text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
              Cette entrée est au statut Validé et ne peut être modifiée que par un administrateur.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Date <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                required
                disabled={isLocked}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 font-mono-tabular"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Saison <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                disabled={isLocked}
                maxLength={FIELD_LIMITS.season}
                list="season-suggestions"
                placeholder="ex: S27, SS27"
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
              <datalist id="season-suggestions">
                {SEASON_SUGGESTIONS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Catégorie <span className="text-red-600">*</span>
              </label>
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg">
                {(['Costing', 'Ordering'] as EntryType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    disabled={isLocked}
                    onClick={() => setEntryType(type)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      entryType === type
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Customer <span className="text-red-600">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  required
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.customer}
                  list="customer-suggestions"
                  placeholder="Sélectionner ou saisir un client..."
                  value={customer}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="w-full min-w-0 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={handleToggleAddCustomer}
                  title="Ajouter un nouveau customer"
                  aria-label="Ajouter un nouveau customer"
                  className={`h-[38px] w-[38px] shrink-0 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:opacity-40 ${
                    showAddCustomer
                      ? 'bg-indigo-700 text-white border-indigo-800'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-300 hover:bg-indigo-100'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={isLocked || !customer.trim()}
                  onClick={handleClickDeleteCustomer}
                  title={
                    matchingBranches.length > 0
                      ? `Supprimer « ${customer.trim()} » de la liste des customers`
                      : 'Effacer le customer saisi'
                  }
                  aria-label="Supprimer le customer"
                  className="h-[38px] w-[38px] shrink-0 inline-flex items-center justify-center rounded-lg border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <datalist id="customer-suggestions">
                {uniqueCustomers.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Statut journalier
              </label>
              <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-lg">
                {(['En cours', 'Terminé', 'Validé'] as EntryStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={isLocked}
                    onClick={() => setStatus(st)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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
          </div>

          {customerActionNotice && (
            <div className="px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
              {customerActionNotice}
            </div>
          )}

          {confirmDeleteCustomer && (
            <div className="p-3 bg-rose-50 border border-rose-300 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-medium text-rose-900">
                Supprimer « {customer.trim()} » ({matchingBranches.length} rattachement
                {matchingBranches.length > 1 ? 's' : ''}) de la liste des customers ?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={customerActionBusy}
                  onClick={() => setConfirmDeleteCustomer(false)}
                  className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={customerActionBusy}
                  onClick={handleConfirmDeleteCustomer}
                  className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 rounded hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                >
                  {customerActionBusy ? 'Suppression...' : 'Confirmer'}
                </button>
              </div>
            </div>
          )}

          {showAddCustomer && (
            <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-lg space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-indigo-950">
                  Ajouter un nouveau Customer à la base
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddCustomer(false)}
                  aria-label="Fermer l'ajout de customer"
                  className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Nom du Customer *
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.customer}
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    placeholder="ex: Celio Mens + Ladies"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Customer Mens
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.customerMens}
                    value={newCustMens}
                    onChange={(e) => setNewCustMens(e.target.value)}
                    placeholder="ex: Celio Mens"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Customer Ladies
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.customerLadies}
                    value={newCustLadies}
                    onChange={(e) => setNewCustLadies(e.target.value)}
                    placeholder="ex: Celio Ladies"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Sales Executive
                  </label>
                  <input
                    type="text"
                    list="quick-se-list"
                    maxLength={FIELD_LIMITS.salesExecutive}
                    value={newCustSe}
                    onChange={(e) => setNewCustSe(e.target.value)}
                    placeholder="ex: Zo"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Merch. Manager
                  </label>
                  <input
                    type="text"
                    list="quick-mm-list"
                    maxLength={FIELD_LIMITS.merchandisingManager}
                    value={newCustMm}
                    onChange={(e) => setNewCustMm(e.target.value)}
                    placeholder="ex: Ravaka"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Factorie
                  </label>
                  <input
                    type="text"
                    list="quick-fac-list"
                    maxLength={FIELD_LIMITS.factory}
                    value={newCustFactory}
                    onChange={(e) => setNewCustFactory(e.target.value)}
                    placeholder="ex: TANA"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Merchandiser
                  </label>
                  <input
                    type="text"
                    list="quick-merch-list"
                    maxLength={FIELD_LIMITS.merchandiser}
                    value={newCustMerch}
                    onChange={(e) => setNewCustMerch(e.target.value)}
                    placeholder="ex: Nirilanto"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Garment Tech
                  </label>
                  <input
                    type="text"
                    list="quick-gt-list"
                    maxLength={FIELD_LIMITS.garmentTech}
                    value={newCustGarmentTech}
                    onChange={(e) => setNewCustGarmentTech(e.target.value)}
                    placeholder="Optionnel"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Pattern Tech
                  </label>
                  <input
                    type="text"
                    list="quick-pt-list"
                    maxLength={FIELD_LIMITS.patternTech}
                    value={newCustPatternTech}
                    onChange={(e) => setNewCustPatternTech(e.target.value)}
                    placeholder="Optionnel"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>
              </div>

              <datalist id="quick-se-list">
                {orgSuggestions.salesExecutives.map((v) => <option key={v} value={v} />)}
              </datalist>
              <datalist id="quick-mm-list">
                {orgSuggestions.managers.map((v) => <option key={v} value={v} />)}
              </datalist>
              <datalist id="quick-fac-list">
                {orgSuggestions.factories.map((v) => <option key={v} value={v} />)}
              </datalist>
              <datalist id="quick-merch-list">
                {orgSuggestions.merchandisers.map((v) => <option key={v} value={v} />)}
              </datalist>
              <datalist id="quick-gt-list">
                {orgSuggestions.garmentTechs.map((v) => <option key={v} value={v} />)}
              </datalist>
              <datalist id="quick-pt-list">
                {orgSuggestions.patternTechs.map((v) => <option key={v} value={v} />)}
              </datalist>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddCustomer(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={customerActionBusy}
                  onClick={handleConfirmAddCustomer}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-700 rounded-md hover:bg-indigo-800 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {customerActionBusy ? 'Ajout...' : 'Ajouter le customer'}
                </button>
              </div>
            </div>
          )}

          {matchingBranches.length > 1 && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <GitBranch className="w-3.5 h-3.5 text-blue-700" />
                <span>Ce client existe sur plusieurs usines/équipes — choisissez la branche :</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {matchingBranches.map((branch) => {
                  const selected =
                    branch.factory === factory &&
                    branch.merchandiser === merchandiser &&
                    branch.salesExecutive === salesExecutive;
                  return (
                    <button
                      key={branch.id}
                      type="button"
                      disabled={isLocked}
                      onClick={() => applyBranch(branch)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-slate-900'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                      <span>
                        {branch.salesExecutive} · {branch.merchandisingManager} · {branch.factory} ·{' '}
                        {branch.merchandiser}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Style <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                disabled={isLocked}
                maxLength={FIELD_LIMITS.style}
                placeholder="ex: KWAY 244, Arneta Shirt"
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Couleur
              </label>
              <input
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.color}
                placeholder="ex: Navy, Ecru"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                CU (Consommation)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={isLocked}
                placeholder="ex: 1.70"
                value={cu}
                onChange={(e) => setCu(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono-tabular focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Type Fabric
              </label>
              <input
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.fabricType}
                placeholder="ex: Check 2.4 cm, plain PD"
                value={fabricType}
                onChange={(e) => setFabricType(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Lien URL (capture / dossier technique)
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.url}
                placeholder="https://prnt.sc/..."
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Rattachement Généalogique (auto-complété ou ajustable)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Sales Executive
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.salesExecutive}
                  value={salesExecutive}
                  onChange={(e) => setSalesExecutive(e.target.value)}
                  placeholder="ex: Zo"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Merchandising Manager
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.merchandisingManager}
                  value={merchandisingManager}
                  onChange={(e) => setMerchandisingManager(e.target.value)}
                  placeholder="ex: Ravaka"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Factorie
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.factory}
                  value={factory}
                  onChange={(e) => setFactory(e.target.value)}
                  placeholder="ex: TANA, ABE, MRU"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Merchandiser
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.merchandiser}
                  value={merchandiser}
                  onChange={(e) => setMerchandiser(e.target.value)}
                  placeholder="ex: Nirilanto"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Sales Manager (opt.)
                </label>
                <input
                  type="text"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.salesManager}
                  value={salesManager}
                  onChange={(e) => setSalesManager(e.target.value)}
                  placeholder="Optionnel"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Remarque / Note interne
            </label>
            <input
              type="text"
              disabled={isLocked}
              maxLength={FIELD_LIMITS.notes}
              placeholder="Précision optionnelle..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Annuler
            </button>
            {!isLocked && (
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {submitting
                  ? 'Enregistrement...'
                  : initialEntry
                  ? 'Mettre à jour'
                  : 'Enregistrer la fiche'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

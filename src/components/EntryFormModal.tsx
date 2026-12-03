import React, { useEffect, useMemo, useState } from 'react';
import { X, Link2, GitBranch, Check, Plus, Trash2, Edit2 } from 'lucide-react';
import {
  CostOrdEntry,
  EntryStatus,
  EntryType,
  FIELD_LIMITS,
  OrgNode,
  TechMember,
  TechRoleType,
} from '../types/costOrd';
import { normalizeText } from '../data/orgHierarchySeed';
import { CrudComboField } from './CrudComboField';
import type { EditableOrgField } from './OrgNodeModal';

interface EntryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<CostOrdEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onQuickAddCustomer: (
    data: Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onQuickUpdateCustomer: (
    nodeId: string,
    data: Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onQuickDeleteCustomer: (customerName: string) => Promise<number>;
  onSaveTechMember: (payload: {
    roleType: TechRoleType;
    name: string;
    factory: string;
  }) => Promise<void>;
  onUpdateTechMember: (
    target: { id?: string; oldName: string; roleType: TechRoleType },
    payload: { name: string; factory: string }
  ) => Promise<void>;
  onDeleteTechMemberByName: (roleType: TechRoleType, name: string) => Promise<void>;
  onRenameOrgField: (field: EditableOrgField, oldValue: string, newValue: string) => Promise<void>;
  onClearOrgField: (
    field: 'salesManager' | 'customerMens' | 'customerLadies',
    value: string
  ) => Promise<void>;
  initialEntry?: CostOrdEntry | null;
  prefillLineage?: Partial<OrgNode> | null;
  orgNodes: OrgNode[];
  techMembers?: TechMember[];
  entries?: CostOrdEntry[];
  isAdmin: boolean;
}

const DEFAULT_SEASONS = ['S27', 'SS27', 'AW27', 'SS28', 'AW28'];
const CUSTOM_LISTS_KEY = 'cost_ord_custom_field_lists_v1';

interface CustomFieldLists {
  seasons: string[];
  colors: string[];
  fabrics: string[];
  removedSeasons: string[];
  removedColors: string[];
  removedFabrics: string[];
}

function loadCustomLists(): CustomFieldLists {
  try {
    const raw = localStorage.getItem(CUSTOM_LISTS_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        seasons: Array.isArray(p.seasons) ? p.seasons : [],
        colors: Array.isArray(p.colors) ? p.colors : [],
        fabrics: Array.isArray(p.fabrics) ? p.fabrics : [],
        removedSeasons: Array.isArray(p.removedSeasons) ? p.removedSeasons : [],
        removedColors: Array.isArray(p.removedColors) ? p.removedColors : [],
        removedFabrics: Array.isArray(p.removedFabrics) ? p.removedFabrics : [],
      };
    }
  } catch {
    // ignore
  }
  return {
    seasons: [],
    colors: [],
    fabrics: [],
    removedSeasons: [],
    removedColors: [],
    removedFabrics: [],
  };
}

export const EntryFormModal: React.FC<EntryFormModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onQuickAddCustomer,
  onQuickUpdateCustomer,
  onQuickDeleteCustomer,
  onSaveTechMember,
  onUpdateTechMember,
  onDeleteTechMemberByName,
  onRenameOrgField,
  onClearOrgField,
  initialEntry,
  prefillLineage,
  orgNodes,
  techMembers = [],
  entries = [],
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
  const [lineageGarmentTech, setLineageGarmentTech] = useState('');
  const [lineagePatternTech, setLineagePatternTech] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [customLists, setCustomLists] = useState<CustomFieldLists>(() => loadCustomLists());

  // Quick Add / Edit / Delete Customer inside modal
  const [customerPanelMode, setCustomerPanelMode] = useState<'none' | 'add' | 'edit'>('none');
  const [editingCustomerNodeId, setEditingCustomerNodeId] = useState<string | null>(null);
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] = useState(false);
  const [customerActionBusy, setCustomerActionBusy] = useState(false);
  const [customerActionNotice, setCustomerActionNotice] = useState('');

  const [custFormName, setCustFormName] = useState('');
  const [custFormMens, setCustFormMens] = useState('');
  const [custFormLadies, setCustFormLadies] = useState('');
  const [custFormSm, setCustFormSm] = useState('');
  const [custFormSe, setCustFormSe] = useState('');
  const [custFormMm, setCustFormMm] = useState('');
  const [custFormFactory, setCustFormFactory] = useState('');
  const [custFormMerch, setCustFormMerch] = useState('');
  const [custFormGarmentTech, setCustFormGarmentTech] = useState('');
  const [custFormPatternTech, setCustFormPatternTech] = useState('');

  const saveCustomLists = (next: CustomFieldLists) => {
    setCustomLists(next);
    try {
      localStorage.setItem(CUSTOM_LISTS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setCustomerPanelMode('none');
    setEditingCustomerNodeId(null);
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
      const matched = orgNodes.find(
        (n) =>
          normalizeText(n.customer) === normalizeText(initialEntry.customer) &&
          (!initialEntry.factory || normalizeText(n.factory) === normalizeText(initialEntry.factory))
      );
      setLineageGarmentTech(matched?.garmentTech || '');
      setLineagePatternTech(matched?.patternTech || '');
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
      setLineageGarmentTech(prefillLineage?.garmentTech || '');
      setLineagePatternTech(prefillLineage?.patternTech || '');
      setNotes('');
    }
  }, [isOpen, initialEntry, prefillLineage, todayIso, orgNodes]);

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
    const removedSeasonSet = new Set(customLists.removedSeasons.map(normalizeText));
    const removedColorSet = new Set(customLists.removedColors.map(normalizeText));
    const removedFabricSet = new Set(customLists.removedFabrics.map(normalizeText));

    return {
      seasons: uniq([
        ...DEFAULT_SEASONS,
        ...customLists.seasons,
        ...entries.map((e) => e.season),
      ]).filter((v) => !removedSeasonSet.has(normalizeText(v))),
      colors: uniq([
        ...customLists.colors,
        ...entries.map((e) => e.color),
      ]).filter((v) => !removedColorSet.has(normalizeText(v))),
      fabrics: uniq([
        ...customLists.fabrics,
        ...entries.map((e) => e.fabricType),
      ]).filter((v) => !removedFabricSet.has(normalizeText(v))),
      salesManagers: uniq(orgNodes.map((n) => n.salesManager)),
      salesExecutives: uniq(orgNodes.map((n) => n.salesExecutive)),
      managers: uniq(orgNodes.map((n) => n.merchandisingManager)),
      factories: uniq(['TANA', 'ABE', 'MRU', ...orgNodes.map((n) => n.factory)]),
      merchandisers: uniq(orgNodes.map((n) => n.merchandiser)),
      customerMensList: uniq(orgNodes.map((n) => n.customerMens)),
      customerLadiesList: uniq(orgNodes.map((n) => n.customerLadies)),
      garmentTechs: uniq([
        ...techMembers.filter((t) => t.roleType === 'garmentTech').map((t) => t.name),
        ...orgNodes.map((n) => n.garmentTech),
      ]),
      patternTechs: uniq([
        ...techMembers.filter((t) => t.roleType === 'patternTech').map((t) => t.name),
        ...orgNodes.map((n) => n.patternTech),
      ]),
    };
  }, [orgNodes, techMembers, entries, customLists]);

  const matchingBranches = useMemo(() => {
    const norm = normalizeText(customer);
    if (!norm) return [];
    return orgNodes.filter((n) => normalizeText(n.customer) === norm);
  }, [customer, orgNodes]);

  const activeMatchedNode = useMemo(() => {
    if (matchingBranches.length === 0) return null;
    if (matchingBranches.length === 1) return matchingBranches[0];
    return (
      matchingBranches.find(
        (b) =>
          normalizeText(b.factory) === normalizeText(factory) &&
          normalizeText(b.merchandiser) === normalizeText(merchandiser)
      ) || matchingBranches[0]
    );
  }, [matchingBranches, factory, merchandiser]);

  const findTechFactory = (roleType: TechRoleType, name: string, fallbackFac: string) => {
    const norm = normalizeText(name);
    const match = techMembers.find(
      (t) => t.roleType === roleType && normalizeText(t.name) === norm
    );
    return match?.factory || fallbackFac || 'TANA';
  };

  const applyBranch = (node: OrgNode) => {
    setCustomer(node.customer);
    setSalesManager(node.salesManager || '');
    setSalesExecutive(node.salesExecutive);
    setMerchandisingManager(node.merchandisingManager);
    setFactory(node.factory);
    setMerchandiser(node.merchandiser);
    setLineageGarmentTech(node.garmentTech || '');
    setLineagePatternTech(node.patternTech || '');
  };

  const handleCustomerChange = (val: string) => {
    setCustomer(val);
    setConfirmDeleteCustomer(false);
    setCustomerActionNotice('');
    const norm = normalizeText(val);
    const exactMatches = orgNodes.filter((n) => normalizeText(n.customer) === norm);
    if (exactMatches.length === 1) {
      applyBranch(exactMatches[0]);
    } else if (exactMatches.length > 1) {
      const first = exactMatches[0];
      setLineageGarmentTech(first.garmentTech || '');
      setLineagePatternTech(first.patternTech || '');
    }
  };

  const loadCustomerNodeIntoPanel = (node: OrgNode) => {
    setEditingCustomerNodeId(node.id);
    setCustFormName(node.customer);
    setCustFormMens(node.customerMens || '');
    setCustFormLadies(node.customerLadies || '');
    setCustFormSm(node.salesManager || '');
    setCustFormSe(node.salesExecutive);
    setCustFormMm(node.merchandisingManager);
    setCustFormFactory(node.factory);
    setCustFormMerch(node.merchandiser);
    setCustFormGarmentTech(node.garmentTech || '');
    setCustFormPatternTech(node.patternTech || '');
  };

  const handleToggleAddCustomer = () => {
    if (customerPanelMode === 'add') {
      setCustomerPanelMode('none');
      return;
    }
    setConfirmDeleteCustomer(false);
    setCustomerActionNotice('');
    setEditingCustomerNodeId(null);
    const alreadyExists = matchingBranches.length > 0;
    setCustFormName(alreadyExists ? '' : customer.trim());
    setCustFormMens('');
    setCustFormLadies('');
    setCustFormSm(salesManager.trim());
    setCustFormSe(salesExecutive.trim());
    setCustFormMm(merchandisingManager.trim());
    setCustFormFactory(factory.trim() || 'TANA');
    setCustFormMerch(merchandiser.trim());
    setCustFormGarmentTech(lineageGarmentTech.trim());
    setCustFormPatternTech(lineagePatternTech.trim());
    setCustomerPanelMode('add');
  };

  const handleToggleEditCustomer = () => {
    if (customerPanelMode === 'edit') {
      setCustomerPanelMode('none');
      return;
    }
    if (!activeMatchedNode) {
      setErrorMsg('Sélectionnez un customer existant à modifier, ou cliquez sur + pour le créer.');
      return;
    }
    setErrorMsg('');
    setConfirmDeleteCustomer(false);
    setCustomerActionNotice('');
    loadCustomerNodeIntoPanel(activeMatchedNode);
    setCustomerPanelMode('edit');
  };

  const handleConfirmCustomerPanel = async () => {
    const cleanName = custFormName.trim();
    if (!cleanName) {
      setErrorMsg('Saisissez le nom du customer.');
      return;
    }
    setErrorMsg('');
    setCustomerActionBusy(true);
    try {
      const resolvedSm = custFormSm.trim().slice(0, FIELD_LIMITS.salesManager);
      const resolvedSe = (custFormSe.trim() || 'À définir').slice(0, FIELD_LIMITS.salesExecutive);
      const resolvedMm = (custFormMm.trim() || 'À définir').slice(0, FIELD_LIMITS.merchandisingManager);
      const resolvedFactory = (custFormFactory.trim().toUpperCase() || 'TANA').slice(0, FIELD_LIMITS.factory);
      const resolvedMerch = (custFormMerch.trim() || 'À définir').slice(0, FIELD_LIMITS.merchandiser);
      const resolvedGt = custFormGarmentTech.trim().slice(0, FIELD_LIMITS.garmentTech);
      const resolvedPt = custFormPatternTech.trim().slice(0, FIELD_LIMITS.patternTech);

      const payload: Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
        salesManager: resolvedSm,
        salesExecutive: resolvedSe,
        merchandisingManager: resolvedMm,
        factory: resolvedFactory,
        merchandiser: resolvedMerch,
        customer: cleanName.slice(0, FIELD_LIMITS.customer),
        customerMens: custFormMens.trim().slice(0, FIELD_LIMITS.customerMens),
        customerLadies: custFormLadies.trim().slice(0, FIELD_LIMITS.customerLadies),
        garmentTech: resolvedGt,
        patternTech: resolvedPt,
      };

      if (customerPanelMode === 'edit' && editingCustomerNodeId) {
        await onQuickUpdateCustomer(editingCustomerNodeId, payload);
        setCustomerActionNotice(`Customer « ${cleanName} » mis à jour.`);
      } else {
        await onQuickAddCustomer(payload);
        setCustomerActionNotice(`Customer « ${cleanName} » ajouté et sélectionné.`);
      }

      setCustomer(cleanName);
      setSalesManager(resolvedSm);
      setSalesExecutive(resolvedSe);
      setMerchandisingManager(resolvedMm);
      setFactory(resolvedFactory);
      setMerchandiser(resolvedMerch);
      setLineageGarmentTech(resolvedGt);
      setLineagePatternTech(resolvedPt);
      setCustomerPanelMode('none');
      setEditingCustomerNodeId(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de l’enregistrement du customer.'
      );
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
    setCustomerPanelMode('none');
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
      setLineageGarmentTech('');
      setLineagePatternTech('');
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

  // Local list helpers for Saison / Couleur / Type Fabric
  const updateCustomList = (
    kind: 'seasons' | 'colors' | 'fabrics',
    action: 'add' | 'edit' | 'delete',
    val: string,
    oldVal?: string
  ) => {
    const removedKey =
      kind === 'seasons'
        ? 'removedSeasons'
        : kind === 'colors'
        ? 'removedColors'
        : 'removedFabrics';

    const next: CustomFieldLists = {
      ...customLists,
      [kind]: [...customLists[kind]],
      [removedKey]: [...customLists[removedKey]],
    };

    if (action === 'add') {
      const norm = normalizeText(val);
      if (!next[kind].some((x) => normalizeText(x) === norm)) {
        next[kind].push(val);
      }
      next[removedKey] = next[removedKey].filter((x) => normalizeText(x) !== norm);
    } else if (action === 'edit' && oldVal) {
      const oldNorm = normalizeText(oldVal);
      next[kind] = next[kind].map((x) => (normalizeText(x) === oldNorm ? val : x));
      if (!next[kind].some((x) => normalizeText(x) === normalizeText(val))) {
        next[kind].push(val);
      }
      next[removedKey] = next[removedKey].filter((x) => normalizeText(x) !== normalizeText(val));
    } else if (action === 'delete') {
      const norm = normalizeText(val);
      next[kind] = next[kind].filter((x) => normalizeText(x) !== norm);
      if (!next[removedKey].some((x) => normalizeText(x) === norm)) {
        next[removedKey].push(val);
      }
    }
    saveCustomLists(next);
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

      // Also sync Garment Tech / Pattern Tech to the active matched OrgNode if adjusted
      if (
        activeMatchedNode &&
        (lineageGarmentTech.trim() !== (activeMatchedNode.garmentTech || '') ||
          lineagePatternTech.trim() !== (activeMatchedNode.patternTech || ''))
      ) {
        await onQuickUpdateCustomer(activeMatchedNode.id, {
          salesManager: activeMatchedNode.salesManager || '',
          salesExecutive: activeMatchedNode.salesExecutive,
          merchandisingManager: activeMatchedNode.merchandisingManager,
          factory: activeMatchedNode.factory,
          merchandiser: activeMatchedNode.merchandiser,
          customer: activeMatchedNode.customer,
          customerMens: activeMatchedNode.customerMens || '',
          customerLadies: activeMatchedNode.customerLadies || '',
          garmentTech: lineageGarmentTech.trim().slice(0, FIELD_LIMITS.garmentTech),
          patternTech: lineagePatternTech.trim().slice(0, FIELD_LIMITS.patternTech),
        });
      }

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
        className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl overflow-hidden my-6 shadow-xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="entry-modal-title" className="text-lg font-semibold text-slate-900">
              {initialEntry ? 'Modifier la fiche Cost - Ord' : 'Nouvelle entrée Cost - Ord'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Renseignez le Costing ou l’Ordering terminé — chaque liste (Customer, Garment Tech, Pattern Tech, équipes) peut être ajoutée, modifiée ou supprimée directement.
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
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Date <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                required
                disabled={isLocked}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-[34px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700 font-mono-tabular"
              />
            </div>

            <CrudComboField
              label="Saison"
              required
              disabled={isLocked}
              value={season}
              onChange={setSeason}
              suggestions={orgSuggestions.seasons}
              datalistId="entry-season-suggestions"
              maxLength={FIELD_LIMITS.season}
              placeholder="ex: S27, SS27"
              onAddItem={async (name) => updateCustomList('seasons', 'add', name)}
              onEditItem={async (oldName, newName) =>
                updateCustomList('seasons', 'edit', newName, oldName)
              }
              onDeleteItem={async (name) => updateCustomList('seasons', 'delete', name)}
            />

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catégorie <span className="text-red-600">*</span>
              </label>
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-md h-[34px]">
                {(['Costing', 'Ordering'] as EntryType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    disabled={isLocked}
                    onClick={() => setEntryType(type)}
                    className={`text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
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
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Customer <span className="text-red-600">*</span>
              </label>
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  required
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.customer}
                  list="customer-suggestions"
                  placeholder="Sélectionner ou saisir un client..."
                  value={customer}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className="w-full min-w-0 h-[34px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                />
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={handleToggleAddCustomer}
                  title="Ajouter un nouveau customer"
                  aria-label="Ajouter un nouveau customer"
                  className={`h-[34px] w-[34px] shrink-0 inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer disabled:opacity-40 ${
                    customerPanelMode === 'add'
                      ? 'bg-indigo-700 text-white border-indigo-800'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-300 hover:bg-indigo-100'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isLocked || !activeMatchedNode}
                  onClick={handleToggleEditCustomer}
                  title={
                    activeMatchedNode
                      ? `Modifier le customer « ${activeMatchedNode.customer} »`
                      : 'Sélectionnez un customer existant pour le modifier'
                  }
                  aria-label="Modifier le customer"
                  className={`h-[34px] w-[34px] shrink-0 inline-flex items-center justify-center rounded-md border transition-colors cursor-pointer disabled:opacity-40 ${
                    customerPanelMode === 'edit'
                      ? 'bg-amber-600 text-white border-amber-700'
                      : 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  <Edit2 className="w-3.5 h-3.5" />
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
                  className="h-[34px] w-[34px] shrink-0 inline-flex items-center justify-center rounded-md border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <datalist id="customer-suggestions">
                {uniqueCustomers.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Statut journalier
              </label>
              <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-md h-[34px]">
                {(['En cours', 'Terminé', 'Validé'] as EntryStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={isLocked}
                    onClick={() => setStatus(st)}
                    className={`text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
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

          {customerPanelMode !== 'none' && (
            <div
              className={`p-4 border rounded-lg space-y-3 ${
                customerPanelMode === 'edit'
                  ? 'bg-amber-50/60 border-amber-300'
                  : 'bg-indigo-50/70 border-indigo-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {customerPanelMode === 'edit'
                    ? `Modifier le Customer « ${custFormName} »`
                    : 'Ajouter un nouveau Customer à la base'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCustomerPanelMode('none');
                    setEditingCustomerNodeId(null);
                  }}
                  aria-label="Fermer le panneau customer"
                  className="p-1 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {customerPanelMode === 'edit' && matchingBranches.length > 1 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-medium text-slate-700">Branche à modifier :</span>
                  {matchingBranches.map((branch) => (
                    <button
                      key={branch.id}
                      type="button"
                      onClick={() => loadCustomerNodeIntoPanel(branch)}
                      className={`px-2 py-0.5 rounded border cursor-pointer ${
                        editingCustomerNodeId === branch.id
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      {branch.factory} · {branch.merchandiser}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Nom du Customer *
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.customer}
                    value={custFormName}
                    onChange={(e) => setCustFormName(e.target.value)}
                    placeholder="ex: Celio Mens + Ladies"
                    className="w-full h-[30px] px-2.5 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
                  />
                </div>

                <CrudComboField
                  compact
                  label="Sales Manager (opt.)"
                  value={custFormSm}
                  onChange={setCustFormSm}
                  suggestions={orgSuggestions.salesManagers}
                  datalistId="quick-sm-list"
                  maxLength={FIELD_LIMITS.salesManager}
                  placeholder="Optionnel"
                  onEditItem={(oldVal, newVal) => onRenameOrgField('salesManager', oldVal, newVal)}
                  onDeleteItem={(val) => onClearOrgField('salesManager', val)}
                />

                <CrudComboField
                  compact
                  label="Customer Mens"
                  value={custFormMens}
                  onChange={setCustFormMens}
                  suggestions={orgSuggestions.customerMensList}
                  datalistId="quick-cmens-list"
                  maxLength={FIELD_LIMITS.customerMens}
                  placeholder="ex: Celio Mens"
                  onEditItem={(oldVal, newVal) => onRenameOrgField('customerMens', oldVal, newVal)}
                  onDeleteItem={(val) => onClearOrgField('customerMens', val)}
                />

                <CrudComboField
                  compact
                  label="Customer Ladies"
                  value={custFormLadies}
                  onChange={setCustFormLadies}
                  suggestions={orgSuggestions.customerLadiesList}
                  datalistId="quick-cladies-list"
                  maxLength={FIELD_LIMITS.customerLadies}
                  placeholder="ex: Celio Ladies"
                  onEditItem={(oldVal, newVal) => onRenameOrgField('customerLadies', oldVal, newVal)}
                  onDeleteItem={(val) => onClearOrgField('customerLadies', val)}
                />

                <CrudComboField
                  compact
                  label="Sales Executive"
                  value={custFormSe}
                  onChange={setCustFormSe}
                  suggestions={orgSuggestions.salesExecutives}
                  datalistId="quick-se-list"
                  maxLength={FIELD_LIMITS.salesExecutive}
                  placeholder="ex: Zo"
                  onEditItem={(oldVal, newVal) => onRenameOrgField('salesExecutive', oldVal, newVal)}
                  deleteConfirmHint="Effacer ce champ ?"
                />

                <CrudComboField
                  compact
                  label="Merch. Manager"
                  value={custFormMm}
                  onChange={setCustFormMm}
                  suggestions={orgSuggestions.managers}
                  datalistId="quick-mm-list"
                  maxLength={FIELD_LIMITS.merchandisingManager}
                  placeholder="ex: Ravaka"
                  onEditItem={(oldVal, newVal) =>
                    onRenameOrgField('merchandisingManager', oldVal, newVal)
                  }
                  deleteConfirmHint="Effacer ce champ ?"
                />

                <CrudComboField
                  compact
                  label="Factorie"
                  value={custFormFactory}
                  onChange={setCustFormFactory}
                  suggestions={orgSuggestions.factories}
                  datalistId="quick-fac-list"
                  maxLength={FIELD_LIMITS.factory}
                  placeholder="ex: TANA"
                  onEditItem={(oldVal, newVal) =>
                    onRenameOrgField('factory', oldVal, newVal.toUpperCase())
                  }
                  deleteConfirmHint="Effacer ce champ ?"
                />

                <CrudComboField
                  compact
                  label="Merchandiser"
                  value={custFormMerch}
                  onChange={setCustFormMerch}
                  suggestions={orgSuggestions.merchandisers}
                  datalistId="quick-merch-list"
                  maxLength={FIELD_LIMITS.merchandiser}
                  placeholder="ex: Nirilanto"
                  onEditItem={(oldVal, newVal) => onRenameOrgField('merchandiser', oldVal, newVal)}
                  deleteConfirmHint="Effacer ce champ ?"
                />

                <CrudComboField
                  compact
                  label="Garment Tech"
                  value={custFormGarmentTech}
                  onChange={setCustFormGarmentTech}
                  suggestions={orgSuggestions.garmentTechs}
                  datalistId="quick-gt-list"
                  maxLength={FIELD_LIMITS.garmentTech}
                  placeholder="Sélectionner ou ajouter..."
                  showFactoryInCrud
                  defaultFactory={custFormFactory || 'TANA'}
                  getCurrentFactory={(name) =>
                    findTechFactory('garmentTech', name, custFormFactory || 'TANA')
                  }
                  onAddItem={(name, fac) =>
                    onSaveTechMember({
                      roleType: 'garmentTech',
                      name,
                      factory: fac || custFormFactory || 'TANA',
                    })
                  }
                  onEditItem={(oldName, newName, fac) =>
                    onUpdateTechMember(
                      { oldName, roleType: 'garmentTech' },
                      { name: newName, factory: fac || custFormFactory || 'TANA' }
                    )
                  }
                  onDeleteItem={(name) => onDeleteTechMemberByName('garmentTech', name)}
                />

                <CrudComboField
                  compact
                  label="Pattern Tech"
                  value={custFormPatternTech}
                  onChange={setCustFormPatternTech}
                  suggestions={orgSuggestions.patternTechs}
                  datalistId="quick-pt-list"
                  maxLength={FIELD_LIMITS.patternTech}
                  placeholder="Sélectionner ou ajouter..."
                  showFactoryInCrud
                  defaultFactory={custFormFactory || 'TANA'}
                  getCurrentFactory={(name) =>
                    findTechFactory('patternTech', name, custFormFactory || 'TANA')
                  }
                  onAddItem={(name, fac) =>
                    onSaveTechMember({
                      roleType: 'patternTech',
                      name,
                      factory: fac || custFormFactory || 'TANA',
                    })
                  }
                  onEditItem={(oldName, newName, fac) =>
                    onUpdateTechMember(
                      { oldName, roleType: 'patternTech' },
                      { name: newName, factory: fac || custFormFactory || 'TANA' }
                    )
                  }
                  onDeleteItem={(name) => onDeleteTechMemberByName('patternTech', name)}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCustomerPanelMode('none');
                    setEditingCustomerNodeId(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={customerActionBusy}
                  onClick={handleConfirmCustomerPanel}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white rounded-md disabled:opacity-50 cursor-pointer ${
                    customerPanelMode === 'edit'
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-indigo-700 hover:bg-indigo-800'
                  }`}
                >
                  {customerPanelMode === 'edit' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  {customerActionBusy
                    ? 'Enregistrement...'
                    : customerPanelMode === 'edit'
                    ? 'Enregistrer les modifications'
                    : 'Ajouter le customer'}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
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
                className="w-full h-[34px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
              />
            </div>

            <CrudComboField
              label="Couleur"
              disabled={isLocked}
              value={color}
              onChange={setColor}
              suggestions={orgSuggestions.colors}
              datalistId="entry-color-suggestions"
              maxLength={FIELD_LIMITS.color}
              placeholder="ex: Navy, Ecru"
              onAddItem={async (name) => updateCustomList('colors', 'add', name)}
              onEditItem={async (oldName, newName) =>
                updateCustomList('colors', 'edit', newName, oldName)
              }
              onDeleteItem={async (name) => updateCustomList('colors', 'delete', name)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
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
                className="w-full h-[34px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 font-mono-tabular focus:outline-none focus:border-indigo-700"
              />
            </div>

            <CrudComboField
              className="sm:col-span-2"
              label="Type Fabric"
              disabled={isLocked}
              value={fabricType}
              onChange={setFabricType}
              suggestions={orgSuggestions.fabrics}
              datalistId="entry-fabric-suggestions"
              maxLength={FIELD_LIMITS.fabricType}
              placeholder="ex: Check 2.4 cm, plain PD"
              onAddItem={async (name) => updateCustomList('fabrics', 'add', name)}
              onEditItem={async (oldName, newName) =>
                updateCustomList('fabrics', 'edit', newName, oldName)
              }
              onDeleteItem={async (name) => updateCustomList('fabrics', 'delete', name)}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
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
                className="w-full h-[34px] pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800">
                Rattachement Généalogique & Tech (auto-complété ou ajustable)
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CrudComboField
                compact
                label="Sales Executive"
                disabled={isLocked}
                value={salesExecutive}
                onChange={setSalesExecutive}
                suggestions={orgSuggestions.salesExecutives}
                datalistId="entry-se-list"
                maxLength={FIELD_LIMITS.salesExecutive}
                placeholder="ex: Zo"
                onEditItem={(oldVal, newVal) => onRenameOrgField('salesExecutive', oldVal, newVal)}
                deleteConfirmHint="Effacer ce champ sur la fiche ?"
              />

              <CrudComboField
                compact
                label="Merchandising Manager"
                disabled={isLocked}
                value={merchandisingManager}
                onChange={setMerchandisingManager}
                suggestions={orgSuggestions.managers}
                datalistId="entry-mm-list"
                maxLength={FIELD_LIMITS.merchandisingManager}
                placeholder="ex: Ravaka"
                onEditItem={(oldVal, newVal) =>
                  onRenameOrgField('merchandisingManager', oldVal, newVal)
                }
                deleteConfirmHint="Effacer ce champ sur la fiche ?"
              />

              <CrudComboField
                compact
                label="Factorie"
                disabled={isLocked}
                value={factory}
                onChange={setFactory}
                suggestions={orgSuggestions.factories}
                datalistId="entry-fac-list"
                maxLength={FIELD_LIMITS.factory}
                placeholder="ex: TANA, ABE, MRU"
                onEditItem={(oldVal, newVal) =>
                  onRenameOrgField('factory', oldVal, newVal.toUpperCase())
                }
                deleteConfirmHint="Effacer ce champ sur la fiche ?"
              />

              <CrudComboField
                compact
                label="Merchandiser"
                disabled={isLocked}
                value={merchandiser}
                onChange={setMerchandiser}
                suggestions={orgSuggestions.merchandisers}
                datalistId="entry-merch-list"
                maxLength={FIELD_LIMITS.merchandiser}
                placeholder="ex: Nirilanto"
                onEditItem={(oldVal, newVal) => onRenameOrgField('merchandiser', oldVal, newVal)}
                deleteConfirmHint="Effacer ce champ sur la fiche ?"
              />

              <CrudComboField
                compact
                label="Garment Tech"
                disabled={isLocked}
                value={lineageGarmentTech}
                onChange={setLineageGarmentTech}
                suggestions={orgSuggestions.garmentTechs}
                datalistId="entry-gt-list"
                maxLength={FIELD_LIMITS.garmentTech}
                placeholder="Sélectionner ou ajouter..."
                showFactoryInCrud
                defaultFactory={factory || 'TANA'}
                getCurrentFactory={(name) =>
                  findTechFactory('garmentTech', name, factory || 'TANA')
                }
                onAddItem={(name, fac) =>
                  onSaveTechMember({
                    roleType: 'garmentTech',
                    name,
                    factory: fac || factory || 'TANA',
                  })
                }
                onEditItem={(oldName, newName, fac) =>
                  onUpdateTechMember(
                    { oldName, roleType: 'garmentTech' },
                    { name: newName, factory: fac || factory || 'TANA' }
                  )
                }
                onDeleteItem={(name) => onDeleteTechMemberByName('garmentTech', name)}
              />

              <CrudComboField
                compact
                label="Pattern Tech"
                disabled={isLocked}
                value={lineagePatternTech}
                onChange={setLineagePatternTech}
                suggestions={orgSuggestions.patternTechs}
                datalistId="entry-pt-list"
                maxLength={FIELD_LIMITS.patternTech}
                placeholder="Sélectionner ou ajouter..."
                showFactoryInCrud
                defaultFactory={factory || 'TANA'}
                getCurrentFactory={(name) =>
                  findTechFactory('patternTech', name, factory || 'TANA')
                }
                onAddItem={(name, fac) =>
                  onSaveTechMember({
                    roleType: 'patternTech',
                    name,
                    factory: fac || factory || 'TANA',
                  })
                }
                onEditItem={(oldName, newName, fac) =>
                  onUpdateTechMember(
                    { oldName, roleType: 'patternTech' },
                    { name: newName, factory: fac || factory || 'TANA' }
                  )
                }
                onDeleteItem={(name) => onDeleteTechMemberByName('patternTech', name)}
              />

              <CrudComboField
                compact
                className="sm:col-span-2"
                label="Sales Manager (opt.)"
                disabled={isLocked}
                value={salesManager}
                onChange={setSalesManager}
                suggestions={orgSuggestions.salesManagers}
                datalistId="entry-sm-list"
                maxLength={FIELD_LIMITS.salesManager}
                placeholder="Optionnel"
                onEditItem={(oldVal, newVal) => onRenameOrgField('salesManager', oldVal, newVal)}
                onDeleteItem={(val) => onClearOrgField('salesManager', val)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Remarque / Note interne
            </label>
            <input
              type="text"
              disabled={isLocked}
              maxLength={FIELD_LIMITS.notes}
              placeholder="Précision optionnelle..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full h-[34px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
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


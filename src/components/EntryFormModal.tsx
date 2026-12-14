import React, { useEffect, useMemo, useState } from 'react';
import { X, Link2, GitBranch, Check, Plus, Trash2, Edit2 } from 'lucide-react';
import {
  CostOrdEntry,
  EntryStatus,
  EntryType,
  FIELD_LIMITS,
  OrgNode,
  TechMember,
  TechRelation,
  TechRoleType,
} from '../types/costOrd';
import {
  doesTechRelationMatchCustomer,
  doesTextMatchCustomerAlias,
  normalizeText,
} from '../data/orgHierarchySeed';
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
  onRenameEntryField?: (
    field: 'season' | 'fabricType',
    oldValue: string,
    newValue: string
  ) => Promise<void>;
  onClearOrgField: (
    field: 'salesManager' | 'customerMens' | 'customerLadies',
    value: string
  ) => Promise<void>;
  initialEntry?: CostOrdEntry | null;
  prefillLineage?: Partial<OrgNode> | null;
  orgNodes: OrgNode[];
  techMembers?: TechMember[];
  techRelations?: TechRelation[];
  entries?: CostOrdEntry[];
  isAdmin: boolean;
  zoomed?: boolean;
  zoomSubtitle?: string;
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
  onRenameEntryField,
  onClearOrgField,
  initialEntry,
  prefillLineage,
  orgNodes,
  techMembers = [],
  techRelations = [],
  entries = [],
  isAdmin,
  zoomed = false,
  zoomSubtitle,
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

  const resolveCustomerTech = (custName: string, facHint?: string) => {
    const normCust = normalizeText(custName);
    if (!normCust) return { gt: '', pt: '' };

    const exactNode =
      orgNodes.find(
        (n) =>
          normalizeText(n.customer) === normCust &&
          (!facHint || normalizeText(n.factory) === normalizeText(facHint))
      ) || orgNodes.find((n) => normalizeText(n.customer) === normCust);

    if (exactNode && (exactNode.garmentTech || exactNode.patternTech)) {
      return {
        gt: exactNode.garmentTech || '',
        pt: exactNode.patternTech || '',
      };
    }

    const aliasNode = orgNodes.find(
      (n) =>
        doesTextMatchCustomerAlias(n.customer, custName) &&
        (Boolean(n.garmentTech) || Boolean(n.patternTech))
    );
    if (aliasNode) {
      return {
        gt: aliasNode.garmentTech || '',
        pt: aliasNode.patternTech || '',
      };
    }

    const relMatches = techRelations.filter((r) => doesTechRelationMatchCustomer(r, custName));
    if (relMatches.length > 0) {
      const gts = Array.from(new Set(relMatches.map((r) => r.garmentTech).filter(Boolean)));
      const pts = Array.from(new Set(relMatches.map((r) => r.patternTech).filter(Boolean)));
      return {
        gt: gts.join(' / '),
        pt: pts.join(' / '),
      };
    }

    return { gt: '', pt: '' };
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
      const resolvedTech = resolveCustomerTech(initialEntry.customer, initialEntry.factory);
      setLineageGarmentTech(resolvedTech.gt);
      setLineagePatternTech(resolvedTech.pt);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        ...techRelations.map((r) => r.garmentTech),
        ...orgNodes.map((n) => n.garmentTech),
      ]),
      patternTechs: uniq([
        ...techMembers.filter((t) => t.roleType === 'patternTech').map((t) => t.name),
        ...techRelations.map((r) => r.patternTech),
        ...orgNodes.map((n) => n.patternTech),
      ]),
    };
  }, [orgNodes, techMembers, techRelations, entries, customLists]);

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
    const resolved = resolveCustomerTech(node.customer, node.factory);
    setLineageGarmentTech(node.garmentTech || resolved.gt || '');
    setLineagePatternTech(node.patternTech || resolved.pt || '');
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
      const resolved = resolveCustomerTech(first.customer, first.factory);
      setLineageGarmentTech(first.garmentTech || resolved.gt || '');
      setLineagePatternTech(first.patternTech || resolved.pt || '');
    } else if (norm.length >= 3) {
      const resolved = resolveCustomerTech(val);
      if (resolved.gt) setLineageGarmentTech(resolved.gt);
      if (resolved.pt) setLineagePatternTech(resolved.pt);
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
    const targetNode =
      activeMatchedNode ||
      orgNodes.find((n) => doesTextMatchCustomerAlias(n.customer, customer)) ||
      orgNodes[0];

    if (!targetNode) {
      setErrorMsg('Aucun customer enregistré à modifier. Cliquez sur + pour en créer un.');
      return;
    }
    setErrorMsg('');
    setConfirmDeleteCustomer(false);
    setCustomerActionNotice('');
    loadCustomerNodeIntoPanel(targetNode);
    setCustomerPanelMode('edit');
  };

  const ensureTechMemberSaved = async (
    roleType: TechRoleType,
    rawName: string,
    fac: string
  ) => {
    const clean = rawName.trim().slice(0, FIELD_LIMITS.techName);
    if (!clean) return;
    const exists = techMembers.some(
      (t) => t.roleType === roleType && normalizeText(t.name) === normalizeText(clean)
    );
    if (!exists) {
      await onSaveTechMember({
        roleType,
        name: clean,
        factory: (fac.trim().toUpperCase() || 'TANA').slice(0, FIELD_LIMITS.factory),
      });
    }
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
      const resolvedMm = (custFormMm.trim() || 'À définir').slice(
        0,
        FIELD_LIMITS.merchandisingManager
      );
      const resolvedFactory = (custFormFactory.trim().toUpperCase() || 'TANA').slice(
        0,
        FIELD_LIMITS.factory
      );
      const resolvedMerch = (custFormMerch.trim() || 'À définir').slice(
        0,
        FIELD_LIMITS.merchandiser
      );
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

      await ensureTechMemberSaved('garmentTech', resolvedGt, resolvedFactory);
      await ensureTechMemberSaved('patternTech', resolvedPt, resolvedFactory);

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
      setErrorMsg(
        err instanceof Error ? err.message : 'Erreur lors de la suppression du customer.'
      );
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
      if (norm && !next[kind].some((x) => normalizeText(x) === norm)) {
        next[kind].push(val);
      }
      next[removedKey] = next[removedKey].filter((x) => normalizeText(x) !== norm);
    } else if (action === 'edit' && oldVal) {
      const oldNorm = normalizeText(oldVal);
      next[kind] = next[kind].map((x) => (normalizeText(x) === oldNorm ? val : x));
      if (!next[kind].some((x) => normalizeText(x) === normalizeText(val))) {
        next[kind].push(val);
      }
      if (oldNorm !== normalizeText(val) && !next[removedKey].some((x) => normalizeText(x) === oldNorm)) {
        next[removedKey].push(oldVal);
      }
      next[removedKey] = next[removedKey].filter((x) => normalizeText(x) !== normalizeText(val));
      if (onRenameEntryField && (kind === 'seasons' || kind === 'fabrics')) {
        void onRenameEntryField(kind === 'seasons' ? 'season' : 'fabricType', oldVal, val);
      }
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
      const cleanSeason = season.trim().slice(0, FIELD_LIMITS.season);
      const cleanCustomer = customer.trim().slice(0, FIELD_LIMITS.customer);
      const cleanFabric = fabricType.trim().slice(0, FIELD_LIMITS.fabricType);
      const cleanFactory = factory.trim().slice(0, FIELD_LIMITS.factory);
      const cleanGt = lineageGarmentTech.trim().slice(0, FIELD_LIMITS.garmentTech);
      const cleanPt = lineagePatternTech.trim().slice(0, FIELD_LIMITS.patternTech);

      await onSave({
        date,
        season: cleanSeason,
        customer: cleanCustomer,
        style: style.trim().slice(0, FIELD_LIMITS.style),
        color: color.trim().slice(0, FIELD_LIMITS.color),
        entryType,
        status,
        cu: parsedCu,
        fabricType: cleanFabric,
        url: url.trim().slice(0, FIELD_LIMITS.url),
        salesManager: salesManager.trim().slice(0, FIELD_LIMITS.salesManager),
        salesExecutive: salesExecutive.trim().slice(0, FIELD_LIMITS.salesExecutive),
        merchandisingManager: merchandisingManager.trim().slice(0, FIELD_LIMITS.merchandisingManager),
        factory: cleanFactory,
        merchandiser: merchandiser.trim().slice(0, FIELD_LIMITS.merchandiser),
        notes: notes.trim().slice(0, FIELD_LIMITS.notes),
      });

      // Remember newly typed season / fabric automatically
      if (cleanSeason) updateCustomList('seasons', 'add', cleanSeason);
      if (cleanFabric) updateCustomList('fabrics', 'add', cleanFabric);

      // Automatically save newly typed Garment Tech / Pattern Tech to the roster
      const techFactory = cleanFactory || 'TANA';
      await ensureTechMemberSaved('garmentTech', cleanGt, techFactory);
      await ensureTechMemberSaved('patternTech', cleanPt, techFactory);

      // Sync Garment Tech / Pattern Tech / Lineage with Customer OrgNode
      if (activeMatchedNode) {
        if (
          cleanGt !== (activeMatchedNode.garmentTech || '') ||
          cleanPt !== (activeMatchedNode.patternTech || '') ||
          (salesExecutive.trim() && salesExecutive.trim() !== activeMatchedNode.salesExecutive) ||
          (merchandisingManager.trim() &&
            merchandisingManager.trim() !== activeMatchedNode.merchandisingManager) ||
          (cleanFactory && cleanFactory !== activeMatchedNode.factory) ||
          (merchandiser.trim() && merchandiser.trim() !== activeMatchedNode.merchandiser) ||
          salesManager.trim() !== (activeMatchedNode.salesManager || '')
        ) {
          await onQuickUpdateCustomer(activeMatchedNode.id, {
            salesManager: salesManager.trim().slice(0, FIELD_LIMITS.salesManager),
            salesExecutive: (salesExecutive.trim() || activeMatchedNode.salesExecutive).slice(
              0,
              FIELD_LIMITS.salesExecutive
            ),
            merchandisingManager: (
              merchandisingManager.trim() || activeMatchedNode.merchandisingManager
            ).slice(0, FIELD_LIMITS.merchandisingManager),
            factory: (cleanFactory || activeMatchedNode.factory).slice(0, FIELD_LIMITS.factory),
            merchandiser: (merchandiser.trim() || activeMatchedNode.merchandiser).slice(
              0,
              FIELD_LIMITS.merchandiser
            ),
            customer: activeMatchedNode.customer,
            customerMens: activeMatchedNode.customerMens || '',
            customerLadies: activeMatchedNode.customerLadies || '',
            garmentTech: cleanGt,
            patternTech: cleanPt,
          });
        }
      } else if (
        cleanGt ||
        cleanPt ||
        salesExecutive.trim() ||
        merchandisingManager.trim() ||
        merchandiser.trim()
      ) {
        await onQuickAddCustomer({
          salesManager: salesManager.trim().slice(0, FIELD_LIMITS.salesManager),
          salesExecutive: (salesExecutive.trim() || 'À définir').slice(
            0,
            FIELD_LIMITS.salesExecutive
          ),
          merchandisingManager: (merchandisingManager.trim() || 'À définir').slice(
            0,
            FIELD_LIMITS.merchandisingManager
          ),
          factory: (cleanFactory.toUpperCase() || 'TANA').slice(0, FIELD_LIMITS.factory),
          merchandiser: (merchandiser.trim() || 'À définir').slice(0, FIELD_LIMITS.merchandiser),
          customer: cleanCustomer,
          customerMens: '',
          customerLadies: '',
          garmentTech: cleanGt,
          patternTech: cleanPt,
        });
      }

      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’enregistrement.');
    } finally {
      setSubmitting(false);
    }
  };

  const lblCls = zoomed
    ? 'block text-xs font-semibold text-slate-800 mb-1 leading-tight'
    : 'block text-[10px] font-medium text-slate-700 mb-0.5 leading-tight';
  const inpCls = zoomed
    ? 'h-9 px-3 py-1.5 text-sm rounded-lg'
    : 'h-[24px] px-2 py-0.5 text-[11px] rounded';
  const segWrapCls = zoomed ? 'h-9 rounded-lg' : 'h-[24px] rounded';
  const segBtnCls = zoomed ? 'text-xs' : 'text-[10px]';
  const custBtnSize = zoomed ? 'h-9 w-9 rounded-lg' : 'h-[24px] w-[24px] rounded';
  const custIconSize = zoomed ? 'w-4 h-4' : 'w-3 h-3';
  const gridGap = zoomed ? 'gap-3' : 'gap-2';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 overflow-y-auto ${
        zoomed ? 'bg-slate-900/65 backdrop-blur-sm' : 'bg-slate-900/50 backdrop-blur-[3px]'
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="entry-modal-title"
        className={`bg-white border border-slate-200/90 rounded-2xl w-full overflow-hidden my-3 surface-3d transition-all ${
          zoomed ? 'max-w-5xl ring-4 ring-blue-400/35' : 'max-w-2xl'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b border-blue-900/60 table-head-3d ${
            zoomed ? 'px-6 py-3.5' : 'px-4 py-2.5'
          }`}
        >
          <div className="min-w-0">
            <h2
              id="entry-modal-title"
              className={`font-semibold text-white leading-tight ${
                zoomed ? 'text-lg font-bold' : 'text-sm'
              }`}
            >
              {zoomed
                ? `Compléter la fiche effectuée · ${customer || ''} ${style ? `(${style})` : ''}`
                : initialEntry
                ? 'Modifier la fiche Cost - Ord'
                : 'Nouvelle entrée Cost - Ord'}
            </h2>
            <p className={`text-blue-100/85 truncate ${zoomed ? 'text-xs mt-0.5' : 'text-[10px]'}`}>
              Costing, Ordering, Lining ou Contrast — ajout, modification et suppression directe sur chaque liste.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 text-blue-100 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <X className={zoomed ? 'w-5 h-5' : 'w-4 h-4'} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className={`${
            zoomed ? 'p-5 space-y-3.5 max-h-[88vh]' : 'p-3 space-y-2 max-h-[86vh]'
          } overflow-y-auto`}
        >
          {zoomed && (
            <div className="px-3.5 py-2.5 bg-gradient-to-r from-emerald-50 via-sky-50 to-blue-50 border border-emerald-300/90 rounded-xl text-xs font-semibold text-emerald-950 flex items-center gap-2 shadow-xs">
              <Check className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {zoomSubtitle ||
                  'Tâche terminée ajoutée au suivi des travaux effectués — Complétez le CU, le Type Fabric, le Lien URL et les informations restantes.'}
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded">
              {errorMsg}
            </div>
          )}

          {isLocked && (
            <div className="p-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded">
              Cette entrée est au statut Validé et ne peut être modifiée que par un administrateur.
            </div>
          )}

          <div className={`grid grid-cols-1 sm:grid-cols-12 ${gridGap}`}>
            <div className="sm:col-span-3">
              <label className={lblCls}>
                Date <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                required
                disabled={isLocked}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={`w-full border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-indigo-700 font-mono-tabular ${inpCls}`}
              />
            </div>

            <CrudComboField
              compact={!zoomed}
              zoomed={zoomed}
              className="sm:col-span-4"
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

            <div className="sm:col-span-5">
              <label className={lblCls}>
                Catégorie <span className="text-red-600">*</span>
              </label>
              <div className={`grid grid-cols-4 gap-0.5 p-0.5 bg-slate-100 ${segWrapCls}`}>
                {(['Costing', 'Ordering', 'Lining', 'Contrast'] as EntryType[]).map((type) => {
                  const activeStyle =
                    type === 'Costing'
                      ? 'bg-yellow-300 text-yellow-950 border border-yellow-500 shadow-xs'
                      : type === 'Ordering'
                      ? 'bg-green-200 text-green-950 border border-green-500 shadow-xs'
                      : type === 'Lining'
                      ? 'bg-cyan-300 text-cyan-950 border border-cyan-500 shadow-xs'
                      : 'bg-fuchsia-300 text-fuchsia-950 border border-fuchsia-500 shadow-xs';
                  return (
                    <button
                      key={type}
                      type="button"
                      disabled={isLocked}
                      onClick={() => setEntryType(type)}
                      className={`${segBtnCls} font-bold rounded transition-colors cursor-pointer whitespace-nowrap px-0.5 leading-none ${
                        entryType === type
                          ? activeStyle
                          : 'text-slate-600 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-2 ${gridGap}`}>
            <div>
              <label className={lblCls}>
                Customer <span className="text-red-600">*</span>
              </label>
              <div className={`flex items-center ${zoomed ? 'gap-1.5' : 'gap-0.5'}`}>
                <input
                  type="text"
                  required
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.customer}
                  list="customer-suggestions"
                  placeholder="Sélectionner ou saisir un client..."
                  value={customer}
                  onChange={(e) => handleCustomerChange(e.target.value)}
                  className={`w-full min-w-0 border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-indigo-700 ${inpCls}`}
                />
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={handleToggleAddCustomer}
                  title="Ajouter un nouveau customer"
                  aria-label="Ajouter un nouveau customer"
                  className={`${custBtnSize} shrink-0 inline-flex items-center justify-center border transition-colors cursor-pointer disabled:opacity-40 ${
                    customerPanelMode === 'add'
                      ? 'bg-indigo-700 text-white border-indigo-800'
                      : 'bg-indigo-50 text-indigo-700 border-indigo-300 hover:bg-indigo-100'
                  }`}
                >
                  <Plus className={custIconSize} />
                </button>
                <button
                  type="button"
                  disabled={isLocked || orgNodes.length === 0}
                  onClick={handleToggleEditCustomer}
                  title={
                    activeMatchedNode
                      ? `Modifier le customer « ${activeMatchedNode.customer} »`
                      : 'Modifier un customer existant de la liste'
                  }
                  aria-label="Modifier le customer"
                  className={`${custBtnSize} shrink-0 inline-flex items-center justify-center border transition-colors cursor-pointer disabled:opacity-40 ${
                    customerPanelMode === 'edit'
                      ? 'bg-amber-600 text-white border-amber-700'
                      : 'bg-amber-50 text-amber-700 border-amber-300 hover:bg-amber-100'
                  }`}
                >
                  <Edit2 className={custIconSize} />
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
                  className={`${custBtnSize} shrink-0 inline-flex items-center justify-center border border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-40 transition-colors cursor-pointer`}
                >
                  <Trash2 className={custIconSize} />
                </button>
              </div>
              <datalist id="customer-suggestions">
                {uniqueCustomers.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label className={lblCls}>
                Statut journalier
              </label>
              <div className={`grid grid-cols-3 gap-0.5 p-0.5 bg-slate-100 border border-slate-200 ${segWrapCls}`}>
                {(['En cours', 'Terminé', 'Validé'] as EntryStatus[]).map((st) => {
                  const activeCls =
                    st === 'En cours'
                      ? 'bg-gradient-to-b from-amber-100 to-orange-200 text-amber-950 border border-amber-400 shadow-xs'
                      : st === 'Terminé'
                      ? 'bg-gradient-to-b from-emerald-100 to-emerald-200 text-emerald-950 border border-emerald-400 shadow-xs'
                      : 'bg-gradient-to-b from-emerald-500 to-emerald-700 text-white border border-emerald-700 shadow-xs';
                  return (
                    <button
                      key={st}
                      type="button"
                      disabled={isLocked}
                      onClick={() => setStatus(st)}
                      className={`${segBtnCls} font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap leading-none ${
                        status === st
                          ? activeCls
                          : 'text-slate-600 hover:text-slate-900 border border-transparent'
                      }`}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {customerActionNotice && (
            <div className="px-2.5 py-1 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded">
              {customerActionNotice}
            </div>
          )}

          {confirmDeleteCustomer && (
            <div className="p-2 bg-rose-50 border border-rose-300 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-rose-900">
                Supprimer « {customer.trim()} » ({matchingBranches.length} rattachement
                {matchingBranches.length > 1 ? 's' : ''}) ?
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={customerActionBusy}
                  onClick={() => setConfirmDeleteCustomer(false)}
                  className="px-2 py-0.5 text-[10px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={customerActionBusy}
                  onClick={handleConfirmDeleteCustomer}
                  className="px-2 py-0.5 text-[10px] font-semibold text-white bg-rose-600 rounded hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                >
                  {customerActionBusy ? '...' : 'Confirmer'}
                </button>
              </div>
            </div>
          )}

          {customerPanelMode !== 'none' && (
            <div
              className={`p-2.5 border rounded-lg space-y-2 ${
                customerPanelMode === 'edit'
                  ? 'bg-amber-50/60 border-amber-300'
                  : 'bg-indigo-50/70 border-indigo-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-900">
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
                  className="p-0.5 text-slate-500 hover:text-slate-900 rounded cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {customerPanelMode === 'edit' && orgNodes.length > 0 && (
                <div className="flex items-center gap-1.5 text-[10px]">
                  <span className="font-medium text-slate-700 shrink-0">Fiche :</span>
                  <select
                    aria-label="Sélectionner le customer à modifier"
                    value={editingCustomerNodeId || ''}
                    onChange={(e) => {
                      const found = orgNodes.find((n) => n.id === e.target.value);
                      if (found) loadCustomerNodeIntoPanel(found);
                    }}
                    className="flex-1 h-[22px] px-1.5 text-[11px] border border-amber-300 rounded bg-white text-slate-900"
                  >
                    {orgNodes.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.customer} ({branch.factory} · {branch.merchandiser})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] font-medium text-slate-700 mb-0.5 leading-tight">
                    Nom du Customer *
                  </label>
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.customer}
                    value={custFormName}
                    onChange={(e) => setCustFormName(e.target.value)}
                    placeholder="ex: Celio Mens + Ladies"
                    className="w-full h-[22px] px-1.5 py-0 text-[11px] border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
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

              <div className="flex items-center justify-end gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setCustomerPanelMode('none');
                    setEditingCustomerNodeId(null);
                  }}
                  className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={customerActionBusy}
                  onClick={handleConfirmCustomerPanel}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg disabled:opacity-50 cursor-pointer ${
                    customerPanelMode === 'edit'
                      ? 'bg-gradient-to-b from-amber-500 to-amber-600 text-white shadow-[0_2px_0_0_#b45309] hover:brightness-105'
                      : 'btn-3d-electric'
                  }`}
                >
                  {customerPanelMode === 'edit' ? (
                    <Check className="w-3 h-3" />
                  ) : (
                    <Plus className="w-3 h-3" />
                  )}
                  {customerActionBusy
                    ? 'Enregistrement...'
                    : customerPanelMode === 'edit'
                    ? 'Enregistrer'
                    : 'Ajouter'}
                </button>
              </div>
            </div>
          )}

          {matchingBranches.length > 1 && (
            <div className="p-2 bg-slate-50 border border-slate-200 rounded space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
                <GitBranch className="w-3 h-3 text-blue-700" />
                <span>Ce client existe sur plusieurs usines/équipes :</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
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
                      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] rounded border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-slate-900'
                      }`}
                    >
                      {selected && <Check className="w-2.5 h-2.5" />}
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

          <div className={`grid grid-cols-1 sm:grid-cols-12 ${gridGap}`}>
            <div className="sm:col-span-5">
              <label className={lblCls}>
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
                className={`w-full border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-indigo-700 ${inpCls}`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={lblCls}>
                CU (Conso.)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                autoFocus={zoomed}
                disabled={isLocked}
                placeholder="1.70"
                value={cu}
                onChange={(e) => setCu(e.target.value)}
                className={`w-full border font-mono-tabular focus:outline-none focus:border-indigo-700 text-slate-900 ${inpCls} ${
                  zoomed && (!cu.trim() || Number(cu) === 0)
                    ? 'border-amber-400 ring-2 ring-amber-200/70 bg-amber-50/40'
                    : 'border-slate-300 bg-white'
                }`}
              />
            </div>

            <CrudComboField
              compact={!zoomed}
              zoomed={zoomed}
              className="sm:col-span-5"
              label="Type Fabric"
              disabled={isLocked}
              value={fabricType}
              onChange={setFabricType}
              suggestions={orgSuggestions.fabrics}
              datalistId="entry-fabric-suggestions"
              maxLength={FIELD_LIMITS.fabricType}
              placeholder="ex: Check 2.4 cm, plain PD"
              inputClassName={
                zoomed && !fabricType.trim()
                  ? 'border-amber-400 ring-2 ring-amber-200/70 bg-amber-50/40'
                  : ''
              }
              onAddItem={async (name) => updateCustomList('fabrics', 'add', name)}
              onEditItem={async (oldName, newName) =>
                updateCustomList('fabrics', 'edit', newName, oldName)
              }
              onDeleteItem={async (name) => updateCustomList('fabrics', 'delete', name)}
            />
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-2 ${gridGap}`}>
            <div>
              <label className={lblCls}>
                Lien URL (capture / dossier technique)
              </label>
              <div className="relative">
                <Link2
                  className={`${
                    zoomed ? 'w-4 h-4 left-3' : 'w-3 h-3 left-2'
                  } text-slate-400 absolute top-1/2 -translate-y-1/2`}
                />
                <input
                  type="url"
                  disabled={isLocked}
                  maxLength={FIELD_LIMITS.url}
                  placeholder="https://prnt.sc/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className={`w-full border text-slate-900 focus:outline-none focus:border-indigo-700 ${
                    zoomed ? 'h-9 pl-9 pr-3 py-1.5 text-sm rounded-lg' : 'h-[24px] pl-6 pr-2 py-0.5 text-[11px] rounded'
                  } ${
                    zoomed && !url.trim()
                      ? 'border-amber-400 ring-2 ring-amber-200/70 bg-amber-50/40'
                      : 'border-slate-300 bg-white'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className={lblCls}>
                Remarque / Note interne
              </label>
              <input
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.notes}
                placeholder="Précision optionnelle..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={`w-full border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-indigo-700 ${inpCls}`}
              />
            </div>
          </div>

          <div className={`border-t border-slate-200 ${zoomed ? 'pt-3 space-y-2.5' : 'pt-2 space-y-1.5'}`}>
            <div className="flex items-center justify-between">
              <span className={`${zoomed ? 'text-xs' : 'text-[11px]'} font-semibold text-slate-800`}>
                Rattachement Généalogique & Tech (auto-enregistré)
              </span>
            </div>
            <div className={`grid grid-cols-1 sm:grid-cols-2 ${zoomed ? 'gap-2.5' : 'gap-1.5'}`}>
              <CrudComboField
                compact={!zoomed}
                zoomed={zoomed}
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
                compact={!zoomed}
                zoomed={zoomed}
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
                compact={!zoomed}
                zoomed={zoomed}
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
                compact={!zoomed}
                zoomed={zoomed}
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
                compact={!zoomed}
                zoomed={zoomed}
                label="Garment Tech"
                disabled={isLocked}
                value={lineageGarmentTech}
                onChange={setLineageGarmentTech}
                suggestions={orgSuggestions.garmentTechs}
                datalistId="entry-gt-list"
                maxLength={FIELD_LIMITS.garmentTech}
                placeholder="Sélectionner ou saisir..."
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
                compact={!zoomed}
                zoomed={zoomed}
                label="Pattern Tech"
                disabled={isLocked}
                value={lineagePatternTech}
                onChange={setLineagePatternTech}
                suggestions={orgSuggestions.patternTechs}
                datalistId="entry-pt-list"
                maxLength={FIELD_LIMITS.patternTech}
                placeholder="Sélectionner ou saisir..."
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
                compact={!zoomed}
                zoomed={zoomed}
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

          <div className={`flex items-center justify-end gap-2 border-t border-slate-200 ${zoomed ? 'pt-3.5' : 'pt-2.5'}`}>
            <button
              type="button"
              onClick={onClose}
              className={`font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 btn-3d-light transition-colors cursor-pointer ${
                zoomed ? 'px-4 py-2 text-sm' : 'px-3.5 py-1.5 text-xs'
              }`}
            >
              Annuler
            </button>
            {!isLocked && (
              <button
                type="submit"
                disabled={submitting}
                className={`font-semibold rounded-xl btn-3d-electric disabled:opacity-50 cursor-pointer ${
                  zoomed ? 'px-5 py-2 text-sm' : 'px-4 py-1.5 text-xs'
                }`}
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

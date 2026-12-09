import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit2,
  GitBranch,
  Plus,
  Scissors,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  OrgNode,
  TechMember,
  TechRelation,
  TechRoleType,
} from '../types/costOrd';
import { normalizeText } from '../data/orgHierarchySeed';

interface TechListsModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgNodes: OrgNode[];
  techMembers: TechMember[];
  techRelations: TechRelation[];
  onSaveTechMember: (payload: {
    roleType: TechRoleType;
    name: string;
    factory: string;
  }) => Promise<void>;
  onUpdateTechMember: (
    target: { id?: string; oldName: string; roleType: TechRoleType },
    payload: { name: string; factory: string }
  ) => Promise<void>;
  onDeleteTechMember: (member: TechMember) => Promise<void>;
  onSaveTechRelation: (
    payload: {
      patternTech: string;
      garmentTech: string;
      customerLadies: string;
      customerMens: string;
    },
    editingId?: string
  ) => Promise<void>;
  onDeleteTechRelation: (relation: TechRelation) => Promise<void>;
  onBatchUpdateOrgNodes: (
    updates: {
      id: string;
      garmentTech: string;
      patternTech: string;
      customerMens: string;
      customerLadies: string;
    }[]
  ) => Promise<void>;
}

type ModalTab = 'relations' | 'assign' | 'roster';

interface DraftAssignment {
  garmentTech: string;
  patternTech: string;
  customerMens: string;
  customerLadies: string;
}

const PASTEL_ROW_CLASSES = [
  'bg-white',
  'bg-sky-50/85',
  'bg-pink-50/80',
  'bg-violet-50/85',
];

export const TechListsModal: React.FC<TechListsModalProps> = ({
  isOpen,
  onClose,
  orgNodes,
  techMembers,
  techRelations,
  onSaveTechMember,
  onUpdateTechMember,
  onDeleteTechMember,
  onSaveTechRelation,
  onDeleteTechRelation,
  onBatchUpdateOrgNodes,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('relations');

  // TechRelation form state
  const [editingRelId, setEditingRelId] = useState<string | null>(null);
  const [relPatternTech, setRelPatternTech] = useState('');
  const [relGarmentTech, setRelGarmentTech] = useState('');
  const [relCustLadies, setRelCustLadies] = useState('');
  const [relCustMens, setRelCustMens] = useState('');
  const [relBusy, setRelBusy] = useState(false);

  // Roster creation / editing inputs
  const [newGarmentName, setNewGarmentName] = useState('');
  const [newGarmentFactory, setNewGarmentFactory] = useState('TANA');
  const [newPatternName, setNewPatternName] = useState('');
  const [newPatternFactory, setNewPatternFactory] = useState('TANA');
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberFactory, setEditMemberFactory] = useState('');
  const [rosterBusy, setRosterBusy] = useState(false);

  // Batch assignment state
  const [searchQuery, setSearchQuery] = useState('');
  const [factoryFilter, setFactoryFilter] = useState('ALL');
  const [drafts, setDrafts] = useState<Record<string, DraftAssignment>>({});
  const [savingBatch, setSavingBatch] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setSuccessMsg('');
    setEditingRelId(null);
    setRelPatternTech('');
    setRelGarmentTech('');
    setRelCustLadies('');
    setRelCustMens('');
    const initialDrafts: Record<string, DraftAssignment> = {};
    orgNodes.forEach((n) => {
      initialDrafts[n.id] = {
        garmentTech: n.garmentTech || '',
        patternTech: n.patternTech || '',
        customerMens: n.customerMens || '',
        customerLadies: n.customerLadies || '',
      };
    });
    setDrafts(initialDrafts);
  }, [isOpen, orgNodes]);

  const garmentTechRoster = useMemo(
    () =>
      techMembers
        .filter((m) => m.roleType === 'garmentTech')
        .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [techMembers]
  );

  const patternTechRoster = useMemo(
    () =>
      techMembers
        .filter((m) => m.roleType === 'patternTech')
        .sort((a, b) => a.name.localeCompare(b.name, 'fr')),
    [techMembers]
  );

  const allGarmentTechNames = useMemo(() => {
    const set = new Set<string>();
    garmentTechRoster.forEach((m) => set.add(m.name));
    techRelations.forEach((r) => {
      if (r.garmentTech.trim()) set.add(r.garmentTech.trim());
    });
    orgNodes.forEach((n) => {
      if (n.garmentTech?.trim()) set.add(n.garmentTech.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [garmentTechRoster, techRelations, orgNodes]);

  const allPatternTechNames = useMemo(() => {
    const set = new Set<string>();
    patternTechRoster.forEach((m) => set.add(m.name));
    techRelations.forEach((r) => {
      if (r.patternTech.trim()) set.add(r.patternTech.trim());
    });
    orgNodes.forEach((n) => {
      if (n.patternTech?.trim()) set.add(n.patternTech.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [patternTechRoster, techRelations, orgNodes]);

  const factories = useMemo(
    () =>
      Array.from(new Set(orgNodes.map((n) => n.factory).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'fr')
      ),
    [orgNodes]
  );

  const filteredNodes = useMemo(() => {
    const q = normalizeText(searchQuery);
    return orgNodes.filter((n) => {
      if (factoryFilter !== 'ALL' && n.factory !== factoryFilter) return false;
      if (!q) return true;
      return (
        normalizeText(n.customer).includes(q) ||
        normalizeText(n.merchandiser).includes(q) ||
        normalizeText(n.salesExecutive).includes(q) ||
        normalizeText(n.factory).includes(q) ||
        normalizeText(n.garmentTech || '').includes(q) ||
        normalizeText(n.patternTech || '').includes(q)
      );
    });
  }, [orgNodes, searchQuery, factoryFilter]);

  const pendingChanges = useMemo(() => {
    const changes: {
      id: string;
      garmentTech: string;
      patternTech: string;
      customerMens: string;
      customerLadies: string;
    }[] = [];

    orgNodes.forEach((n) => {
      const d = drafts[n.id];
      if (!d) return;
      const gt = d.garmentTech.trim().slice(0, FIELD_LIMITS.garmentTech);
      const pt = d.patternTech.trim().slice(0, FIELD_LIMITS.patternTech);
      const cm = d.customerMens.trim().slice(0, FIELD_LIMITS.customerMens);
      const cl = d.customerLadies.trim().slice(0, FIELD_LIMITS.customerLadies);

      if (
        gt !== (n.garmentTech || '') ||
        pt !== (n.patternTech || '') ||
        cm !== (n.customerMens || '') ||
        cl !== (n.customerLadies || '')
      ) {
        changes.push({
          id: n.id,
          garmentTech: gt,
          patternTech: pt,
          customerMens: cm,
          customerLadies: cl,
        });
      }
    });
    return changes;
  }, [orgNodes, drafts]);

  if (!isOpen) return null;

  const handleSaveRelationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pt = relPatternTech.trim().slice(0, FIELD_LIMITS.patternTech);
    const gt = relGarmentTech.trim().slice(0, FIELD_LIMITS.garmentTech);
    const cl = relCustLadies.trim().slice(0, FIELD_LIMITS.customerRelation);
    const cm = relCustMens.trim().slice(0, FIELD_LIMITS.customerRelation);

    if (!pt && !gt) {
      setErrorMsg('Saisissez au moins un Pattern Tech ou un Garment Tech.');
      return;
    }
    if (!cl && !cm) {
      setErrorMsg('Saisissez au moins un Customer Ladies ou Customer Mens.');
      return;
    }

    setErrorMsg('');
    setSuccessMsg('');
    setRelBusy(true);
    try {
      await onSaveTechRelation(
        { patternTech: pt, garmentTech: gt, customerLadies: cl, customerMens: cm },
        editingRelId || undefined
      );
      setSuccessMsg(editingRelId ? 'Ligne de relation mise à jour.' : 'Nouvelle relation ajoutée.');
      setEditingRelId(null);
      setRelPatternTech('');
      setRelGarmentTech('');
      setRelCustLadies('');
      setRelCustMens('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setRelBusy(false);
    }
  };

  const handleStartEditRelation = (rel: TechRelation) => {
    setEditingRelId(rel.id);
    setRelPatternTech(rel.patternTech);
    setRelGarmentTech(rel.garmentTech);
    setRelCustLadies(rel.customerLadies);
    setRelCustMens(rel.customerMens);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleAddRoster = async (roleType: TechRoleType) => {
    const rawName = roleType === 'garmentTech' ? newGarmentName : newPatternName;
    const rawFac = roleType === 'garmentTech' ? newGarmentFactory : newPatternFactory;
    const cleanName = rawName.trim().slice(0, FIELD_LIMITS.techName);
    if (!cleanName) {
      setErrorMsg('Saisissez un nom avant d’ajouter.');
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    setRosterBusy(true);
    try {
      await onSaveTechMember({
        roleType,
        name: cleanName,
        factory: rawFac.trim().toUpperCase().slice(0, FIELD_LIMITS.factory),
      });
      if (roleType === 'garmentTech') {
        setNewGarmentName('');
      } else {
        setNewPatternName('');
      }
      setSuccessMsg(
        `${roleType === 'garmentTech' ? 'Garment Tech' : 'Pattern Tech'} « ${cleanName} » ajouté.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de l’ajout.');
    } finally {
      setRosterBusy(false);
    }
  };

  const handleStartEditMember = (member: TechMember) => {
    setEditingMemberId(member.id);
    setEditMemberName(member.name);
    setEditMemberFactory(member.factory || 'TANA');
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleSaveEditMember = async (member: TechMember) => {
    const cleanName = editMemberName.trim().slice(0, FIELD_LIMITS.techName);
    if (!cleanName) {
      setErrorMsg('Le nom du spécialiste est requis.');
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    setRosterBusy(true);
    try {
      await onUpdateTechMember(
        { id: member.id, oldName: member.name, roleType: member.roleType },
        {
          name: cleanName,
          factory: editMemberFactory.trim().toUpperCase().slice(0, FIELD_LIMITS.factory),
        }
      );
      setEditingMemberId(null);
      setSuccessMsg(`« ${cleanName} » mis à jour.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la modification.');
    } finally {
      setRosterBusy(false);
    }
  };

  const handleDraftChange = (
    nodeId: string,
    field: keyof DraftAssignment,
    value: string
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [nodeId]: {
        ...(prev[nodeId] || {
          garmentTech: '',
          patternTech: '',
          customerMens: '',
          customerLadies: '',
        }),
        [field]: value,
      },
    }));
  };

  const handleSaveBatch = async () => {
    if (pendingChanges.length === 0) {
      onClose();
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    setSavingBatch(true);
    try {
      await onBatchUpdateOrgNodes(pendingChanges);
      setSuccessMsg(`${pendingChanges.length} ligne(s) mise(s) à jour.`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.');
    } finally {
      setSavingBatch(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[3px] p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tech-lists-modal-title"
        className="bg-white border border-slate-200/90 rounded-2xl w-full max-w-5xl overflow-hidden my-6 surface-3d flex flex-col max-h-[88vh]"
      >
        <datalist id="modal-gt-options">
          {allGarmentTechNames.map((n) => <option key={n} value={n} />)}
        </datalist>
        <datalist id="modal-pt-options">
          {allPatternTechNames.map((n) => <option key={n} value={n} />)}
        </datalist>

        <div className="flex items-center justify-between px-6 py-4 border-b border-blue-900/60 table-head-3d shrink-0">
          <div>
            <h2 id="tech-lists-modal-title" className="text-lg font-semibold text-white">
              Mettre à jour Garment Tech, Pattern Tech & Mens / Ladies
            </h2>
            <p className="text-xs text-blue-100/85 mt-0.5">
              Gérez la matrice Pattern Tech / Garment Tech ↔ Customer Ladies / Mens, les listes de spécialistes et les affectations.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-2 text-blue-100 hover:text-white hover:bg-white/15 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-3 pb-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 bg-slate-50/70">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/75 border border-slate-200 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('relations')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'relations'
                  ? 'bg-[#0d2149] text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              <span>Matrice Tech ↔ Ladies/Mens ({techRelations.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('roster')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'roster'
                  ? 'bg-[#0d2149] text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>
                Listes Tech ({allPatternTechNames.length} PT · {allGarmentTechNames.length} GT)
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('assign')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'assign'
                  ? 'bg-[#0d2149] text-white shadow-sm'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Affectation Arbre ({orgNodes.length})</span>
            </button>
          </div>

          {activeTab === 'assign' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrer customer, merch..."
                  className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:border-blue-600"
                />
              </div>
              <select
                aria-label="Filtrer par factorie"
                value={factoryFilter}
                onChange={(e) => setFactoryFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-blue-600"
              >
                <option value="ALL">Toutes factories</option>
                {factories.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {(errorMsg || successMsg) && (
          <div className="px-6 pt-3 shrink-0">
            {errorMsg && (
              <div className="p-2.5 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="p-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                {successMsg}
              </div>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'relations' && (
            <div className="space-y-4">
              <form
                onSubmit={handleSaveRelationSubmit}
                className="p-4 bg-gradient-to-r from-sky-50/90 via-blue-50/85 to-violet-50/85 border border-blue-200/80 rounded-2xl space-y-2.5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0d2149]">
                    {editingRelId
                      ? 'Modifier la ligne sélectionnée'
                      : 'Ajouter une relation Pattern Tech / Garment Tech ↔ Customer Ladies / Mens'}
                  </span>
                  {editingRelId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRelId(null);
                        setRelPatternTech('');
                        setRelGarmentTech('');
                        setRelCustLadies('');
                        setRelCustMens('');
                      }}
                      className="text-xs text-slate-600 hover:text-slate-900 underline cursor-pointer"
                    >
                      Annuler la modification
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-end">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Pattern tech
                    </label>
                    <input
                      type="text"
                      list="modal-pt-options"
                      maxLength={FIELD_LIMITS.patternTech}
                      value={relPatternTech}
                      onChange={(e) => setRelPatternTech(e.target.value)}
                      placeholder="ex: Williamn, Haja..."
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Garment tech
                    </label>
                    <input
                      type="text"
                      list="modal-gt-options"
                      maxLength={FIELD_LIMITS.garmentTech}
                      value={relGarmentTech}
                      onChange={(e) => setRelGarmentTech(e.target.value)}
                      placeholder="ex: Sandra R, Josoa..."
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Customer ladies
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.customerRelation}
                      value={relCustLadies}
                      onChange={(e) => setRelCustLadies(e.target.value)}
                      placeholder="ex: Cap union, Pringles..."
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Customer Mens
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.customerRelation}
                      value={relCustMens}
                      onChange={(e) => setRelCustMens(e.target.value)}
                      placeholder="ex: Kway, Spitz, Brooks..."
                      className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={relBusy}
                    className="inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl btn-3d-electric disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {editingRelId ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    {relBusy ? 'Envoi...' : editingRelId ? 'Mettre à jour' : 'Ajouter'}
                  </button>
                </div>
              </form>

              <div className="border border-slate-200/90 rounded-2xl overflow-hidden surface-3d-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[13px]">
                    <thead>
                      <tr className="table-head-3d border-b border-blue-900 font-bold text-xs">
                        <th className="py-2 px-2.5 border-r border-blue-800/70">Pattern tech</th>
                        <th className="py-2 px-2.5 border-r border-blue-800/70">Garment tech</th>
                        <th className="py-2 px-2.5 border-r border-blue-800/70">Customer ladies</th>
                        <th className="py-2 px-2.5 border-r border-blue-800/70">Customer Mens</th>
                        <th className="py-2 px-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {techRelations.map((rel, idx) => (
                        <tr
                          key={rel.id}
                          className={`border-b border-slate-200/90 hover:bg-blue-100/70 transition-colors leading-tight ${
                            PASTEL_ROW_CLASSES[idx % PASTEL_ROW_CLASSES.length]
                          }`}
                        >
                          <td className="py-1.5 px-2.5 font-semibold text-emerald-900 border-r border-slate-200/75 whitespace-nowrap">
                            {rel.patternTech || '—'}
                          </td>
                          <td className="py-1.5 px-2.5 font-semibold text-blue-900 border-r border-slate-200/75 whitespace-nowrap">
                            {rel.garmentTech || '—'}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-900 border-r border-slate-200/75">
                            {rel.customerLadies || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-slate-900 border-r border-slate-200/75">
                            {rel.customerMens || <span className="text-slate-400">—</span>}
                          </td>
                          <td className="py-1.5 px-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleStartEditRelation(rel)}
                                aria-label="Modifier cette relation"
                                className="p-1 text-slate-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteTechRelation(rel)}
                                aria-label="Supprimer cette relation"
                                className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'roster' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Pattern Tech Roster */}
              <section className="border border-emerald-200/90 rounded-2xl overflow-hidden bg-emerald-50/30 surface-3d-sm">
                <div className="px-4 py-3 bg-gradient-to-r from-[#064e3b] to-[#047857] text-white border-b border-emerald-800">
                  <h3 className="text-sm font-semibold text-white">
                    Liste des Pattern Tech ({allPatternTechNames.length})
                  </h3>
                  <p className="text-[11px] text-emerald-100">
                    Ajoutez ou supprimez des spécialistes Pattern Tech.
                  </p>
                </div>
                <div className="p-3 border-b border-emerald-200 bg-white flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.techName}
                    value={newPatternName}
                    onChange={(e) => setNewPatternName(e.target.value)}
                    placeholder="Nom du Pattern Tech..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-emerald-700"
                  />
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.factory}
                    value={newPatternFactory}
                    onChange={(e) => setNewPatternFactory(e.target.value)}
                    placeholder="Factorie"
                    className="w-20 px-2 py-1.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900 font-mono-tabular focus:outline-none focus:border-emerald-700"
                  />
                  <button
                    type="button"
                    disabled={rosterBusy}
                    onClick={() => handleAddRoster('patternTech')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-b from-emerald-500 to-emerald-700 rounded-xl shadow-[0_3px_0_0_#047857] hover:brightness-105 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter
                  </button>
                </div>
                <div className="divide-y divide-slate-200 bg-white max-h-72 overflow-y-auto">
                  {patternTechRoster.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      Aucun Pattern Tech enregistré. Ajoutez-en un ci-dessus.
                    </div>
                  ) : (
                    patternTechRoster.map((member, mIdx) => {
                      const isEditing = editingMemberId === member.id;
                      return (
                        <div
                          key={member.id}
                          className={`px-3.5 py-2 flex items-center justify-between gap-2 text-xs hover:bg-emerald-50/70 ${
                            PASTEL_ROW_CLASSES[mIdx % PASTEL_ROW_CLASSES.length]
                          }`}
                        >
                          {isEditing ? (
                            <div className="flex-1 flex items-center gap-1.5">
                              <input
                                type="text"
                                maxLength={FIELD_LIMITS.techName}
                                value={editMemberName}
                                onChange={(e) => setEditMemberName(e.target.value)}
                                className="flex-1 min-w-0 px-2 py-1 text-xs border border-emerald-400 rounded-lg bg-white text-slate-900 focus:outline-none"
                              />
                              <input
                                type="text"
                                maxLength={FIELD_LIMITS.factory}
                                value={editMemberFactory}
                                onChange={(e) => setEditMemberFactory(e.target.value)}
                                placeholder="Fac."
                                className="w-16 px-2 py-1 text-xs border border-emerald-400 rounded-lg bg-white text-slate-900 font-mono-tabular focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={rosterBusy}
                                onClick={() => handleSaveEditMember(member)}
                                aria-label="Enregistrer"
                                className="p-1 text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                aria-label="Annuler"
                                className="p-1 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-slate-900 truncate">
                                  {member.name}
                                </span>
                                {member.factory && (
                                  <span className="text-[11px] font-mono-tabular text-emerald-900">
                                    · {member.factory}
                                  </span>
                                )}
                              </div>
                              <div className="inline-flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditMember(member)}
                                  aria-label={`Modifier ${member.name}`}
                                  className="p-1 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteTechMember(member)}
                                  aria-label={`Supprimer ${member.name}`}
                                  className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Garment Tech Roster */}
              <section className="border border-blue-200/90 rounded-2xl overflow-hidden bg-sky-50/30 surface-3d-sm">
                <div className="px-4 py-3 table-head-3d border-b border-blue-900">
                  <h3 className="text-sm font-semibold text-white">
                    Liste des Garment Tech ({allGarmentTechNames.length})
                  </h3>
                  <p className="text-[11px] text-blue-100">
                    Ajoutez, modifiez ou supprimez des spécialistes Garment Tech.
                  </p>
                </div>
                <div className="p-3 border-b border-blue-200 bg-white flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.techName}
                    value={newGarmentName}
                    onChange={(e) => setNewGarmentName(e.target.value)}
                    placeholder="Nom du Garment Tech..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                  />
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.factory}
                    value={newGarmentFactory}
                    onChange={(e) => setNewGarmentFactory(e.target.value)}
                    placeholder="Factorie"
                    className="w-20 px-2 py-1.5 text-xs border border-slate-300 rounded-xl bg-white text-slate-900 font-mono-tabular focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="button"
                    disabled={rosterBusy}
                    onClick={() => handleAddRoster('garmentTech')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-xl btn-3d-electric disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter
                  </button>
                </div>
                <div className="divide-y divide-slate-200 bg-white max-h-72 overflow-y-auto">
                  {garmentTechRoster.length === 0 ? (
                    <div className="p-4 text-xs text-slate-500 text-center">
                      Aucun Garment Tech enregistré. Ajoutez-en un ci-dessus.
                    </div>
                  ) : (
                    garmentTechRoster.map((member, mIdx) => {
                      const isEditing = editingMemberId === member.id;
                      return (
                        <div
                          key={member.id}
                          className={`px-3.5 py-2 flex items-center justify-between gap-2 text-xs hover:bg-blue-50/70 ${
                            PASTEL_ROW_CLASSES[mIdx % PASTEL_ROW_CLASSES.length]
                          }`}
                        >
                          {isEditing ? (
                            <div className="flex-1 flex items-center gap-1.5">
                              <input
                                type="text"
                                maxLength={FIELD_LIMITS.techName}
                                value={editMemberName}
                                onChange={(e) => setEditMemberName(e.target.value)}
                                className="flex-1 min-w-0 px-2 py-1 text-xs border border-blue-400 rounded-lg bg-white text-slate-900 focus:outline-none"
                              />
                              <input
                                type="text"
                                maxLength={FIELD_LIMITS.factory}
                                value={editMemberFactory}
                                onChange={(e) => setEditMemberFactory(e.target.value)}
                                placeholder="Fac."
                                className="w-16 px-2 py-1 text-xs border border-blue-400 rounded-lg bg-white text-slate-900 font-mono-tabular focus:outline-none"
                              />
                              <button
                                type="button"
                                disabled={rosterBusy}
                                onClick={() => handleSaveEditMember(member)}
                                aria-label="Enregistrer"
                                className="p-1 text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                aria-label="Annuler"
                                className="p-1 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-slate-900 truncate">
                                  {member.name}
                                </span>
                                {member.factory && (
                                  <span className="text-[11px] font-mono-tabular text-blue-900">
                                    · {member.factory}
                                  </span>
                                )}
                              </div>
                              <div className="inline-flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleStartEditMember(member)}
                                  aria-label={`Modifier ${member.name}`}
                                  className="p-1 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteTechMember(member)}
                                  aria-label={`Supprimer ${member.name}`}
                                  className="p-1 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'assign' && (
            <div className="border border-slate-200/90 rounded-2xl overflow-hidden surface-3d-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="table-head-3d border-b border-blue-900 font-bold text-xs">
                      <th className="py-2 px-2 border-r border-blue-800/70">Customer</th>
                      <th className="py-2 px-2 border-r border-blue-800/70">Fac.</th>
                      <th className="py-2 px-2 border-r border-blue-800/70">Merchandiser</th>
                      <th className="py-2 px-2 border-r border-blue-800/70">Customer Mens</th>
                      <th className="py-2 px-2 border-r border-blue-800/70">Customer Ladies</th>
                      <th className="py-2 px-2 border-r border-blue-800/70">Garment Tech</th>
                      <th className="py-2 px-2">Pattern Tech</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredNodes.map((node, idx) => {
                      const d = drafts[node.id] || {
                        garmentTech: node.garmentTech || '',
                        patternTech: node.patternTech || '',
                        customerMens: node.customerMens || '',
                        customerLadies: node.customerLadies || '',
                      };
                      return (
                        <tr
                          key={node.id}
                          className={`border-b border-slate-200/90 hover:bg-blue-100/70 transition-colors ${
                            PASTEL_ROW_CLASSES[idx % PASTEL_ROW_CLASSES.length]
                          }`}
                        >
                          <td className="py-1.5 px-2 font-semibold text-slate-900 border-r border-slate-200/75 whitespace-nowrap">
                            {node.customer}
                          </td>
                          <td className="py-1.5 px-2 font-mono-tabular text-blue-900 font-semibold border-r border-slate-200/75 whitespace-nowrap">
                            {node.factory}
                          </td>
                          <td className="py-1.5 px-2 text-slate-800 border-r border-slate-200/75 whitespace-nowrap">
                            {node.merchandiser}
                          </td>
                          <td className="py-1.5 px-1.5 border-r border-slate-200/75">
                            <input
                              type="text"
                              maxLength={FIELD_LIMITS.customerMens}
                              value={d.customerMens}
                              onChange={(e) =>
                                handleDraftChange(node.id, 'customerMens', e.target.value)
                              }
                              placeholder="Mens..."
                              className="w-32 px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                            />
                          </td>
                          <td className="py-1.5 px-1.5 border-r border-slate-200/75">
                            <input
                              type="text"
                              maxLength={FIELD_LIMITS.customerLadies}
                              value={d.customerLadies}
                              onChange={(e) =>
                                handleDraftChange(node.id, 'customerLadies', e.target.value)
                              }
                              placeholder="Ladies..."
                              className="w-32 px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                            />
                          </td>
                          <td className="py-1.5 px-1.5 border-r border-slate-200/75">
                            <input
                              type="text"
                              list="modal-gt-options"
                              maxLength={FIELD_LIMITS.garmentTech}
                              value={d.garmentTech}
                              onChange={(e) =>
                                handleDraftChange(node.id, 'garmentTech', e.target.value)
                              }
                              placeholder="Garment Tech..."
                              className="w-32 px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                            />
                          </td>
                          <td className="py-1.5 px-1.5">
                            <input
                              type="text"
                              list="modal-pt-options"
                              maxLength={FIELD_LIMITS.patternTech}
                              value={d.patternTech}
                              onChange={(e) =>
                                handleDraftChange(node.id, 'patternTech', e.target.value)
                              }
                              placeholder="Pattern Tech..."
                              className="w-32 px-2 py-1 text-xs border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-blue-600"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-600 tabular-nums">
            {activeTab === 'assign' && pendingChanges.length > 0
              ? `${pendingChanges.length} modification${pendingChanges.length > 1 ? 's' : ''} en attente`
              : `${techRelations.length} relation${techRelations.length > 1 ? 's' : ''} · ${allPatternTechNames.length} Pattern Tech · ${allGarmentTechNames.length} Garment Tech`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-100 btn-3d-light cursor-pointer"
            >
              Fermer
            </button>
            {activeTab === 'assign' && (
              <button
                type="button"
                disabled={savingBatch}
                onClick={handleSaveBatch}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-xl btn-3d-electric disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                {savingBatch
                  ? 'Enregistrement...'
                  : pendingChanges.length > 0
                  ? `Enregistrer (${pendingChanges.length})`
                  : 'Terminer'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

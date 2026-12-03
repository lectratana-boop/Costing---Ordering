import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { FIELD_LIMITS, OrgNode, TechMember, TechRoleType } from '../types/costOrd';
import { normalizeText } from '../data/orgHierarchySeed';
import { CrudComboField } from './CrudComboField';

export type EditableOrgField =
  | 'salesManager'
  | 'salesExecutive'
  | 'merchandisingManager'
  | 'factory'
  | 'merchandiser'
  | 'customerMens'
  | 'customerLadies';

interface OrgNodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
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
  initialNode?: OrgNode | null;
  orgNodes: OrgNode[];
  techMembers?: TechMember[];
}

export const OrgNodeModal: React.FC<OrgNodeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  onSaveTechMember,
  onUpdateTechMember,
  onDeleteTechMemberByName,
  onRenameOrgField,
  onClearOrgField,
  initialNode,
  orgNodes,
  techMembers = [],
}) => {
  const [salesManager, setSalesManager] = useState('');
  const [salesExecutive, setSalesExecutive] = useState('');
  const [merchandisingManager, setMerchandisingManager] = useState('');
  const [factory, setFactory] = useState('TANA');
  const [merchandiser, setMerchandiser] = useState('');
  const [customer, setCustomer] = useState('');
  const [customerMens, setCustomerMens] = useState('');
  const [customerLadies, setCustomerLadies] = useState('');
  const [garmentTech, setGarmentTech] = useState('');
  const [patternTech, setPatternTech] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (initialNode) {
      setSalesManager(initialNode.salesManager || '');
      setSalesExecutive(initialNode.salesExecutive);
      setMerchandisingManager(initialNode.merchandisingManager);
      setFactory(initialNode.factory);
      setMerchandiser(initialNode.merchandiser);
      setCustomer(initialNode.customer);
      setCustomerMens(initialNode.customerMens || '');
      setCustomerLadies(initialNode.customerLadies || '');
      setGarmentTech(initialNode.garmentTech || '');
      setPatternTech(initialNode.patternTech || '');
    } else {
      setSalesManager('');
      setSalesExecutive('');
      setMerchandisingManager('');
      setFactory('TANA');
      setMerchandiser('');
      setCustomer('');
      setCustomerMens('');
      setCustomerLadies('');
      setGarmentTech('');
      setPatternTech('');
    }
  }, [isOpen, initialNode]);

  const suggestions = useMemo(() => {
    const uniq = (arr: (string | undefined)[]) =>
      Array.from(new Set(arr.map((v) => (v || '').trim()).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'fr')
      );
    return {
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
  }, [orgNodes, techMembers]);

  const findTechFactory = (roleType: TechRoleType, name: string) => {
    const norm = normalizeText(name);
    const match = techMembers.find(
      (t) => t.roleType === roleType && normalizeText(t.name) === norm
    );
    return match?.factory || factory || 'TANA';
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (
      !salesExecutive.trim() ||
      !merchandisingManager.trim() ||
      !factory.trim() ||
      !merchandiser.trim() ||
      !customer.trim()
    ) {
      setErrorMsg('Veuillez remplir tous les champs obligatoires de la lignée.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        salesManager: salesManager.trim().slice(0, FIELD_LIMITS.salesManager),
        salesExecutive: salesExecutive.trim().slice(0, FIELD_LIMITS.salesExecutive),
        merchandisingManager: merchandisingManager.trim().slice(0, FIELD_LIMITS.merchandisingManager),
        factory: factory.trim().toUpperCase().slice(0, FIELD_LIMITS.factory),
        merchandiser: merchandiser.trim().slice(0, FIELD_LIMITS.merchandiser),
        customer: customer.trim().slice(0, FIELD_LIMITS.customer),
        customerMens: customerMens.trim().slice(0, FIELD_LIMITS.customerMens),
        customerLadies: customerLadies.trim().slice(0, FIELD_LIMITS.customerLadies),
        garmentTech: garmentTech.trim().slice(0, FIELD_LIMITS.garmentTech),
        patternTech: patternTech.trim().slice(0, FIELD_LIMITS.patternTech),
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="org-modal-title"
        className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden my-6 shadow-xl"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="org-modal-title" className="text-lg font-semibold text-slate-900">
              {initialNode ? 'Modifier le rattachement' : 'Ajouter un rattachement généalogique'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Reliez un Customer (Mens / Ladies) à son Merchandiser, Garment Tech, Pattern Tech, Factorie et Sales Executive.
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CrudComboField
              label="Sales Manager (optionnel)"
              value={salesManager}
              onChange={setSalesManager}
              suggestions={suggestions.salesManagers}
              datalistId="org-sm-list"
              maxLength={FIELD_LIMITS.salesManager}
              placeholder="ex: Direction Commerciale"
              onEditItem={(oldVal, newVal) => onRenameOrgField('salesManager', oldVal, newVal)}
              onDeleteItem={(val) => onClearOrgField('salesManager', val)}
            />

            <CrudComboField
              label="Sales Executive"
              required
              value={salesExecutive}
              onChange={setSalesExecutive}
              suggestions={suggestions.salesExecutives}
              datalistId="org-se-list"
              maxLength={FIELD_LIMITS.salesExecutive}
              placeholder="ex: Zo"
              onEditItem={(oldVal, newVal) => onRenameOrgField('salesExecutive', oldVal, newVal)}
              deleteConfirmHint="Effacer ce champ ?"
            />

            <CrudComboField
              label="Merchandising Manager"
              required
              value={merchandisingManager}
              onChange={setMerchandisingManager}
              suggestions={suggestions.managers}
              datalistId="org-mm-list"
              maxLength={FIELD_LIMITS.merchandisingManager}
              placeholder="ex: Ravaka"
              onEditItem={(oldVal, newVal) =>
                onRenameOrgField('merchandisingManager', oldVal, newVal)
              }
              deleteConfirmHint="Effacer ce champ ?"
            />

            <CrudComboField
              label="Factorie"
              required
              value={factory}
              onChange={setFactory}
              suggestions={suggestions.factories}
              datalistId="org-fac-list"
              maxLength={FIELD_LIMITS.factory}
              placeholder="ex: TANA, ABE, MRU"
              onEditItem={(oldVal, newVal) =>
                onRenameOrgField('factory', oldVal, newVal.toUpperCase())
              }
              deleteConfirmHint="Effacer ce champ ?"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CrudComboField
              label="Merchandiser"
              required
              value={merchandiser}
              onChange={setMerchandiser}
              suggestions={suggestions.merchandisers}
              datalistId="org-merch-list"
              maxLength={FIELD_LIMITS.merchandiser}
              placeholder="ex: Nirilanto"
              onEditItem={(oldVal, newVal) => onRenameOrgField('merchandiser', oldVal, newVal)}
              deleteConfirmHint="Effacer ce champ ?"
            />

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Customer <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.customer}
                value={customer}
                onChange={(e) => setCustomer(e.target.value)}
                placeholder="ex: Uniq Mens + Ladies"
                className="w-full h-[34px] px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-900 focus:outline-none focus:border-indigo-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
            <CrudComboField
              label="Customer Mens"
              value={customerMens}
              onChange={setCustomerMens}
              suggestions={suggestions.customerMensList}
              datalistId="org-cmens-list"
              maxLength={FIELD_LIMITS.customerMens}
              placeholder="ex: Uniq Mens"
              onEditItem={(oldVal, newVal) => onRenameOrgField('customerMens', oldVal, newVal)}
              onDeleteItem={(val) => onClearOrgField('customerMens', val)}
            />

            <CrudComboField
              label="Customer Ladies"
              value={customerLadies}
              onChange={setCustomerLadies}
              suggestions={suggestions.customerLadiesList}
              datalistId="org-cladies-list"
              maxLength={FIELD_LIMITS.customerLadies}
              placeholder="ex: Uniq Ladies"
              onEditItem={(oldVal, newVal) => onRenameOrgField('customerLadies', oldVal, newVal)}
              onDeleteItem={(val) => onClearOrgField('customerLadies', val)}
            />

            <CrudComboField
              label="Garment Tech"
              value={garmentTech}
              onChange={setGarmentTech}
              suggestions={suggestions.garmentTechs}
              datalistId="org-gt-list"
              maxLength={FIELD_LIMITS.garmentTech}
              placeholder="Sélectionner ou saisir..."
              showFactoryInCrud
              defaultFactory={factory || 'TANA'}
              getCurrentFactory={(name) => findTechFactory('garmentTech', name)}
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
              label="Pattern Tech"
              value={patternTech}
              onChange={setPatternTech}
              suggestions={suggestions.patternTechs}
              datalistId="org-pt-list"
              maxLength={FIELD_LIMITS.patternTech}
              placeholder="Sélectionner ou saisir..."
              showFactoryInCrud
              defaultFactory={factory || 'TANA'}
              getCurrentFactory={(name) => findTechFactory('patternTech', name)}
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
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? 'Enregistrement...' : initialNode ? 'Mettre à jour' : 'Ajouter à l’arbre'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


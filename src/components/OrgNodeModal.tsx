import React, { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { FIELD_LIMITS, OrgNode } from '../types/costOrd';

interface OrgNodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  initialNode?: OrgNode | null;
  orgNodes: OrgNode[];
}

export const OrgNodeModal: React.FC<OrgNodeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialNode,
  orgNodes,
}) => {
  const [salesManager, setSalesManager] = useState('');
  const [salesExecutive, setSalesExecutive] = useState('');
  const [merchandisingManager, setMerchandisingManager] = useState('');
  const [factory, setFactory] = useState('TANA');
  const [merchandiser, setMerchandiser] = useState('');
  const [customer, setCustomer] = useState('');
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
    } else {
      setSalesManager('');
      setSalesExecutive('');
      setMerchandisingManager('');
      setFactory('TANA');
      setMerchandiser('');
      setCustomer('');
    }
  }, [isOpen, initialNode]);

  const suggestions = useMemo(() => {
    const uniq = (arr: string[]) => Array.from(new Set(arr.filter(Boolean))).sort((a, b) => a.localeCompare(b, 'fr'));
    return {
      salesManagers: uniq(orgNodes.map((n) => n.salesManager)),
      salesExecutives: uniq(orgNodes.map((n) => n.salesExecutive)),
      managers: uniq(orgNodes.map((n) => n.merchandisingManager)),
      factories: uniq(['TANA', 'ABE', 'MRU', ...orgNodes.map((n) => n.factory)]),
      merchandisers: uniq(orgNodes.map((n) => n.merchandiser)),
    };
  }, [orgNodes]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!salesExecutive.trim() || !merchandisingManager.trim() || !factory.trim() || !merchandiser.trim() || !customer.trim()) {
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
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="org-modal-title"
        className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="org-modal-title" className="text-lg font-semibold text-slate-900">
              {initialNode ? 'Modifier le rattachement' : 'Ajouter un rattachement généalogique'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Reliez un Customer à son Merchandiser, Factorie, Merchandising Manager et Sales Executive.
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Sales Manager (optionnel)
              </label>
              <input
                type="text"
                list="sm-list"
                maxLength={FIELD_LIMITS.salesManager}
                value={salesManager}
                onChange={(e) => setSalesManager(e.target.value)}
                placeholder="ex: Direction Commerciale"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <datalist id="sm-list">
                {suggestions.salesManagers.map((v) => <option key={v} value={v} />)}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Sales Executive <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                list="se-list"
                maxLength={FIELD_LIMITS.salesExecutive}
                value={salesExecutive}
                onChange={(e) => setSalesExecutive(e.target.value)}
                placeholder="ex: Zo"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <datalist id="se-list">
                {suggestions.salesExecutives.map((v) => <option key={v} value={v} />)}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Merchandising Manager <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                list="mm-list"
                maxLength={FIELD_LIMITS.merchandisingManager}
                value={merchandisingManager}
                onChange={(e) => setMerchandisingManager(e.target.value)}
                placeholder="ex: Ravaka"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <datalist id="mm-list">
                {suggestions.managers.map((v) => <option key={v} value={v} />)}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Factorie <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                required
                list="fac-list"
                maxLength={FIELD_LIMITS.factory}
                value={factory}
                onChange={(e) => setFactory(e.target.value)}
                placeholder="ex: TANA, ABE, MRU"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
              />
              <datalist id="fac-list">
                {suggestions.factories.map((v) => <option key={v} value={v} />)}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Merchandiser <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              list="merch-list"
              maxLength={FIELD_LIMITS.merchandiser}
              value={merchandiser}
              onChange={(e) => setMerchandiser(e.target.value)}
              placeholder="ex: Nirilanto"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
            />
            <datalist id="merch-list">
              {suggestions.merchandisers.map((v) => <option key={v} value={v} />)}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Customer <span className="text-red-600">*</span>
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.customer}
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="ex: Uniq Mens + Ladies"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:border-slate-900"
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

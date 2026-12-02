import React, { useMemo } from 'react';
import { Building2, UserCheck, ArrowUpRight } from 'lucide-react';
import { CostOrdEntry, OrgNode } from '../types/costOrd';
import { normalizeText } from '../data/orgHierarchySeed';

interface TeamFactorySummaryProps {
  orgNodes: OrgNode[];
  entries: CostOrdEntry[];
  onInspectInDatabase: () => void;
  onInspectInGenealogy: () => void;
}

export const TeamFactorySummary: React.FC<TeamFactorySummaryProps> = ({
  orgNodes,
  entries,
  onInspectInDatabase,
  onInspectInGenealogy,
}) => {
  const byFactory = useMemo(() => {
    const map = new Map<
      string,
      {
        factory: string;
        customers: Set<string>;
        merchandisers: Set<string>;
        executives: Set<string>;
        costings: number;
        orderings: number;
      }
    >();

    orgNodes.forEach((n) => {
      const f = n.factory || 'Autre';
      if (!map.has(f)) {
        map.set(f, {
          factory: f,
          customers: new Set(),
          merchandisers: new Set(),
          executives: new Set(),
          costings: 0,
          orderings: 0,
        });
      }
      const item = map.get(f)!;
      item.customers.add(n.customer);
      item.merchandisers.add(n.merchandiser);
      item.executives.add(n.salesExecutive);
    });

    entries.forEach((e) => {
      const f = e.factory || 'Autre';
      if (!map.has(f)) {
        map.set(f, {
          factory: f,
          customers: new Set(),
          merchandisers: new Set(),
          executives: new Set(),
          costings: 0,
          orderings: 0,
        });
      }
      const item = map.get(f)!;
      if (e.entryType === 'Costing') item.costings += 1;
      if (e.entryType === 'Ordering') item.orderings += 1;
    });

    return Array.from(map.values()).sort((a, b) => b.customers.size - a.customers.size);
  }, [orgNodes, entries]);

  const byExecutive = useMemo(() => {
    const map = new Map<
      string,
      {
        salesExecutive: string;
        managers: Set<string>;
        factories: Set<string>;
        merchandisers: Set<string>;
        customers: Set<string>;
        costings: number;
        orderings: number;
      }
    >();

    orgNodes.forEach((n) => {
      const ex = n.salesExecutive || 'Non assigné';
      if (!map.has(ex)) {
        map.set(ex, {
          salesExecutive: ex,
          managers: new Set(),
          factories: new Set(),
          merchandisers: new Set(),
          customers: new Set(),
          costings: 0,
          orderings: 0,
        });
      }
      const item = map.get(ex)!;
      item.managers.add(n.merchandisingManager);
      item.factories.add(n.factory);
      item.merchandisers.add(n.merchandiser);
      item.customers.add(n.customer);
    });

    entries.forEach((e) => {
      const ex = e.salesExecutive;
      if (!ex) return;
      const existingKey = Array.from(map.keys()).find(
        (k) => normalizeText(k) === normalizeText(ex)
      );
      if (existingKey) {
        const item = map.get(existingKey)!;
        if (e.entryType === 'Costing') item.costings += 1;
        if (e.entryType === 'Ordering') item.orderings += 1;
      }
    });

    return Array.from(map.values()).sort((a, b) => b.customers.size - a.customers.size);
  }, [orgNodes, entries]);

  return (
    <div className="space-y-6">
      {/* Factory Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-slate-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Répartition par Factorie
              </h2>
              <p className="text-xs text-slate-500">
                Volume de clients, merchandisers et fiches Costing / Ordering par site de production.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onInspectInDatabase}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
          >
            Voir le suivi quotidien
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                <th className="py-2.5 px-4">Factorie</th>
                <th className="py-2.5 px-4">Sales Executives</th>
                <th className="py-2.5 px-4 text-right">Merchandisers</th>
                <th className="py-2.5 px-4 text-right">Customers</th>
                <th className="py-2.5 px-4 text-right">Costings</th>
                <th className="py-2.5 px-4 text-right">Orderings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {byFactory.map((row) => (
                <tr key={row.factory} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4 font-semibold text-blue-800 font-mono-tabular">
                    {row.factory}
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    {Array.from(row.executives).join(', ') || '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-900">
                    {row.merchandisers.size}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-900">
                    {row.customers.size}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-medium text-blue-800">
                    {row.costings}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-medium text-emerald-700">
                    {row.orderings}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sales Executive Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-4 h-4 text-slate-600" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Portefeuille par Sales Executive
              </h2>
              <p className="text-xs text-slate-500">
                Vue consolidée des équipes de merchandising, usines et comptes clients suivis.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onInspectInGenealogy}
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline cursor-pointer whitespace-nowrap"
          >
            Explorer l’arbre
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                <th className="py-2.5 px-4">Sales Executive</th>
                <th className="py-2.5 px-4">Merch. Managers</th>
                <th className="py-2.5 px-4">Factories</th>
                <th className="py-2.5 px-4 text-right">Merchandisers</th>
                <th className="py-2.5 px-4 text-right">Customers</th>
                <th className="py-2.5 px-4 text-right">Costings</th>
                <th className="py-2.5 px-4 text-right">Orderings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {byExecutive.map((row) => (
                <tr key={row.salesExecutive} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-4 font-semibold text-slate-900">
                    {row.salesExecutive}
                  </td>
                  <td className="py-3 px-4 text-slate-700">
                    {Array.from(row.managers).join(', ')}
                  </td>
                  <td className="py-3 px-4 font-mono-tabular text-slate-700">
                    {Array.from(row.factories).join(' · ')}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-900">
                    {row.merchandisers.size}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular text-slate-900">
                    {row.customers.size}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-medium text-blue-800">
                    {row.costings}
                  </td>
                  <td className="py-3 px-4 text-right font-mono-tabular font-medium text-emerald-700">
                    {row.orderings}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

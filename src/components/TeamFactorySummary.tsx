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
        linings: number;
        contrasts: number;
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
          linings: 0,
          contrasts: 0,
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
          linings: 0,
          contrasts: 0,
        });
      }
      const item = map.get(f)!;
      if (e.entryType === 'Costing') item.costings += 1;
      if (e.entryType === 'Ordering') item.orderings += 1;
      if (e.entryType === 'Lining') item.linings += 1;
      if (e.entryType === 'Contrast') item.contrasts += 1;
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
        linings: number;
        contrasts: number;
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
          linings: 0,
          contrasts: 0,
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
        if (e.entryType === 'Lining') item.linings += 1;
        if (e.entryType === 'Contrast') item.contrasts += 1;
      }
    });

    return Array.from(map.values()).sort((a, b) => b.customers.size - a.customers.size);
  }, [orgNodes, entries]);

  return (
    <div className="space-y-6">
      {/* Factory Breakdown */}
      <section className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d">
        <div className="px-5 py-4 border-b border-slate-300 bg-gradient-to-r from-sky-100/85 via-blue-50 to-emerald-100/75 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Building2 className="w-4 h-4 text-slate-800" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Répartition par Factorie
              </h2>
              <p className="text-xs text-slate-600">
                Volume de clients, merchandisers et fiches Costing / Ordering / Lining / Contrast par site.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onInspectInDatabase}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-indigo-800 bg-white/90 border border-indigo-200 rounded-lg hover:bg-white btn-3d-light cursor-pointer whitespace-nowrap"
          >
            Voir le suivi quotidien
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700 font-bold text-xs">
                <th className="py-1 px-2 border-r border-slate-200">Factorie</th>
                <th className="py-1 px-2 border-r border-slate-200">Sales Executives</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Merchandisers</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Customers</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Costings</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Orderings</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Lining</th>
                <th className="py-1 px-2 text-right">Contrast</th>
              </tr>
            </thead>
            <tbody>
              {byFactory.map((row, idx) => (
                <tr
                  key={row.factory}
                  className={`border-b border-slate-300 transition-colors hover:bg-indigo-50/70 leading-tight ${
                    idx % 2 === 0 ? 'bg-white' : 'bg-sky-50/40'
                  }`}
                >
                  <td className="py-0.5 px-2 font-bold text-sky-900 font-mono-tabular bg-sky-50/50 border-r border-slate-200">
                    {row.factory}
                  </td>
                  <td className="py-0.5 px-2 text-slate-800 border-r border-slate-200">
                    {Array.from(row.executives).join(', ') || '—'}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular text-slate-900 border-r border-slate-200">
                    {row.merchandisers.size}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular text-slate-900 border-r border-slate-200">
                    {row.customers.size}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular font-semibold text-yellow-950 bg-yellow-200/70 border-r border-slate-200">
                    {row.costings}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular font-semibold text-green-950 bg-green-200/70 border-r border-slate-200">
                    {row.orderings}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular font-semibold text-cyan-950 bg-cyan-200/75 border-r border-slate-200">
                    {row.linings}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular font-semibold text-fuchsia-950 bg-fuchsia-200/75">
                    {row.contrasts}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sales Executive Breakdown */}
      <section className="bg-white border border-slate-300 rounded-xl overflow-hidden surface-3d">
        <div className="px-4 py-2.5 border-b border-slate-300 bg-gradient-to-r from-violet-100/80 via-indigo-50 to-amber-100/75 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-4 h-4 text-slate-800" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Portefeuille par Sales Executive
              </h2>
              <p className="text-xs text-slate-600">
                Vue consolidée des équipes de merchandising, usines et comptes clients suivis.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onInspectInGenealogy}
            className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold text-indigo-800 bg-white/90 border border-indigo-200 rounded-lg hover:bg-white btn-3d-light cursor-pointer whitespace-nowrap"
          >
            Explorer l’arbre
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700 font-bold text-xs">
                <th className="py-1 px-2 border-r border-slate-200">Sales Executive</th>
                <th className="py-1 px-2 border-r border-slate-200">Merch. Managers</th>
                <th className="py-1 px-2 border-r border-slate-200">Factories</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Merchandisers</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Customers</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Costings</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Orderings</th>
                <th className="py-1 px-2 text-right border-r border-slate-200">Lining</th>
                <th className="py-1 px-2 text-right">Contrast</th>
              </tr>
            </thead>
            <tbody>
              {byExecutive.map((row, idx) => (
                <tr
                  key={row.salesExecutive}
                  className={`border-b border-slate-300 transition-colors hover:bg-indigo-50/70 leading-tight ${
                    idx % 2 === 0 ? 'bg-white' : 'bg-violet-50/35'
                  }`}
                >
                  <td className="py-0.5 px-2 font-bold text-slate-900 border-r border-slate-200">
                    {row.salesExecutive}
                  </td>
                  <td className="py-0.5 px-2 text-slate-800 border-r border-slate-200">
                    {Array.from(row.managers).join(', ')}
                  </td>
                  <td className="py-0.5 px-2 font-mono-tabular text-slate-800 border-r border-slate-200">
                    {Array.from(row.factories).join(' · ')}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular text-slate-900 border-r border-slate-200">
                    {row.merchandisers.size}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular text-slate-900 border-r border-slate-200">
                    {row.customers.size}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular font-semibold text-yellow-950 bg-yellow-200/70 border-r border-slate-200">
                    {row.costings}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular font-semibold text-green-950 bg-green-200/70 border-r border-slate-200">
                    {row.orderings}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular font-semibold text-cyan-950 bg-cyan-200/75 border-r border-slate-200">
                    {row.linings}
                  </td>
                  <td className="py-0.5 px-2 text-right font-mono-tabular font-semibold text-fuchsia-950 bg-fuchsia-200/75">
                    {row.contrasts}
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

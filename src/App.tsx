import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BarChart3,
  Cloud,
  GitBranch,
  LogIn,
  LogOut,
  Menu,
  Palette,
  Plus,
  Table2,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import {
  CostOrdEntry,
  DesignTheme,
  EntryStatus,
  OrgNode,
  WorkspaceTab,
} from './types/costOrd';
import {
  buildSeedCostOrdEntries,
  buildSeedOrgNodes,
} from './data/orgHierarchySeed';
import { DailyDatabaseView } from './components/DailyDatabaseView';
import { GenealogyExplorer } from './components/GenealogyExplorer';
import { TeamFactorySummary } from './components/TeamFactorySummary';
import { EntryFormModal } from './components/EntryFormModal';
import { OrgNodeModal } from './components/OrgNodeModal';

const LOCAL_ENTRIES_KEY = 'cost_ord_preview_entries_v1';
const LOCAL_ORG_KEY = 'cost_ord_preview_org_v1';

function createSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function loadLocal<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as T;
    }
  } catch {
    // ignore storage errors
  }
  return fallback();
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('database');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [designTheme, setDesignTheme] = useState<DesignTheme>(() => {
    try {
      const saved = localStorage.getItem('cost_ord_theme_3d');
      if (saved === 'ocean' || saved === 'solar' || saved === 'pastel') return saved;
    } catch {
      // ignore
    }
    return 'pastel';
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [authError, setAuthError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const [localEntries, setLocalEntries] = useState<CostOrdEntry[]>(() =>
    loadLocal(LOCAL_ENTRIES_KEY, () => buildSeedCostOrdEntries('local-preview'))
  );
  const [localOrgNodes, setLocalOrgNodes] = useState<OrgNode[]>(() =>
    loadLocal(LOCAL_ORG_KEY, () => buildSeedOrgNodes('local-preview'))
  );

  const [cloudEntries, setCloudEntries] = useState<CostOrdEntry[]>([]);
  const [cloudOrgNodes, setCloudOrgNodes] = useState<OrgNode[]>([]);
  const seededUidRef = useRef<string | null>(null);

  // Modals
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<CostOrdEntry | null>(null);
  const [prefillLineage, setPrefillLineage] = useState<Partial<OrgNode> | null>(null);

  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingOrgNode, setEditingOrgNode] = useState<OrgNode | null>(null);

  const isAdmin = Boolean(
    user && user.email === ADMIN_EMAIL && user.emailVerified
  );

  const entries = user ? cloudEntries : localEntries;
  const orgNodes = user ? cloudOrgNodes : localOrgNodes;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  useEffect(() => {
    testConnection();
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', designTheme);
    try {
      localStorage.setItem('cost_ord_theme_3d', designTheme);
    } catch {
      // ignore
    }
  }, [designTheme]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ENTRIES_KEY, JSON.stringify(localEntries));
    } catch {
      // ignore
    }
  }, [localEntries]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ORG_KEY, JSON.stringify(localOrgNodes));
    } catch {
      // ignore
    }
  }, [localOrgNodes]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        seededUidRef.current = null;
        setCloudEntries([]);
        setCloudOrgNodes([]);
        return;
      }

      // Ensure user profile & isolated private PII exist
      try {
        const userRef = doc(db, 'users', currentUser.uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid: currentUser.uid,
            displayName: (currentUser.displayName || 'Utilisateur').slice(0, 120),
            role:
              currentUser.email === ADMIN_EMAIL && currentUser.emailVerified
                ? 'admin'
                : 'member',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (currentUser.email) {
          const privateRef = doc(db, 'users', currentUser.uid, 'private', 'info');
          await setDoc(
            privateRef,
            {
              uid: currentUser.uid,
              email: currentUser.email.slice(0, 254),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
      }
    });

    return () => unsub();
  }, []);

  // Live Firestore subscriptions when authenticated
  useEffect(() => {
    if (!authReady || !user) return;

    setLoadingData(true);
    const adminAccess = user.email === ADMIN_EMAIL && user.emailVerified;

    const orgQuery = adminAccess
      ? query(collection(db, 'orgNodes'))
      : query(collection(db, 'orgNodes'), where('ownerId', '==', user.uid));

    const entriesQuery = adminAccess
      ? query(collection(db, 'costOrdEntries'))
      : query(collection(db, 'costOrdEntries'), where('ownerId', '==', user.uid));

    const unsubOrg = onSnapshot(
      orgQuery,
      async (snapshot) => {
        const rows: OrgNode[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<OrgNode, 'id'>),
        }));
        setCloudOrgNodes(rows);
        setLoadingData(false);

        if (rows.length === 0 && seededUidRef.current !== user.uid) {
          seededUidRef.current = user.uid;
          await seedInitialFirestoreData(user.uid);
        }
      },
      (error) => {
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, 'orgNodes');
      }
    );

    const unsubEntries = onSnapshot(
      entriesQuery,
      (snapshot) => {
        const rows: CostOrdEntry[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CostOrdEntry, 'id'>),
        }));
        setCloudEntries(rows);
        setLoadingData(false);
      },
      (error) => {
        setLoadingData(false);
        handleFirestoreError(error, OperationType.LIST, 'costOrdEntries');
      }
    );

    return () => {
      unsubOrg();
      unsubEntries();
    };
  }, [authReady, user]);

  const seedInitialFirestoreData = async (uid: string) => {
    const safePrefix = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16);
    const seedNodes = buildSeedOrgNodes(uid);
    const seedEntries = buildSeedCostOrdEntries(uid);

    try {
      const batch = writeBatch(db);
      seedNodes.forEach((node) => {
        const docId = `${safePrefix}-${node.id}`;
        batch.set(doc(db, 'orgNodes', docId), {
          ownerId: uid,
          salesManager: node.salesManager,
          salesExecutive: node.salesExecutive,
          merchandisingManager: node.merchandisingManager,
          factory: node.factory,
          merchandiser: node.merchandiser,
          customer: node.customer,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      seedEntries.forEach((entry) => {
        const docId = `${safePrefix}-${entry.id}`;
        batch.set(doc(db, 'costOrdEntries', docId), {
          ownerId: uid,
          date: entry.date,
          season: entry.season,
          customer: entry.customer,
          style: entry.style,
          color: entry.color,
          entryType: entry.entryType,
          status: entry.status,
          cu: entry.cu,
          fabricType: entry.fabricType,
          url: entry.url,
          salesManager: entry.salesManager,
          salesExecutive: entry.salesExecutive,
          merchandisingManager: entry.merchandisingManager,
          factory: entry.factory,
          merchandiser: entry.merchandiser,
          notes: entry.notes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      await batch.commit();
      showToast('Base initiale et matrice généalogique synchronisées.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seed-batch');
    }
  };

  const handleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Impossible de se connecter avec Google.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    showToast('Déconnecté.');
  };

  const handleSaveEntry = async (
    payload: Omit<CostOrdEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) {
      if (editingEntry) {
        setLocalEntries((prev) =>
          prev.map((e) => (e.id === editingEntry.id ? { ...e, ...payload } : e))
        );
        showToast('Fiche mise à jour (aperçu local).');
      } else {
        const newEntry: CostOrdEntry = {
          id: createSafeId('entry'),
          ownerId: 'local-preview',
          ...payload,
        };
        setLocalEntries((prev) => [newEntry, ...prev]);
        showToast('Fiche ajoutée (aperçu local).');
      }
      return;
    }

    if (editingEntry) {
      const path = `costOrdEntries/${editingEntry.id}`;
      try {
        await updateDoc(doc(db, 'costOrdEntries', editingEntry.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        showToast('Fiche mise à jour dans la base.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const newId = createSafeId('entry');
      const path = `costOrdEntries/${newId}`;
      try {
        await setDoc(doc(db, 'costOrdEntries', newId), {
          ownerId: user.uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Nouvelle fiche enregistrée.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleUpdateStatus = async (entry: CostOrdEntry, nextStatus: EntryStatus) => {
    if (!user) {
      setLocalEntries((prev) =>
        prev.map((e) => (e.id === entry.id ? { ...e, status: nextStatus } : e))
      );
      showToast(`Statut mis à jour : ${nextStatus}`);
      return;
    }

    const path = `costOrdEntries/${entry.id}`;
    try {
      await updateDoc(doc(db, 'costOrdEntries', entry.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(`Statut mis à jour : ${nextStatus}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleDuplicateEntry = async (entry: CostOrdEntry) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const { id: _id, ownerId: _ownerId, createdAt: _c, updatedAt: _u, ...rest } = entry;
    const dupPayload = {
      ...rest,
      date: todayIso,
      status: 'En cours' as EntryStatus,
    };

    if (!user) {
      setLocalEntries((prev) => [
        { id: createSafeId('entry'), ownerId: 'local-preview', ...dupPayload },
        ...prev,
      ]);
      showToast('Ligne dupliquée.');
      return;
    }

    const newId = createSafeId('entry');
    try {
      await setDoc(doc(db, 'costOrdEntries', newId), {
        ownerId: user.uid,
        ...dupPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Ligne dupliquée pour aujourd’hui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `costOrdEntries/${newId}`);
    }
  };

  const handleDeleteEntry = async (entry: CostOrdEntry) => {
    if (!user) {
      setLocalEntries((prev) => prev.filter((e) => e.id !== entry.id));
      showToast('Fiche supprimée.');
      return;
    }

    const path = `costOrdEntries/${entry.id}`;
    try {
      await deleteDoc(doc(db, 'costOrdEntries', entry.id));
      showToast('Fiche supprimée.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSaveOrgNode = async (
    payload: Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!user) {
      if (editingOrgNode) {
        setLocalOrgNodes((prev) =>
          prev.map((n) => (n.id === editingOrgNode.id ? { ...n, ...payload } : n))
        );
        showToast('Rattachement mis à jour (aperçu local).');
      } else {
        setLocalOrgNodes((prev) => [
          { id: createSafeId('org'), ownerId: 'local-preview', ...payload },
          ...prev,
        ]);
        showToast('Rattachement ajouté (aperçu local).');
      }
      return;
    }

    if (editingOrgNode) {
      const path = `orgNodes/${editingOrgNode.id}`;
      try {
        await updateDoc(doc(db, 'orgNodes', editingOrgNode.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        showToast('Rattachement mis à jour.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const newId = createSafeId('org');
      const path = `orgNodes/${newId}`;
      try {
        await setDoc(doc(db, 'orgNodes', newId), {
          ownerId: user.uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Rattachement ajouté à l’arbre.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleDeleteOrgNode = async (node: OrgNode) => {
    if (!user) {
      setLocalOrgNodes((prev) => prev.filter((n) => n.id !== node.id));
      showToast('Rattachement supprimé.');
      return;
    }

    const path = `orgNodes/${node.id}`;
    try {
      await deleteDoc(doc(db, 'orgNodes', node.id));
      showToast('Rattachement supprimé.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const openNewEntryModal = (lineage?: OrgNode) => {
    setEditingEntry(null);
    setPrefillLineage(lineage || null);
    setEntryModalOpen(true);
  };

  const openEditEntryModal = (entry: CostOrdEntry) => {
    setEditingEntry(entry);
    setPrefillLineage(null);
    setEntryModalOpen(true);
  };

  const navItems: {
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    activeClass: string;
  }[] = [
    {
      id: 'database',
      label: 'Suivi Quotidien',
      icon: <Table2 className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-indigo-700 text-white border border-indigo-800 btn-3d',
    },
    {
      id: 'genealogy',
      label: 'Arbre Généalogique',
      icon: <GitBranch className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-emerald-700 text-white border border-emerald-800 btn-3d',
    },
    {
      id: 'summary',
      label: 'Synthèse Équipes',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
      activeClass: 'bg-violet-700 text-white border border-violet-800 btn-3d',
    },
  ];

  const activeBreadcrumb = useMemo(() => {
    if (activeTab === 'database') return 'Suivi Quotidien Costing & Ordering';
    if (activeTab === 'genealogy') return 'Arbre Généalogique & Recherche';
    return 'Synthèse par Factorie & Sales Executive';
  }, [activeTab]);

  return (
    <div className="min-h-screen text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation (240px, 3D Pastel Light) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-60 sidebar-3d-bg border-r border-slate-300 shadow-[4px_0_18px_-8px_rgba(15,23,42,0.12)] flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-5 border-b border-slate-300/80 bg-white/60 backdrop-blur-xs flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Cost - Ord
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fermer le menu"
            className="p-1.5 text-slate-600 hover:text-slate-900 lg:hidden cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-2.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-xl cursor-pointer whitespace-nowrap ${
                  active
                    ? item.activeClass
                    : 'bg-white/85 text-slate-700 border border-slate-300 hover:text-slate-900 hover:bg-white btn-3d-light'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Light 3D Palette Switcher */}
        <div className="px-3.5 pb-3">
          <div className="bg-white/85 border border-slate-300 rounded-xl p-3 space-y-2 surface-3d-sm">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <Palette className="w-3.5 h-3.5 text-indigo-700" />
              <span>Couleur 3D claire</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'pastel', label: 'Pastel', swatch: 'bg-gradient-to-br from-sky-200 to-violet-200' },
                  { id: 'ocean', label: 'Océan', swatch: 'bg-gradient-to-br from-cyan-200 to-emerald-200' },
                  { id: 'solar', label: 'Solaire', swatch: 'bg-gradient-to-br from-amber-200 to-rose-200' },
                ] as { id: DesignTheme; label: string; swatch: string }[]
              ).map((themeOpt) => {
                const selected = designTheme === themeOpt.id;
                return (
                  <button
                    key={themeOpt.id}
                    type="button"
                    onClick={() => setDesignTheme(themeOpt.id)}
                    className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg text-[11px] font-medium border transition-all cursor-pointer ${
                      selected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-white'
                    }`}
                  >
                    <span className={`w-4 h-2.5 rounded-sm border border-black/10 ${themeOpt.swatch}`} />
                    <span>{themeOpt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Auth & Cloud Sync Panel in Sidebar Footer */}
        <div className="p-3.5 border-t border-slate-300/80 bg-white/50 space-y-3">
          {user ? (
            <div className="bg-white border border-slate-300 rounded-xl p-3 space-y-2.5 surface-3d-sm">
              <div className="flex items-center gap-2 text-xs text-slate-700">
                <Cloud className="w-4 h-4 text-emerald-600 shrink-0" />
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">
                    {user.displayName || 'Connecté'}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {user.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-300 rounded-lg hover:bg-white btn-3d-light cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Déconnexion
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-300 rounded-xl p-3 space-y-2 surface-3d-sm">
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Connectez-vous avec Google pour sauvegarder vos fiches dans le cloud.
              </p>
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 btn-3d cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" />
                Connexion Google
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="h-14 bg-white/90 backdrop-blur-xs border-b border-slate-300 px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-[0_3px_10px_-6px_rgba(15,23,42,0.1)]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 lg:hidden cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Cost - Ord
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-900 truncate">
                {activeBreadcrumb}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => openNewEntryModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-indigo-700 rounded-lg hover:bg-indigo-800 btn-3d cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Nouvelle entrée
            </button>
          </div>
        </header>

        {/* Auth Error or Cloud Prompt Banner */}
        {authError && (
          <div className="mx-4 lg:mx-6 mt-4 p-3 bg-red-50 border border-red-300 rounded-xl text-xs text-red-700 flex items-center justify-between surface-3d-sm">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError('')}
              className="text-red-700 hover:underline font-medium cursor-pointer"
            >
              Fermer
            </button>
          </div>
        )}

        {!user && authReady && (
          <div className="mx-4 lg:mx-6 mt-4 px-4 py-2.5 bg-gradient-to-r from-sky-50 via-white to-indigo-50 border border-sky-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs surface-3d-sm">
            <span className="text-slate-700">
              Mode aperçu local actif (62 lignées clients chargées). Connectez-vous pour synchroniser vos mises à jour sur Firestore.
            </span>
            <button
              type="button"
              onClick={handleSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium text-blue-800 bg-white border border-blue-200 hover:bg-blue-50 rounded-lg btn-3d-light cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              Synchroniser avec Google
            </button>
          </div>
        )}

        {/* Main Workspace Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {loadingData && user && entries.length === 0 ? (
            <div className="space-y-4">
              <div className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'database' && (
                <DailyDatabaseView
                  entries={entries}
                  orgNodes={orgNodes}
                  isAdmin={isAdmin}
                  onAddNew={() => openNewEntryModal()}
                  onEditEntry={openEditEntryModal}
                  onDuplicateEntry={handleDuplicateEntry}
                  onDeleteEntry={handleDeleteEntry}
                  onUpdateStatus={handleUpdateStatus}
                />
              )}

              {activeTab === 'genealogy' && (
                <GenealogyExplorer
                  orgNodes={orgNodes}
                  entries={entries}
                  onAddOrgNode={() => {
                    setEditingOrgNode(null);
                    setOrgModalOpen(true);
                  }}
                  onEditOrgNode={(node) => {
                    setEditingOrgNode(node);
                    setOrgModalOpen(true);
                  }}
                  onDeleteOrgNode={handleDeleteOrgNode}
                  onCreateEntryForLineage={(node) => openNewEntryModal(node)}
                  onOpenEntry={openEditEntryModal}
                />
              )}

              {activeTab === 'summary' && (
                <TeamFactorySummary
                  orgNodes={orgNodes}
                  entries={entries}
                  onInspectInDatabase={() => setActiveTab('database')}
                  onInspectInGenealogy={() => setActiveTab('genealogy')}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <EntryFormModal
        isOpen={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        onSave={handleSaveEntry}
        initialEntry={editingEntry}
        prefillLineage={prefillLineage}
        orgNodes={orgNodes}
        isAdmin={isAdmin}
      />

      <OrgNodeModal
        isOpen={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
        onSave={handleSaveOrgNode}
        initialNode={editingOrgNode}
        orgNodes={orgNodes}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

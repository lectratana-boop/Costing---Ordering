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
  Download,
  GitBranch,
  LogIn,
  LogOut,
  Menu,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Table2,
  Upload,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  mapFirebaseAuthErrorMessage,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import {
  CostOrdEntry,
  DesignTheme,
  EntryStatus,
  EntryType,
  FIELD_LIMITS,
  OrgNode,
  PendingTask,
  PendingTaskStatus,
  TechMember,
  TechRelation,
  TechRoleType,
  WorkspaceTab,
} from './types/costOrd';
import {
  buildSeedCostOrdEntries,
  buildSeedOrgNodes,
  buildSeedTechMembers,
  buildSeedTechRelations,
  getCurrentWeekStartIso,
  getWeekStartIso,
  normalizeText,
} from './data/orgHierarchySeed';
import { DailyDatabaseView } from './components/DailyDatabaseView';
import {
  DatabaseFiltersState,
  SidebarDatabaseControls,
} from './components/SidebarDatabaseControls';
import { GenealogyExplorer } from './components/GenealogyExplorer';
import { TeamFactorySummary } from './components/TeamFactorySummary';
import { EntryFormModal } from './components/EntryFormModal';
import { EditableOrgField, OrgNodeModal } from './components/OrgNodeModal';
import { TechListsModal } from './components/TechListsModal';
import { LoginPage } from './components/LoginPage';
import { PendingTaskPayload, PendingTasksPanel } from './components/PendingTasksPanel';

const LOCAL_ENTRIES_KEY = 'cost_ord_preview_entries_v2';
const LOCAL_ORG_KEY = 'cost_ord_preview_org_v3';
const LOCAL_TECH_KEY = 'cost_ord_preview_tech_v2';
const LOCAL_TECH_REL_KEY = 'cost_ord_preview_rel_v1';
const LOCAL_PENDING_KEY = 'cost_ord_preview_pending_v1';

function createSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function getCreatedMillis(item: { id: string; createdAt?: unknown }): number {
  const ca = item.createdAt as
    | { toMillis?: () => number; seconds?: number; nanoseconds?: number }
    | number
    | string
    | undefined;
  if (typeof ca === 'number' && !Number.isNaN(ca)) return ca;
  if (typeof ca === 'string') {
    const parsed = Date.parse(ca);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (ca && typeof ca === 'object') {
    if (typeof ca.toMillis === 'function') return ca.toMillis();
    if (typeof ca.seconds === 'number') {
      return ca.seconds * 1000 + Math.floor((ca.nanoseconds || 0) / 1e6);
    }
  }
  const idMatch = item.id.match(/^(?:entry|task|org|tech|rel)-(\d{10,16})-/);
  if (idMatch) return Number(idMatch[1]) || 0;
  return 0;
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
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
  const [appAuthToken, setAppAuthToken] = useState<string | null>(null);
  const [appAuthEmail, setAppAuthEmail] = useState<string | null>(null);
  const [authConfigured, setAuthConfigured] = useState<boolean>(true);
  const [backendAvailable, setBackendAvailable] = useState<boolean>(false);
  const [checkingSession, setCheckingSession] = useState<boolean>(true);
  const [logoImgError, setLogoImgError] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [syncingLocalToCloud, setSyncingLocalToCloud] = useState(false);
  const [authError, setAuthError] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  const [localEntries, setLocalEntries] = useState<CostOrdEntry[]>(() =>
    loadLocal(LOCAL_ENTRIES_KEY, () => buildSeedCostOrdEntries('local-preview'))
  );
  const [localOrgNodes, setLocalOrgNodes] = useState<OrgNode[]>(() => {
    const seedNodes = buildSeedOrgNodes('local-preview');
    const seedMap = new Map(seedNodes.map((s) => [s.id, s]));
    const mergeWithSeed = (list: OrgNode[]) =>
      list.map((n) => {
        const match = seedMap.get(n.id);
        return {
          ...n,
          customerMens: n.customerMens || match?.customerMens || '',
          customerLadies: n.customerLadies || match?.customerLadies || '',
          garmentTech: n.garmentTech || match?.garmentTech || '',
          patternTech: n.patternTech || match?.patternTech || '',
        };
      });
    try {
      const rawV3 = localStorage.getItem(LOCAL_ORG_KEY);
      if (rawV3) {
        const parsed = JSON.parse(rawV3);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed as OrgNode[];
      }
      const rawV2 = localStorage.getItem('cost_ord_preview_org_v2');
      if (rawV2) {
        const parsedV2 = JSON.parse(rawV2);
        if (Array.isArray(parsedV2) && parsedV2.length > 0) {
          return mergeWithSeed(parsedV2 as OrgNode[]);
        }
      }
      const rawV1 = localStorage.getItem('cost_ord_preview_org_v1');
      if (rawV1) {
        const parsedV1 = JSON.parse(rawV1);
        if (Array.isArray(parsedV1) && parsedV1.length > 0) {
          return mergeWithSeed(parsedV1 as OrgNode[]);
        }
      }
    } catch {
      // ignore storage errors
    }
    return seedNodes;
  });
  const [localTechMembers, setLocalTechMembers] = useState<TechMember[]>(() => {
    const seedTechs = buildSeedTechMembers('local-preview');
    try {
      const rawV2 = localStorage.getItem(LOCAL_TECH_KEY);
      if (rawV2) {
        const parsed = JSON.parse(rawV2);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed as TechMember[];
      }
      const rawV1 = localStorage.getItem('cost_ord_preview_tech_v1');
      if (rawV1) {
        const parsedV1 = JSON.parse(rawV1);
        if (Array.isArray(parsedV1) && parsedV1.length > 0) {
          const existingKeys = new Set(
            (parsedV1 as TechMember[]).map((t) => `${t.roleType}:${normalizeText(t.name)}`)
          );
          const merged = [...(parsedV1 as TechMember[])];
          seedTechs.forEach((s) => {
            const key = `${s.roleType}:${normalizeText(s.name)}`;
            if (!existingKeys.has(key)) merged.push(s);
          });
          return merged;
        }
      }
    } catch {
      // ignore
    }
    return seedTechs;
  });
  const [localTechRelations, setLocalTechRelations] = useState<TechRelation[]>(() =>
    loadLocal(LOCAL_TECH_REL_KEY, () => buildSeedTechRelations('local-preview'))
  );
  const [localPendingTasks, setLocalPendingTasks] = useState<PendingTask[]>(() =>
    loadLocal(LOCAL_PENDING_KEY, () => [])
  );

  const [cloudEntries, setCloudEntries] = useState<CostOrdEntry[]>([]);
  const [cloudOrgNodes, setCloudOrgNodes] = useState<OrgNode[]>([]);
  const [cloudTechMembers, setCloudTechMembers] = useState<TechMember[]>([]);
  const [cloudTechRelations, setCloudTechRelations] = useState<TechRelation[]>([]);
  const [cloudPendingTasks, setCloudPendingTasks] = useState<PendingTask[]>([]);
  const seededUidRef = useRef<string | null>(null);
  const seededTechMemberUidRef = useRef<string | null>(null);
  const seededTechRelUidRef = useRef<string | null>(null);
  const cleanedCompletedTaskIdsRef = useRef<Set<string>>(new Set());

  // Modals
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryZoomMode, setEntryZoomMode] = useState(false);
  const [editingEntry, setEditingEntry] = useState<CostOrdEntry | null>(null);
  const [prefillLineage, setPrefillLineage] = useState<Partial<OrgNode> | null>(null);

  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingOrgNode, setEditingOrgNode] = useState<OrgNode | null>(null);
  const [techModalOpen, setTechModalOpen] = useState(false);

  const [dbFilters, setDbFilters] = useState<DatabaseFiltersState>({
    searchQuery: '',
    selectedDate: '',
    typeFilter: 'ALL',
    statusFilter: 'ALL',
    seasonFilter: '',
    category: 'all',
    categoryValue: '',
    periodScope: 'current_week',
    groupMode: 'week',
  });

  const isAdmin = Boolean(
    (user && user.email === ADMIN_EMAIL && user.emailVerified) || appAuthToken
  );
  const canUseCloudDb = Boolean(user && user.emailVerified);

  const entries = useMemo(() => {
    const raw = canUseCloudDb ? cloudEntries : localEntries;
    return [...raw].sort((a, b) => {
      const d = b.date.localeCompare(a.date);
      if (d !== 0) return d;
      return getCreatedMillis(b) - getCreatedMillis(a);
    });
  }, [canUseCloudDb, cloudEntries, localEntries]);

  const orgNodes = useMemo(() => {
    const raw = canUseCloudDb ? cloudOrgNodes : localOrgNodes;
    return [...raw].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a));
  }, [canUseCloudDb, cloudOrgNodes, localOrgNodes]);

  const techMembers = canUseCloudDb ? cloudTechMembers : localTechMembers;

  const techRelations = useMemo(() => {
    const raw = canUseCloudDb ? cloudTechRelations : localTechRelations;
    return [...raw].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a));
  }, [canUseCloudDb, cloudTechRelations, localTechRelations]);

  const pendingTasks = useMemo(() => {
    const raw = canUseCloudDb ? cloudPendingTasks : localPendingTasks;
    return [...raw].sort((a, b) => getCreatedMillis(b) - getCreatedMillis(a));
  }, [canUseCloudDb, cloudPendingTasks, localPendingTasks]);

  const currentWeekStartIso = getCurrentWeekStartIso();

  const archivedOrderingCount = useMemo(() => {
    return entries.filter(
      (e) => e.entryType === 'Ordering' && e.date < currentWeekStartIso
    ).length;
  }, [entries, currentWeekStartIso]);

  const isSearchActive =
    Boolean(dbFilters.searchQuery.trim()) ||
    Boolean(dbFilters.selectedDate) ||
    Boolean(dbFilters.seasonFilter) ||
    (dbFilters.category !== 'all' && Boolean(dbFilters.categoryValue));

  const isSearchExpandingArchives =
    dbFilters.periodScope === 'current_week' && isSearchActive;

  const uniqueDates = useMemo(() => {
    return Array.from(new Set(entries.map((e) => e.date).filter(Boolean))).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [entries]);

  const uniqueSeasons = useMemo(() => {
    return Array.from(new Set(entries.map((e) => e.season).filter(Boolean))).sort((a, b) =>
      a.localeCompare(b, 'fr')
    );
  }, [entries]);

  const categoryValues = useMemo(() => {
    const cat = dbFilters.category;
    if (cat === 'all') return [];
    const set = new Set<string>();
    orgNodes.forEach((n) => {
      if (n[cat]) set.add(n[cat]);
    });
    entries.forEach((e) => {
      const val = e[cat];
      if (val) set.add(val);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [dbFilters.category, orgNodes, entries]);

  const filteredEntries = useMemo(() => {
    const q = normalizeText(dbFilters.searchQuery);
    const catVal = normalizeText(dbFilters.categoryValue);
    const cat = dbFilters.category;

    return entries
      .filter((entry) => {
        if (dbFilters.periodScope === 'current_week' && !isSearchActive) {
          if (entry.entryType === 'Ordering' && entry.date < currentWeekStartIso) {
            return false;
          }
        } else if (dbFilters.periodScope === 'archives') {
          if (!(entry.entryType === 'Ordering' && entry.date < currentWeekStartIso)) {
            return false;
          }
        }

        if (dbFilters.selectedDate && entry.date !== dbFilters.selectedDate) return false;
        if (dbFilters.typeFilter !== 'ALL' && entry.entryType !== dbFilters.typeFilter) return false;
        if (dbFilters.statusFilter !== 'ALL' && entry.status !== dbFilters.statusFilter) return false;
        if (dbFilters.seasonFilter && entry.season !== dbFilters.seasonFilter) return false;

        if (cat !== 'all' && catVal) {
          if (normalizeText(entry[cat] || '') !== catVal) return false;
        }

        if (!q) return true;
        return (
          normalizeText(entry.customer).includes(q) ||
          normalizeText(entry.style).includes(q) ||
          normalizeText(entry.fabricType).includes(q) ||
          normalizeText(entry.season).includes(q) ||
          normalizeText(entry.salesExecutive).includes(q) ||
          normalizeText(entry.merchandisingManager).includes(q) ||
          normalizeText(entry.merchandiser).includes(q) ||
          normalizeText(entry.factory).includes(q) ||
          normalizeText(entry.notes).includes(q)
        );
      })
      .sort((a, b) => {
        const d = b.date.localeCompare(a.date);
        if (d !== 0) return d;
        const tDiff = getCreatedMillis(b) - getCreatedMillis(a);
        if (tDiff !== 0) return tDiff;
        return 0;
      });
  }, [entries, dbFilters, isSearchActive, currentWeekStartIso]);

  const groupedByWeek = useMemo<[string, CostOrdEntry[]][]>(() => {
    const map = new Map<string, CostOrdEntry[]>();
    filteredEntries.forEach((e) => {
      const weekKey = getWeekStartIso(e.date);
      const list = map.get(weekKey) || [];
      list.push(e);
      map.set(weekKey, list);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries]);

  const groupedByDate = useMemo<[string, CostOrdEntry[]][]>(() => {
    const map = new Map<string, CostOrdEntry[]>();
    filteredEntries.forEach((e) => {
      const list = map.get(e.date) || [];
      list.push(e);
      map.set(e.date, list);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries]);

  const dbStats = useMemo(() => {
    const total = filteredEntries.length;
    const costingDone = filteredEntries.filter(
      (e) => e.entryType === 'Costing' && (e.status === 'Terminé' || e.status === 'Validé')
    ).length;
    const orderingDone = filteredEntries.filter(
      (e) => e.entryType === 'Ordering' && (e.status === 'Terminé' || e.status === 'Validé')
    ).length;
    const avgCu =
      total > 0
        ? filteredEntries.reduce((acc, item) => acc + (Number(item.cu) || 0), 0) / total
        : 0;
    return { total, costingDone, orderingDone, avgCu };
  }, [filteredEntries]);

  const hasDbFilters =
    Boolean(dbFilters.searchQuery) ||
    Boolean(dbFilters.selectedDate) ||
    dbFilters.typeFilter !== 'ALL' ||
    dbFilters.statusFilter !== 'ALL' ||
    Boolean(dbFilters.seasonFilter) ||
    dbFilters.category !== 'all' ||
    dbFilters.periodScope !== 'current_week';

  const handleResetDbFilters = () => {
    setDbFilters((prev) => ({
      ...prev,
      searchQuery: '',
      selectedDate: '',
      typeFilter: 'ALL',
      statusFilter: 'ALL',
      seasonFilter: '',
      category: 'all',
      categoryValue: '',
      periodScope: 'current_week',
    }));
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Saison',
      'Customer',
      'Style',
      'Costing / Ordering',
      'Statut',
      'CU',
      'Type Fabric',
      'Lien URL',
      'Sales Executive',
      'Merchandising Manager',
      'Factorie',
      'Merchandiser',
      'Sales Manager',
      'Notes',
    ];
    const escapeCell = (v: string | number) => {
      const s = String(v ?? '');
      if (s.includes('"') || s.includes(';') || s.includes('\n')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };
    const rows = filteredEntries.map((e) =>
      [
        e.date,
        e.season,
        e.customer,
        e.style,
        e.entryType,
        e.status,
        e.cu,
        e.fabricType,
        e.url,
        e.salesExecutive,
        e.merchandisingManager,
        e.factory,
        e.merchandiser,
        e.salesManager,
        e.notes,
      ]
        .map(escapeCell)
        .join(';')
    );
    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `cost-ord-${dbFilters.selectedDate || 'export'}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  useEffect(() => {
    testConnection();
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/auth/status');
        const contentType = res.headers.get('content-type') || '';
        if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json()) as {
            configured?: boolean;
          };
          if (!cancelled) {
            setBackendAvailable(true);
            setAuthConfigured(Boolean(data.configured));
          }
        } else if (!cancelled) {
          setBackendAvailable(false);
        }
      } catch {
        if (!cancelled) {
          setBackendAvailable(false);
        }
      } finally {
        if (!cancelled) {
          setCheckingSession(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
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
    try {
      localStorage.setItem(LOCAL_TECH_KEY, JSON.stringify(localTechMembers));
    } catch {
      // ignore
    }
  }, [localTechMembers]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_TECH_REL_KEY, JSON.stringify(localTechRelations));
    } catch {
      // ignore
    }
  }, [localTechRelations]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PENDING_KEY, JSON.stringify(localPendingTasks));
    } catch {
      // ignore
    }
  }, [localPendingTasks]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);

      if (!currentUser) {
        seededUidRef.current = null;
        seededTechMemberUidRef.current = null;
        seededTechRelUidRef.current = null;
        setCloudEntries([]);
        setCloudOrgNodes([]);
        setCloudTechMembers([]);
        setCloudTechRelations([]);
        setCloudPendingTasks([]);
        return;
      }

      if (!currentUser.emailVerified) {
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

  // Live Firestore subscriptions when authenticated with verified email
  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    setLoadingData(true);
    const adminAccess = user.email === ADMIN_EMAIL && user.emailVerified;

    const orgQuery = adminAccess
      ? query(collection(db, 'orgNodes'))
      : query(collection(db, 'orgNodes'), where('ownerId', '==', user.uid));

    const entriesQuery = adminAccess
      ? query(collection(db, 'costOrdEntries'))
      : query(collection(db, 'costOrdEntries'), where('ownerId', '==', user.uid));

    const techQuery = adminAccess
      ? query(collection(db, 'techMembers'))
      : query(collection(db, 'techMembers'), where('ownerId', '==', user.uid));

    const techRelationsQuery = adminAccess
      ? query(collection(db, 'techRelations'))
      : query(collection(db, 'techRelations'), where('ownerId', '==', user.uid));

    const pendingTasksQuery = adminAccess
      ? query(collection(db, 'pendingTasks'))
      : query(collection(db, 'pendingTasks'), where('ownerId', '==', user.uid));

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

    const unsubTech = onSnapshot(
      techQuery,
      async (snapshot) => {
        const rows: TechMember[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TechMember, 'id'>),
        }));
        setCloudTechMembers(rows);

        if (rows.length === 0 && seededTechMemberUidRef.current !== user.uid) {
          seededTechMemberUidRef.current = user.uid;
          await seedMissingTechMembers(user.uid);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'techMembers');
      }
    );

    const unsubTechRelations = onSnapshot(
      techRelationsQuery,
      async (snapshot) => {
        const rows: TechRelation[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TechRelation, 'id'>),
        }));
        setCloudTechRelations(rows);

        if (rows.length === 0 && seededTechRelUidRef.current !== user.uid) {
          seededTechRelUidRef.current = user.uid;
          await seedMissingTechRelations(user.uid);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'techRelations');
      }
    );

    const unsubPendingTasks = onSnapshot(
      pendingTasksQuery,
      (snapshot) => {
        const rows: PendingTask[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PendingTask, 'id'>),
        }));
        setCloudPendingTasks(rows);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'pendingTasks');
      }
    );

    return () => {
      unsubOrg();
      unsubEntries();
      unsubTech();
      unsubTechRelations();
      unsubPendingTasks();
    };
  }, [authReady, user]);

  // Clean up any pending task already marked Terminé and confirmed present on the work list
  useEffect(() => {
    if (pendingTasks.length === 0 || entries.length === 0) return;
    const entryIds = new Set(entries.map((e) => e.id));
    const staleCompleted = pendingTasks.filter(
      (t) =>
        t.status === 'Terminé' &&
        Boolean(t.linkedEntryId) &&
        entryIds.has(t.linkedEntryId as string) &&
        !cleanedCompletedTaskIdsRef.current.has(t.id)
    );
    if (staleCompleted.length === 0) return;

    staleCompleted.forEach((t) => cleanedCompletedTaskIdsRef.current.add(t.id));

    if (!canUseCloudDb || !user) {
      const toRemove = new Set(staleCompleted.map((t) => t.id));
      setLocalPendingTasks((prev) => prev.filter((t) => !toRemove.has(t.id)));
      return;
    }

    const batch = writeBatch(db);
    staleCompleted.forEach((t) => {
      batch.delete(doc(db, 'pendingTasks', t.id));
    });
    batch.commit().catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, `pendingTasks/${staleCompleted[0].id}`);
    });
  }, [pendingTasks, entries, canUseCloudDb, user]);

  const seedMissingTechMembers = async (uid: string) => {
    const safePrefix = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16);
    const seedMembers = buildSeedTechMembers(uid);
    try {
      const batch = writeBatch(db);
      seedMembers.forEach((member) => {
        const docId = `${safePrefix}-${member.id}`;
        batch.set(doc(db, 'techMembers', docId), {
          ownerId: uid,
          roleType: member.roleType,
          name: member.name,
          factory: member.factory,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seed-tech-members');
    }
  };

  const seedMissingTechRelations = async (uid: string) => {
    const safePrefix = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16);
    const seedRelations = buildSeedTechRelations(uid);
    try {
      const batch = writeBatch(db);
      seedRelations.forEach((rel) => {
        const docId = `${safePrefix}-${rel.id}`;
        batch.set(doc(db, 'techRelations', docId), {
          ownerId: uid,
          patternTech: rel.patternTech,
          garmentTech: rel.garmentTech,
          customerLadies: rel.customerLadies,
          customerMens: rel.customerMens,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seed-tech-relations');
    }
  };

  const seedInitialFirestoreData = async (uid: string) => {
    const safePrefix = uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16);
    const seedNodes = buildSeedOrgNodes(uid);
    const seedEntries = buildSeedCostOrdEntries(uid);
    const seedTechs = buildSeedTechMembers(uid);
    const seedRelations = buildSeedTechRelations(uid);
    seededTechMemberUidRef.current = uid;
    seededTechRelUidRef.current = uid;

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
          customerMens: node.customerMens || '',
          customerLadies: node.customerLadies || '',
          garmentTech: node.garmentTech || '',
          patternTech: node.patternTech || '',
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

      seedTechs.forEach((member) => {
        const docId = `${safePrefix}-${member.id}`;
        batch.set(doc(db, 'techMembers', docId), {
          ownerId: uid,
          roleType: member.roleType,
          name: member.name,
          factory: member.factory,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      seedRelations.forEach((rel) => {
        const docId = `${safePrefix}-${rel.id}`;
        batch.set(doc(db, 'techRelations', docId), {
          ownerId: uid,
          patternTech: rel.patternTech,
          garmentTech: rel.garmentTech,
          customerLadies: rel.customerLadies,
          customerMens: rel.customerMens,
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
      setAuthError(mapFirebaseAuthErrorMessage(err));
    }
  };

  const unsyncedLocalData = useMemo(() => {
    if (!canUseCloudDb || !user) {
      return {
        entries: [] as CostOrdEntry[],
        pendingTasks: [] as PendingTask[],
        orgNodes: [] as OrgNode[],
        totalCount: 0,
      };
    }
    const cloudEntryIds = new Set(cloudEntries.map((e) => e.id));
    const entrySig = (e: Pick<CostOrdEntry, 'date' | 'customer' | 'style' | 'entryType'>) =>
      `${e.date}|${normalizeText(e.customer)}|${normalizeText(e.style)}|${e.entryType}`;
    const cloudEntrySigs = new Set(cloudEntries.map(entrySig));

    const unsyncedEntries = localEntries.filter(
      (e) =>
        !e.id.startsWith('entry-seed-') &&
        !cloudEntryIds.has(e.id) &&
        !cloudEntrySigs.has(entrySig(e))
    );

    const cloudPendingIds = new Set(cloudPendingTasks.map((t) => t.id));
    const pendingSig = (t: Pick<PendingTask, 'customer' | 'style' | 'quantity'>) =>
      `${normalizeText(t.customer)}|${normalizeText(t.style)}|${Number(t.quantity) || 0}`;
    const cloudPendingSigs = new Set(cloudPendingTasks.map(pendingSig));
    const unsyncedPending = localPendingTasks.filter(
      (t) => !cloudPendingIds.has(t.id) && !cloudPendingSigs.has(pendingSig(t))
    );

    const cloudOrgIds = new Set(cloudOrgNodes.map((n) => n.id));
    const orgSig = (n: Pick<OrgNode, 'customer' | 'factory' | 'merchandiser'>) =>
      `${normalizeText(n.customer)}|${normalizeText(n.factory)}|${normalizeText(n.merchandiser)}`;
    const cloudOrgSigs = new Set(cloudOrgNodes.map(orgSig));
    const unsyncedOrgNodes = localOrgNodes.filter(
      (n) =>
        !n.id.startsWith('org-seed-') &&
        !cloudOrgIds.has(n.id) &&
        !cloudOrgSigs.has(orgSig(n))
    );

    return {
      entries: unsyncedEntries,
      pendingTasks: unsyncedPending,
      orgNodes: unsyncedOrgNodes,
      totalCount: unsyncedEntries.length + unsyncedPending.length + unsyncedOrgNodes.length,
    };
  }, [canUseCloudDb, user, cloudEntries, cloudPendingTasks, cloudOrgNodes, localEntries, localPendingTasks, localOrgNodes]);

  const handleSyncLocalToCloud = async () => {
    if (!canUseCloudDb || !user || unsyncedLocalData.totalCount === 0) return;
    setSyncingLocalToCloud(true);
    const todayIso = new Date().toISOString().slice(0, 10);
    const validTypes = new Set<EntryType>(['Costing', 'Ordering', 'Lining', 'Contrast']);
    const validStatuses = new Set<EntryStatus>(['En cours', 'Terminé', 'Validé']);

    try {
      const ops: (() => { ref: ReturnType<typeof doc>; data: Record<string, unknown> })[] = [];

      unsyncedLocalData.orgNodes.forEach((n) => {
        const docId = createSafeId('org');
        ops.push(() => ({
          ref: doc(db, 'orgNodes', docId),
          data: {
            ownerId: user.uid,
            salesManager: (n.salesManager || '').slice(0, FIELD_LIMITS.salesManager),
            salesExecutive: (n.salesExecutive || 'À définir').slice(0, FIELD_LIMITS.salesExecutive),
            merchandisingManager: (n.merchandisingManager || 'À définir').slice(
              0,
              FIELD_LIMITS.merchandisingManager
            ),
            factory: (n.factory || 'TANA').slice(0, FIELD_LIMITS.factory),
            merchandiser: (n.merchandiser || 'À définir').slice(0, FIELD_LIMITS.merchandiser),
            customer: (n.customer || 'Client').slice(0, FIELD_LIMITS.customer),
            customerMens: (n.customerMens || '').slice(0, FIELD_LIMITS.customerMens),
            customerLadies: (n.customerLadies || '').slice(0, FIELD_LIMITS.customerLadies),
            garmentTech: (n.garmentTech || '').slice(0, FIELD_LIMITS.garmentTech),
            patternTech: (n.patternTech || '').slice(0, FIELD_LIMITS.patternTech),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      unsyncedLocalData.entries.forEach((e) => {
        const docId = createSafeId('entry');
        const safeDate = e.date && /^\d{4}-\d{2}-\d{2}$/.test(e.date) ? e.date : todayIso;
        const safeCu = Number(e.cu);
        ops.push(() => ({
          ref: doc(db, 'costOrdEntries', docId),
          data: {
            ownerId: user.uid,
            date: safeDate,
            season: (e.season || 'SS27').slice(0, FIELD_LIMITS.season),
            customer: (e.customer || 'Client').slice(0, FIELD_LIMITS.customer),
            style: (e.style || 'Style').slice(0, FIELD_LIMITS.style),
            color: (e.color || '').slice(0, FIELD_LIMITS.color),
            entryType: validTypes.has(e.entryType) ? e.entryType : 'Costing',
            status: validStatuses.has(e.status) ? e.status : 'En cours',
            cu: !Number.isNaN(safeCu) && safeCu >= 0 && safeCu <= 1000000 ? safeCu : 0,
            fabricType: (e.fabricType || '').slice(0, FIELD_LIMITS.fabricType),
            url: (e.url || '').slice(0, FIELD_LIMITS.url),
            salesManager: (e.salesManager || '').slice(0, FIELD_LIMITS.salesManager),
            salesExecutive: (e.salesExecutive || '').slice(0, FIELD_LIMITS.salesExecutive),
            merchandisingManager: (e.merchandisingManager || '').slice(
              0,
              FIELD_LIMITS.merchandisingManager
            ),
            factory: (e.factory || '').slice(0, FIELD_LIMITS.factory),
            merchandiser: (e.merchandiser || '').slice(0, FIELD_LIMITS.merchandiser),
            notes: (e.notes || '').slice(0, FIELD_LIMITS.notes),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      unsyncedLocalData.pendingTasks.forEach((t) => {
        const docId = createSafeId('task');
        const safeDate = t.date && /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date : todayIso;
        const safeQty = Number(t.quantity);
        ops.push(() => ({
          ref: doc(db, 'pendingTasks', docId),
          data: {
            ownerId: user.uid,
            date: safeDate,
            season: (t.season || 'SS27').slice(0, FIELD_LIMITS.season),
            entryType: t.entryType && validTypes.has(t.entryType) ? t.entryType : 'Costing',
            customer: (t.customer || 'Client').slice(0, FIELD_LIMITS.customer),
            style: (t.style || 'Style').slice(0, FIELD_LIMITS.style),
            merchandiser: (t.merchandiser || '').slice(0, FIELD_LIMITS.merchandiser),
            patternTechStatus: t.patternTechStatus === 'Done' ? 'Done' : 'Not Done',
            quantity: !Number.isNaN(safeQty) && safeQty >= 0 && safeQty <= 1000000 ? safeQty : 0,
            status: t.status === 'Terminé' ? 'Terminé' : 'En cours',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        }));
      });

      for (let i = 0; i < ops.length; i += 350) {
        const chunk = ops.slice(i, i + 350);
        const batch = writeBatch(db);
        chunk.forEach((buildOp) => {
          const { ref, data } = buildOp();
          batch.set(ref, data);
        });
        await batch.commit();
      }

      showToast(
        `${unsyncedLocalData.entries.length} fiche(s) et ${unsyncedLocalData.pendingTasks.length} tâche(s) restaurées dans Firestore !`
      );
    } catch (err) {
      console.error('Sync local to cloud error:', err);
      setAuthError(
        err instanceof Error
          ? `Erreur lors de la restauration vers Firestore : ${err.message}`
          : 'Erreur lors de la restauration vers Firestore.'
      );
    } finally {
      setSyncingLocalToCloud(false);
    }
  };

  const handleExportFullBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      entries,
      pendingTasks,
      orgNodes,
      techMembers,
      techRelations,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `cost-ord-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    showToast('Sauvegarde JSON téléchargée.');
  };

  const handleImportBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        entries?: CostOrdEntry[];
        pendingTasks?: PendingTask[];
        orgNodes?: OrgNode[];
      };
      const importedEntries = Array.isArray(parsed.entries) ? parsed.entries : [];
      const importedPending = Array.isArray(parsed.pendingTasks) ? parsed.pendingTasks : [];
      const importedOrg = Array.isArray(parsed.orgNodes) ? parsed.orgNodes : [];
      if (importedEntries.length === 0 && importedPending.length === 0 && importedOrg.length === 0) {
        showToast('Aucune donnée valide trouvée dans ce fichier.');
        return;
      }

      if (importedEntries.length > 0) {
        setLocalEntries((prev) => {
          const existingIds = new Set(prev.map((x) => x.id));
          const additions = importedEntries.filter((x) => x && x.id && !existingIds.has(x.id));
          return [...additions, ...prev];
        });
      }
      if (importedPending.length > 0) {
        setLocalPendingTasks((prev) => {
          const existingIds = new Set(prev.map((x) => x.id));
          const additions = importedPending.filter((x) => x && x.id && !existingIds.has(x.id));
          return [...additions, ...prev];
        });
      }
      if (importedOrg.length > 0) {
        setLocalOrgNodes((prev) => {
          const existingIds = new Set(prev.map((x) => x.id));
          const additions = importedOrg.filter((x) => x && x.id && !existingIds.has(x.id));
          return [...additions, ...prev];
        });
      }
      showToast(
        `Sauvegarde importée (${importedEntries.length} fiches, ${importedPending.length} tâches).`
      );
    } catch {
      setAuthError('Fichier de sauvegarde JSON invalide.');
    }
  };

  const handleSignOut = async () => {
    if (appAuthToken) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${appAuthToken}` },
        });
      } catch {
        // ignore network failure during token revocation
      }
      setAppAuthToken(null);
      setAppAuthEmail(null);
    }
    if (user) {
      await signOutUser();
    }
    setSidebarOpen(false);
    showToast('Déconnecté.');
  };

  const handleSaveEntry = async (
    payload: Omit<CostOrdEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!canUseCloudDb || !user) {
      if (editingEntry) {
        setLocalEntries((prev) =>
          prev.map((e) =>
            e.id === editingEntry.id ? { ...e, ...payload, updatedAt: Date.now() } : e
          )
        );
        showToast('Fiche mise à jour (aperçu local).');
      } else {
        const now = Date.now();
        const newEntry: CostOrdEntry = {
          id: createSafeId('entry'),
          ownerId: 'local-preview',
          createdAt: now,
          updatedAt: now,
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
    if (!canUseCloudDb || !user) {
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

    if (!canUseCloudDb || !user) {
      const now = Date.now();
      setLocalEntries((prev) => [
        {
          id: createSafeId('entry'),
          ownerId: 'local-preview',
          createdAt: now,
          updatedAt: now,
          ...dupPayload,
        },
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
    if (!canUseCloudDb || !user) {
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
    const normalizedPayload = {
      ...payload,
      customerMens: payload.customerMens || '',
      customerLadies: payload.customerLadies || '',
      garmentTech: payload.garmentTech || '',
      patternTech: payload.patternTech || '',
    };

    if (!canUseCloudDb || !user) {
      if (editingOrgNode) {
        setLocalOrgNodes((prev) =>
          prev.map((n) => (n.id === editingOrgNode.id ? { ...n, ...normalizedPayload } : n))
        );
        showToast('Rattachement mis à jour (aperçu local).');
      } else {
        const now = Date.now();
        setLocalOrgNodes((prev) => [
          {
            id: createSafeId('org'),
            ownerId: 'local-preview',
            createdAt: now,
            updatedAt: now,
            ...normalizedPayload,
          },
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
          ...normalizedPayload,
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
          ...normalizedPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Rattachement ajouté à l’arbre.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleQuickAddCustomer = async (
    payload: Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    const normalizedPayload = {
      ...payload,
      customerMens: payload.customerMens || '',
      customerLadies: payload.customerLadies || '',
      garmentTech: payload.garmentTech || '',
      patternTech: payload.patternTech || '',
    };

    if (!canUseCloudDb || !user) {
      setLocalOrgNodes((prev) => [
        { id: createSafeId('org'), ownerId: 'local-preview', ...normalizedPayload },
        ...prev,
      ]);
      showToast(`Customer « ${normalizedPayload.customer} » ajouté.`);
      return;
    }

    const newId = createSafeId('org');
    const path = `orgNodes/${newId}`;
    try {
      await setDoc(doc(db, 'orgNodes', newId), {
        ownerId: user.uid,
        ...normalizedPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Customer « ${normalizedPayload.customer} » ajouté.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleQuickUpdateCustomer = async (
    nodeId: string,
    payload: Omit<OrgNode, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    const normalizedPayload = {
      ...payload,
      customerMens: payload.customerMens || '',
      customerLadies: payload.customerLadies || '',
      garmentTech: payload.garmentTech || '',
      patternTech: payload.patternTech || '',
    };

    if (!canUseCloudDb || !user) {
      setLocalOrgNodes((prev) =>
        prev.map((n) => (n.id === nodeId ? { ...n, ...normalizedPayload } : n))
      );
      showToast(`Customer « ${normalizedPayload.customer} » mis à jour.`);
      return;
    }

    const path = `orgNodes/${nodeId}`;
    try {
      await updateDoc(doc(db, 'orgNodes', nodeId), {
        ...normalizedPayload,
        updatedAt: serverTimestamp(),
      });
      showToast(`Customer « ${normalizedPayload.customer} » mis à jour.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const handleQuickDeleteCustomer = async (customerName: string): Promise<number> => {
    const norm = normalizeText(customerName);
    const matches = orgNodes.filter((n) => normalizeText(n.customer) === norm);
    if (matches.length === 0) return 0;

    if (!canUseCloudDb || !user) {
      const ids = new Set(matches.map((m) => m.id));
      setLocalOrgNodes((prev) => prev.filter((n) => !ids.has(n.id)));
      showToast(`Customer « ${customerName} » supprimé.`);
      return matches.length;
    }

    try {
      const batch = writeBatch(db);
      matches.forEach((m) => {
        batch.delete(doc(db, 'orgNodes', m.id));
      });
      await batch.commit();
      showToast(`Customer « ${customerName} » supprimé.`);
      return matches.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `orgNodes/${matches[0].id}`);
      return 0;
    }
  };

  const handleSaveTechMember = async (payload: {
    roleType: TechRoleType;
    name: string;
    factory: string;
  }) => {
    const existing = techMembers.find(
      (t) =>
        t.roleType === payload.roleType &&
        normalizeText(t.name) === normalizeText(payload.name)
    );

    if (!canUseCloudDb || !user) {
      if (existing) {
        setLocalTechMembers((prev) =>
          prev.map((t) => (t.id === existing.id ? { ...t, ...payload } : t))
        );
        showToast(`${payload.name} mis à jour.`);
      } else {
        setLocalTechMembers((prev) => [
          { id: createSafeId('tech'), ownerId: 'local-preview', ...payload },
          ...prev,
        ]);
        showToast(`${payload.name} ajouté à la liste.`);
      }
      return;
    }

    if (existing) {
      const path = `techMembers/${existing.id}`;
      try {
        await updateDoc(doc(db, 'techMembers', existing.id), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        showToast(`${payload.name} mis à jour.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      return;
    }

    const newId = createSafeId('tech');
    const path = `techMembers/${newId}`;
    try {
      await setDoc(doc(db, 'techMembers', newId), {
        ownerId: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`${payload.name} enregistré.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const handleUpdateTechMember = async (
    target: { id?: string; oldName: string; roleType: TechRoleType },
    payload: { name: string; factory: string }
  ) => {
    const oldNorm = normalizeText(target.oldName);
    const matchingMember =
      (target.id ? techMembers.find((m) => m.id === target.id) : undefined) ||
      techMembers.find(
        (m) => m.roleType === target.roleType && normalizeText(m.name) === oldNorm
      );

    const shouldRename = oldNorm !== '' && oldNorm !== normalizeText(payload.name);

    if (!canUseCloudDb || !user) {
      if (matchingMember) {
        setLocalTechMembers((prev) =>
          prev.map((m) =>
            m.id === matchingMember.id
              ? { ...m, name: payload.name, factory: payload.factory }
              : m
          )
        );
      } else {
        setLocalTechMembers((prev) => [
          {
            id: createSafeId('tech'),
            ownerId: 'local-preview',
            roleType: target.roleType,
            name: payload.name,
            factory: payload.factory,
          },
          ...prev,
        ]);
      }

      if (shouldRename) {
        setLocalOrgNodes((prev) =>
          prev.map((n) =>
            normalizeText(n[target.roleType] || '') === oldNorm
              ? { ...n, [target.roleType]: payload.name }
              : n
          )
        );
        setLocalTechRelations((prev) =>
          prev.map((r) =>
            normalizeText(r[target.roleType] || '') === oldNorm
              ? { ...r, [target.roleType]: payload.name }
              : r
          )
        );
      }
      showToast(`${payload.name} mis à jour.`);
      return;
    }

    try {
      const batch = writeBatch(db);
      if (matchingMember) {
        batch.update(doc(db, 'techMembers', matchingMember.id), {
          name: payload.name,
          factory: payload.factory,
          updatedAt: serverTimestamp(),
        });
      } else {
        const newId = createSafeId('tech');
        batch.set(doc(db, 'techMembers', newId), {
          ownerId: user.uid,
          roleType: target.roleType,
          name: payload.name,
          factory: payload.factory,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (shouldRename) {
        orgNodes.forEach((n) => {
          if (normalizeText(n[target.roleType] || '') === oldNorm) {
            batch.update(doc(db, 'orgNodes', n.id), {
              [target.roleType]: payload.name,
              updatedAt: serverTimestamp(),
            });
          }
        });
        techRelations.forEach((r) => {
          if (normalizeText(r[target.roleType] || '') === oldNorm) {
            batch.update(doc(db, 'techRelations', r.id), {
              [target.roleType]: payload.name,
              updatedAt: serverTimestamp(),
            });
          }
        });
      }

      await batch.commit();
      showToast(`${payload.name} mis à jour.`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        matchingMember ? `techMembers/${matchingMember.id}` : 'techMembers'
      );
    }
  };

  const handleDeleteTechMember = async (member: TechMember) => {
    if (!canUseCloudDb || !user) {
      setLocalTechMembers((prev) => prev.filter((t) => t.id !== member.id));
      showToast(`${member.name} supprimé.`);
      return;
    }

    const path = `techMembers/${member.id}`;
    try {
      await deleteDoc(doc(db, 'techMembers', member.id));
      showToast(`${member.name} supprimé.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleDeleteTechMemberByName = async (roleType: TechRoleType, name: string) => {
    const norm = normalizeText(name);
    if (!norm) return;
    const matchedMembers = techMembers.filter(
      (t) => t.roleType === roleType && normalizeText(t.name) === norm
    );
    const matchedNodes = orgNodes.filter(
      (n) => normalizeText(n[roleType] || '') === norm
    );

    if (!canUseCloudDb || !user) {
      const memberIds = new Set(matchedMembers.map((m) => m.id));
      if (memberIds.size > 0) {
        setLocalTechMembers((prev) => prev.filter((t) => !memberIds.has(t.id)));
      }
      if (matchedNodes.length > 0) {
        setLocalOrgNodes((prev) =>
          prev.map((n) =>
            normalizeText(n[roleType] || '') === norm ? { ...n, [roleType]: '' } : n
          )
        );
      }
      showToast(`${name} supprimé.`);
      return;
    }

    if (matchedMembers.length === 0 && matchedNodes.length === 0) return;

    try {
      const batch = writeBatch(db);
      matchedMembers.forEach((m) => {
        batch.delete(doc(db, 'techMembers', m.id));
      });
      matchedNodes.forEach((n) => {
        batch.update(doc(db, 'orgNodes', n.id), {
          [roleType]: '',
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(`${name} supprimé.`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.DELETE,
        matchedMembers[0] ? `techMembers/${matchedMembers[0].id}` : `orgNodes/${matchedNodes[0].id}`
      );
    }
  };

  const handleRenameOrgField = async (
    field: EditableOrgField,
    oldValue: string,
    newValue: string
  ) => {
    const oldNorm = normalizeText(oldValue);
    if (!oldNorm || oldNorm === normalizeText(newValue)) return;

    const matchingNodes = orgNodes.filter(
      (n) => normalizeText(n[field] || '') === oldNorm
    );
    const isEntryField =
      field === 'salesManager' ||
      field === 'salesExecutive' ||
      field === 'merchandisingManager' ||
      field === 'factory' ||
      field === 'merchandiser';
    const matchingEntries = isEntryField
      ? entries.filter(
          (e) =>
            normalizeText(e[field] || '') === oldNorm &&
            (isAdmin || e.status !== 'Validé')
        )
      : [];

    if (!canUseCloudDb || !user) {
      if (matchingNodes.length > 0) {
        setLocalOrgNodes((prev) =>
          prev.map((n) =>
            normalizeText(n[field] || '') === oldNorm ? { ...n, [field]: newValue } : n
          )
        );
      }
      if (matchingEntries.length > 0 && isEntryField) {
        setLocalEntries((prev) =>
          prev.map((e) =>
            normalizeText(e[field] || '') === oldNorm &&
            (isAdmin || e.status !== 'Validé')
              ? { ...e, [field]: newValue }
              : e
          )
        );
      }
      showToast(`« ${oldValue} » renommé en « ${newValue} ».`);
      return;
    }

    if (matchingNodes.length === 0 && matchingEntries.length === 0) {
      showToast(`Champ mis à jour : « ${newValue} ».`);
      return;
    }

    try {
      const batch = writeBatch(db);
      matchingNodes.forEach((n) => {
        batch.update(doc(db, 'orgNodes', n.id), {
          [field]: newValue,
          updatedAt: serverTimestamp(),
        });
      });
      matchingEntries.forEach((e) => {
        batch.update(doc(db, 'costOrdEntries', e.id), {
          [field]: newValue,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(`« ${oldValue} » renommé en « ${newValue} ».`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        matchingNodes[0]
          ? `orgNodes/${matchingNodes[0].id}`
          : `costOrdEntries/${matchingEntries[0].id}`
      );
    }
  };

  const handleRenameEntryField = async (
    field: 'season' | 'fabricType',
    oldValue: string,
    newValue: string
  ) => {
    const oldNorm = normalizeText(oldValue);
    if (!oldNorm || oldNorm === normalizeText(newValue)) return;

    const matchingEntries = entries.filter(
      (e) =>
        normalizeText(e[field] || '') === oldNorm &&
        (isAdmin || e.status !== 'Validé')
    );
    if (matchingEntries.length === 0) return;

    if (!canUseCloudDb || !user) {
      setLocalEntries((prev) =>
        prev.map((e) =>
          normalizeText(e[field] || '') === oldNorm && (isAdmin || e.status !== 'Validé')
            ? { ...e, [field]: newValue }
            : e
        )
      );
      showToast(`« ${oldValue} » renommé en « ${newValue} ».`);
      return;
    }

    try {
      const batch = writeBatch(db);
      matchingEntries.forEach((e) => {
        batch.update(doc(db, 'costOrdEntries', e.id), {
          [field]: newValue,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(`« ${oldValue} » renommé en « ${newValue} ».`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `costOrdEntries/${matchingEntries[0].id}`);
    }
  };

  const resolveLineageForCustomer = (customerName: string, merchHint?: string) => {
    const normCust = normalizeText(customerName);
    const normMerch = normalizeText(merchHint || '');
    const exactMatches = orgNodes.filter((n) => normalizeText(n.customer) === normCust);
    const picked =
      (normMerch
        ? exactMatches.find((n) => normalizeText(n.merchandiser) === normMerch)
        : undefined) || exactMatches[0];
    return {
      salesManager: picked?.salesManager || '',
      salesExecutive: picked?.salesExecutive || '',
      merchandisingManager: picked?.merchandisingManager || '',
      factory: picked?.factory || '',
      merchandiser: (merchHint || picked?.merchandiser || '').trim(),
    };
  };

  const promotePendingTaskToEntry = async (
    task: Pick<
      PendingTask,
      | 'id'
      | 'date'
      | 'season'
      | 'entryType'
      | 'customer'
      | 'style'
      | 'merchandiser'
      | 'patternTechStatus'
      | 'quantity'
      | 'linkedEntryId'
    >
  ): Promise<string> => {
    const existingLinked = task.linkedEntryId
      ? entries.find((e) => e.id === task.linkedEntryId)
      : undefined;

    if (existingLinked) {
      setActiveTab('database');
      setEditingEntry(existingLinked);
      setPrefillLineage(null);
      setEntryZoomMode(true);
      setEntryModalOpen(true);
      return existingLinked.id;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const lineage = resolveLineageForCustomer(task.customer, task.merchandiser);
    const noteParts: string[] = [];
    if (task.patternTechStatus) noteParts.push(`Pattern Tech: ${task.patternTechStatus}`);
    if (task.quantity) noteParts.push(`Qté: ${task.quantity}`);

    const entryPayload: Omit<CostOrdEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      date: task.date && /^\d{4}-\d{2}-\d{2}$/.test(task.date) ? task.date : todayIso,
      season: (task.season || 'SS27').trim().slice(0, 40),
      customer: task.customer.trim().slice(0, 120),
      style: task.style.trim().slice(0, 120),
      color: '',
      entryType: task.entryType || 'Costing',
      status: 'Terminé',
      cu: 0,
      fabricType: '',
      url: '',
      salesManager: lineage.salesManager,
      salesExecutive: lineage.salesExecutive,
      merchandisingManager: lineage.merchandisingManager,
      factory: lineage.factory,
      merchandiser: lineage.merchandiser,
      notes: noteParts.join(' · ').slice(0, 500),
    };

    const newEntryId = createSafeId('entry');
    const now = Date.now();
    const createdEntry: CostOrdEntry = {
      id: newEntryId,
      ownerId: canUseCloudDb && user ? user.uid : 'local-preview',
      createdAt: now,
      updatedAt: now,
      ...entryPayload,
    };

    if (!canUseCloudDb || !user) {
      setLocalEntries((prev) => [createdEntry, ...prev]);
    } else {
      try {
        await setDoc(doc(db, 'costOrdEntries', newEntryId), {
          ownerId: user.uid,
          ...entryPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `costOrdEntries/${newEntryId}`);
      }
    }

    setActiveTab('database');
    setEditingEntry(createdEntry);
    setPrefillLineage(null);
    setEntryZoomMode(true);
    setEntryModalOpen(true);
    showToast('Tâche terminée ajoutée au suivi — complétez les détails.');
    return newEntryId;
  };

  const handleAddPendingTask = async (payload: PendingTaskPayload) => {
    const newId = createSafeId('task');

    // If created directly as Terminé, place it straight onto the work list + open Grand Zoom (do not keep in pending)
    if (payload.status === 'Terminé') {
      await promotePendingTaskToEntry({
        id: newId,
        ...payload,
      });
      return;
    }

    if (!canUseCloudDb || !user) {
      const now = Date.now();
      const newTask: PendingTask = {
        id: newId,
        ownerId: 'local-preview',
        createdAt: now,
        updatedAt: now,
        ...payload,
      };
      setLocalPendingTasks((prev) => [newTask, ...prev]);
      showToast('Tâche pending ajoutée.');
      return;
    }

    try {
      await setDoc(doc(db, 'pendingTasks', newId), {
        ownerId: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast('Tâche pending enregistrée.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `pendingTasks/${newId}`);
    }
  };

  const handleUpdatePendingTask = async (
    taskId: string,
    payload: PendingTaskPayload
  ) => {
    const existingTask = pendingTasks.find((t) => t.id === taskId);

    // When a pending task is completed, move it to the work list, open Grand Zoom, and remove it from pending tasks
    if (payload.status === 'Terminé') {
      await promotePendingTaskToEntry({
        id: taskId,
        ...payload,
        linkedEntryId: existingTask?.linkedEntryId,
      });

      if (!canUseCloudDb || !user) {
        setLocalPendingTasks((prev) => prev.filter((t) => t.id !== taskId));
        return;
      }

      try {
        await deleteDoc(doc(db, 'pendingTasks', taskId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `pendingTasks/${taskId}`);
      }
      return;
    }

    if (!canUseCloudDb || !user) {
      setLocalPendingTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                ...payload,
                updatedAt: Date.now(),
              }
            : t
        )
      );
      showToast('Tâche pending mise à jour.');
      return;
    }

    try {
      await updateDoc(doc(db, 'pendingTasks', taskId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      showToast('Tâche pending mise à jour.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pendingTasks/${taskId}`);
    }
  };

  const handleTogglePendingTaskStatus = async (task: PendingTask) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const nextStatus: PendingTaskStatus = task.status === 'Terminé' ? 'En cours' : 'Terminé';
    await handleUpdatePendingTask(task.id, {
      date: task.date && /^\d{4}-\d{2}-\d{2}$/.test(task.date) ? task.date : todayIso,
      season: task.season || 'SS27',
      entryType: task.entryType || 'Costing',
      customer: task.customer,
      style: task.style,
      merchandiser: task.merchandiser || '',
      patternTechStatus: task.patternTechStatus || 'Not Done',
      quantity: Number(task.quantity) || 0,
      status: nextStatus,
    });
  };

  const handleOpenPendingLinkedEntry = async (task: PendingTask) => {
    await promotePendingTaskToEntry(task);
    if (task.status === 'Terminé') {
      if (!canUseCloudDb || !user) {
        setLocalPendingTasks((prev) => prev.filter((t) => t.id !== task.id));
      } else {
        try {
          await deleteDoc(doc(db, 'pendingTasks', task.id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `pendingTasks/${task.id}`);
        }
      }
    }
  };

  const handleDeletePendingTask = async (task: PendingTask) => {
    if (!canUseCloudDb || !user) {
      setLocalPendingTasks((prev) => prev.filter((t) => t.id !== task.id));
      showToast('Tâche pending supprimée.');
      return;
    }

    try {
      await deleteDoc(doc(db, 'pendingTasks', task.id));
      showToast('Tâche pending supprimée.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `pendingTasks/${task.id}`);
    }
  };

  const handleClearOrgField = async (
    field: 'salesManager' | 'customerMens' | 'customerLadies',
    value: string
  ) => {
    const norm = normalizeText(value);
    if (!norm) return;
    const matchingNodes = orgNodes.filter(
      (n) => normalizeText(n[field] || '') === norm
    );

    if (!canUseCloudDb || !user) {
      if (matchingNodes.length > 0) {
        setLocalOrgNodes((prev) =>
          prev.map((n) =>
            normalizeText(n[field] || '') === norm ? { ...n, [field]: '' } : n
          )
        );
      }
      showToast(`« ${value} » effacé.`);
      return;
    }

    if (matchingNodes.length === 0) return;

    try {
      const batch = writeBatch(db);
      matchingNodes.forEach((n) => {
        batch.update(doc(db, 'orgNodes', n.id), {
          [field]: '',
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(`« ${value} » supprimé des fiches associées.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orgNodes/${matchingNodes[0].id}`);
    }
  };

  const handleSaveTechRelation = async (
    payload: {
      patternTech: string;
      garmentTech: string;
      customerLadies: string;
      customerMens: string;
    },
    editingId?: string
  ) => {
    if (!canUseCloudDb || !user) {
      if (editingId) {
        setLocalTechRelations((prev) =>
          prev.map((r) => (r.id === editingId ? { ...r, ...payload } : r))
        );
        showToast('Relation Tech ↔ Customer mise à jour.');
      } else {
        const now = Date.now();
        setLocalTechRelations((prev) => [
          {
            id: createSafeId('rel'),
            ownerId: 'local-preview',
            createdAt: now,
            updatedAt: now,
            ...payload,
          },
          ...prev,
        ]);
        showToast('Relation Tech ↔ Customer ajoutée.');
      }
      return;
    }

    if (editingId) {
      const path = `techRelations/${editingId}`;
      try {
        await updateDoc(doc(db, 'techRelations', editingId), {
          ...payload,
          updatedAt: serverTimestamp(),
        });
        showToast('Relation Tech ↔ Customer mise à jour.');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const newId = createSafeId('rel');
      const path = `techRelations/${newId}`;
      try {
        await setDoc(doc(db, 'techRelations', newId), {
          ownerId: user.uid,
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Relation Tech ↔ Customer enregistrée.');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const handleDeleteTechRelation = async (relation: TechRelation) => {
    if (!canUseCloudDb || !user) {
      setLocalTechRelations((prev) => prev.filter((r) => r.id !== relation.id));
      showToast('Relation Tech ↔ Customer supprimée.');
      return;
    }

    const path = `techRelations/${relation.id}`;
    try {
      await deleteDoc(doc(db, 'techRelations', relation.id));
      showToast('Relation Tech ↔ Customer supprimée.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleBatchUpdateOrgNodes = async (
    updates: {
      id: string;
      garmentTech: string;
      patternTech: string;
      customerMens: string;
      customerLadies: string;
    }[]
  ) => {
    if (updates.length === 0) return;

    if (!canUseCloudDb || !user) {
      const updateMap = new Map(updates.map((u) => [u.id, u]));
      setLocalOrgNodes((prev) =>
        prev.map((n) => {
          const u = updateMap.get(n.id);
          return u
            ? {
                ...n,
                garmentTech: u.garmentTech,
                patternTech: u.patternTech,
                customerMens: u.customerMens,
                customerLadies: u.customerLadies,
              }
            : n;
        })
      );
      showToast(`${updates.length} fiche(s) généalogique(s) mise(s) à jour.`);
      return;
    }

    try {
      const batch = writeBatch(db);
      updates.forEach((u) => {
        batch.update(doc(db, 'orgNodes', u.id), {
          garmentTech: u.garmentTech,
          patternTech: u.patternTech,
          customerMens: u.customerMens,
          customerLadies: u.customerLadies,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      showToast(`${updates.length} fiche(s) synchronisée(s).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orgNodes/${updates[0].id}`);
    }
  };

  const handleDeleteOrgNode = async (node: OrgNode) => {
    if (!canUseCloudDb || !user) {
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
    setEntryZoomMode(false);
    setEditingEntry(null);
    setPrefillLineage(lineage || null);
    setEntryModalOpen(true);
  };

  const openEditEntryModal = (entry: CostOrdEntry) => {
    setEntryZoomMode(false);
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
      activeClass:
        'bg-gradient-to-b from-blue-500 to-blue-600 text-white border border-blue-400/70 btn-3d',
    },
    {
      id: 'genealogy',
      label: 'Arbre Généalogique',
      icon: <GitBranch className="w-4 h-4 shrink-0" />,
      activeClass:
        'bg-gradient-to-b from-violet-500 to-purple-600 text-white border border-violet-400/70 btn-3d',
    },
    {
      id: 'summary',
      label: 'Synthèse Équipes',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
      activeClass:
        'bg-gradient-to-b from-emerald-500 to-teal-600 text-white border border-emerald-400/70 btn-3d',
    },
  ];

  const activeBreadcrumb = useMemo(() => {
    if (activeTab === 'database') return 'Suivi Quotidien Costing & Ordering';
    if (activeTab === 'genealogy') return 'Arbre Généalogique & Recherche';
    return 'Synthèse par Factorie & Sales Executive';
  }, [activeTab]);

  const isAuthenticated = Boolean(appAuthToken || user);

  if (checkingSession || !authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-white border border-slate-300 rounded-2xl px-6 py-5 flex items-center gap-3 surface-3d">
          <img
            src="/src/assets/images/cost_ord_logo_1796287757286.jpg"
            alt="Logo Cost - Ord"
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-lg object-cover border border-slate-300"
          />
          <div className="text-sm font-semibold text-slate-800">Chargement de Cost - Ord...</div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <LoginPage
        configured={authConfigured}
        backendAvailable={backendAvailable}
        onAuthenticated={({ token, email }) => {
          setAppAuthToken(token);
          setAppAuthEmail(email);
          setAuthConfigured(true);
          setAuthError('');
          showToast('Connexion réussie.');
        }}
        onGoogleSignIn={handleSignIn}
        externalError={authError}
      />
    );
  }

  return (
    <div className="min-h-screen text-slate-900 flex">
      {/* Collapsible Sidebar Backdrop (hidden by default on all screens, opens on click) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px]"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation + Embedded Controls (Hidden by default; shown on click) */}
      <aside
        aria-hidden={!sidebarOpen}
        className={`fixed inset-y-0 left-0 z-50 w-[280px] shrink-0 sidebar-3d-bg border-r border-blue-900/80 flex flex-col transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none'
        }`}
      >
        <div className="h-14 px-4 border-b border-blue-800/70 bg-blue-950/60 backdrop-blur-xs flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {!logoImgError ? (
              <img
                src="/src/assets/images/cost_ord_logo_1796287757286.jpg"
                alt="Logo 3D Cost - Ord"
                referrerPolicy="no-referrer"
                onError={() => setLogoImgError(true)}
                className="w-8 h-8 rounded-xl object-cover border border-blue-400/40 shadow-md shrink-0 bg-white"
              />
            ) : (
              <div className="w-8 h-8 rounded-xl bg-gradient-to-b from-blue-500 to-blue-700 text-white text-[11px] font-bold flex items-center justify-center shrink-0 shadow-md">
                C-O
              </div>
            )}
            <span className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              Cost - Ord
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Masquer le panneau"
            className="p-1.5 text-blue-200 hover:text-white hover:bg-blue-800/60 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {/* Navigation */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer whitespace-nowrap transition-all ${
                    active
                      ? item.activeClass
                      : 'bg-blue-950/55 text-blue-100 border border-blue-700/60 hover:text-white hover:bg-blue-800/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* KPIs + Filters + CSV Export inside Left Sidebar */}
          {activeTab === 'database' && (
            <SidebarDatabaseControls
              filters={dbFilters}
              onChangeFilters={(next) =>
                setDbFilters((prev) => ({ ...prev, ...next }))
              }
              onResetFilters={handleResetDbFilters}
              hasFilters={hasDbFilters}
              isSearchExpandingArchives={isSearchExpandingArchives}
              archivedOrderingCount={archivedOrderingCount}
              uniqueDates={uniqueDates}
              uniqueSeasons={uniqueSeasons}
              categoryValues={categoryValues}
              stats={dbStats}
              onExportCsv={handleExportCsv}
            />
          )}
        </div>

        {/* Light 3D Palette Switcher + Auth Compact Footer */}
        <div className="p-3.5 border-t border-blue-800/70 bg-blue-950/65 space-y-2.5 shrink-0">
          <div className="bg-blue-900/55 border border-blue-700/60 rounded-xl p-2.5 space-y-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-blue-100">
              <Palette className="w-3.5 h-3.5 text-sky-300" />
              <span>Couleur 3D claire</span>
            </div>
            <div className="grid grid-cols-3 gap-1">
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
                    className={`flex items-center justify-center gap-1 py-1 px-1.5 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer ${
                      selected
                        ? 'bg-white text-slate-900 border-white shadow-sm'
                        : 'bg-blue-950/70 text-blue-100 border-blue-700/70 hover:bg-blue-800/70 hover:text-white'
                    }`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-xs border border-black/15 ${themeOpt.swatch}`} />
                    <span>{themeOpt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-blue-900/55 border border-blue-700/60 rounded-xl p-2.5 space-y-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {canUseCloudDb ? (
                  <Cloud className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                )}
                <span className="text-[11px] font-medium text-white truncate">
                  {user?.displayName || user?.email || appAuthEmail}
                </span>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                title="Déconnexion"
                aria-label="Déconnexion"
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg btn-3d-danger cursor-pointer shrink-0"
              >
                <LogOut className="w-3 h-3" />
                <span>Quitter</span>
              </button>
            </div>
            {!canUseCloudDb && (
              <button
                type="button"
                onClick={handleSignIn}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded-xl btn-3d-electric cursor-pointer whitespace-nowrap"
              >
                <LogIn className="w-3 h-3" />
                Synchroniser Google
              </button>
            )}
            <div className="grid grid-cols-2 gap-1.5 pt-1">
              <button
                type="button"
                onClick={handleExportFullBackup}
                title="Télécharger une sauvegarde complète JSON"
                className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-semibold text-blue-100 bg-blue-950/70 border border-blue-700/70 rounded-lg hover:bg-blue-800/70 cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span>Sauvegarde</span>
              </button>
              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                title="Importer une sauvegarde JSON"
                className="inline-flex items-center justify-center gap-1 px-2 py-1 text-[10px] font-semibold text-blue-100 bg-blue-950/70 border border-blue-700/70 rounded-lg hover:bg-blue-800/70 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span>Importer</span>
              </button>
              <input
                ref={backupFileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportBackupFile}
                className="hidden"
              />
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clear Light Rounded 3D Top Header Bar */}
        <header className="h-13 mx-2.5 lg:mx-3.5 mt-2.5 rounded-2xl topbar-3d border border-slate-200/90 px-3.5 lg:px-5 flex items-center justify-between gap-3 sticky top-2.5 z-30">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label={sidebarOpen ? 'Masquer le panneau latéral' : 'Afficher le panneau latéral'}
              aria-expanded={sidebarOpen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-gradient-to-b from-[#163675] to-[#0f244d] border border-blue-900 rounded-xl btn-3d cursor-pointer whitespace-nowrap shrink-0"
            >
              <Menu className="w-4 h-4" />
              <span className="hidden sm:inline">Menu</span>
            </button>

            <div className="flex items-center gap-2 text-xs min-w-0">
              {!logoImgError ? (
                <img
                  src="/src/assets/images/cost_ord_logo_1796287757286.jpg"
                  alt="Logo 3D Cost - Ord"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoImgError(true)}
                  className="w-7 h-7 rounded-xl object-cover border border-slate-300 shadow-xs shrink-0 bg-white"
                />
              ) : (
                <div className="w-7 h-7 rounded-xl bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  C-O
                </div>
              )}
              <span className="font-display font-bold text-[#0f244d] hidden sm:inline whitespace-nowrap">
                Cost - Ord
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-semibold text-slate-800 truncate text-sm">
                {activeBreadcrumb}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openNewEntryModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl btn-3d-electric cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nouvelle entrée</span>
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              title="Déconnexion"
              aria-label="Déconnexion"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl btn-3d-danger cursor-pointer whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Déconnexion</span>
            </button>
          </div>
        </header>

        {/* Auth Error Notice (if any) */}
        {authError && (
          <div className="mx-3 lg:mx-5 mt-3 p-3 bg-rose-50 border border-rose-300 rounded-2xl text-xs text-rose-800 flex items-center justify-between gap-3 surface-3d-sm">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError('')}
              className="text-rose-800 hover:underline font-semibold cursor-pointer shrink-0"
            >
              Fermer
            </button>
          </div>
        )}

        {/* Email verification notice if logged in via Firebase Email/Password without verification */}
        {user && !user.emailVerified && (
          <div className="mx-3 lg:mx-5 mt-3 p-3 bg-amber-50 border border-amber-300 rounded-2xl text-xs text-amber-950 flex flex-wrap items-center justify-between gap-2 surface-3d-sm">
            <span>
              Votre adresse e-mail ({user.email}) n’est pas encore vérifiée : les données sont actuellement lues en mode local. Vérifiez votre boîte e-mail puis rechargez, ou connectez-vous via Google.
            </span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Actualiser</span>
            </button>
          </div>
        )}

        {/* Unsynced Local Data Recovery Banner */}
        {canUseCloudDb && unsyncedLocalData.totalCount > 0 && (
          <div className="mx-3 lg:mx-5 mt-3 p-3 bg-gradient-to-r from-amber-50 via-sky-50 to-emerald-50 border border-amber-300 rounded-2xl text-xs text-slate-900 flex flex-wrap items-center justify-between gap-3 surface-3d-sm">
            <div className="space-y-0.5">
              <div className="font-bold text-slate-900">
                Données locales détectées sur ce navigateur ({unsyncedLocalData.entries.length} fiche(s),{' '}
                {unsyncedLocalData.pendingTasks.length} tâche(s) pending)
              </div>
              <p className="text-[11px] text-slate-700">
                Ces saisies avaient été enregistrées hors-ligne/mode local avant votre connexion Cloud Firestore. Cliquez pour les restaurer sur votre compte.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportFullBackup}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exporter JSON</span>
              </button>
              <button
                type="button"
                disabled={syncingLocalToCloud}
                onClick={handleSyncLocalToCloud}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl btn-3d-electric disabled:opacity-60 cursor-pointer"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>
                  {syncingLocalToCloud
                    ? 'Restauration en cours...'
                    : 'Restaurer vers Firestore'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Main Workspace Content (Left Main Workspace + Right Pending Tasks below Déconnexion) */}
        <main className="flex-1 p-2.5 lg:p-3.5 max-w-[1600px] w-full mx-auto flex flex-col lg:flex-row items-start gap-3">
          <div className="flex-1 min-w-0 w-full">
            {loadingData && canUseCloudDb && entries.length === 0 ? (
              <div className="space-y-3">
                <div className="h-20 bg-white border border-slate-200 rounded-xl animate-pulse" />
                <div className="h-56 bg-white border border-slate-200 rounded-xl animate-pulse" />
              </div>
            ) : (
              <>
                {activeTab === 'database' && (
                  <DailyDatabaseView
                    filteredEntries={filteredEntries}
                    groupedByWeek={groupedByWeek}
                    groupedByDate={groupedByDate}
                    groupMode={dbFilters.groupMode}
                    periodScope={dbFilters.periodScope}
                    currentWeekStartIso={currentWeekStartIso}
                    isSearchExpandingArchives={isSearchExpandingArchives}
                    hasFilters={hasDbFilters}
                    isAdmin={isAdmin}
                    onResetFilters={handleResetDbFilters}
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
                    techMembers={techMembers}
                    techRelations={techRelations}
                    entries={entries}
                    onAddOrgNode={() => {
                      setEditingOrgNode(null);
                      setOrgModalOpen(true);
                    }}
                    onOpenTechListsModal={() => setTechModalOpen(true)}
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
          </div>

          <PendingTasksPanel
            tasks={pendingTasks}
            customerSuggestions={Array.from(
              new Set(orgNodes.map((n) => n.customer).filter(Boolean))
            ).sort((a, b) => a.localeCompare(b, 'fr'))}
            seasonSuggestions={Array.from(
              new Set(['S27', 'SS27', 'AW27', 'SS28', 'AW28', ...entries.map((e) => e.season)].filter(Boolean))
            ).sort((a, b) => a.localeCompare(b, 'fr'))}
            merchSuggestions={Array.from(
              new Set(orgNodes.map((n) => n.merchandiser).filter(Boolean))
            ).sort((a, b) => a.localeCompare(b, 'fr'))}
            orgNodes={orgNodes}
            onAddTask={handleAddPendingTask}
            onUpdateTask={handleUpdatePendingTask}
            onToggleStatus={handleTogglePendingTaskStatus}
            onDeleteTask={handleDeletePendingTask}
            onOpenLinkedEntry={handleOpenPendingLinkedEntry}
          />
        </main>
      </div>

      {/* Modals */}
      <EntryFormModal
        isOpen={entryModalOpen}
        onClose={() => {
          setEntryModalOpen(false);
          setEntryZoomMode(false);
        }}
        onSave={handleSaveEntry}
        onQuickAddCustomer={handleQuickAddCustomer}
        onQuickUpdateCustomer={handleQuickUpdateCustomer}
        onQuickDeleteCustomer={handleQuickDeleteCustomer}
        onSaveTechMember={handleSaveTechMember}
        onUpdateTechMember={handleUpdateTechMember}
        onDeleteTechMemberByName={handleDeleteTechMemberByName}
        onRenameOrgField={handleRenameOrgField}
        onRenameEntryField={handleRenameEntryField}
        onClearOrgField={handleClearOrgField}
        initialEntry={editingEntry}
        prefillLineage={prefillLineage}
        orgNodes={orgNodes}
        techMembers={techMembers}
        techRelations={techRelations}
        entries={entries}
        isAdmin={isAdmin}
        zoomed={entryZoomMode}
      />

      <OrgNodeModal
        isOpen={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
        onSave={handleSaveOrgNode}
        onSaveTechMember={handleSaveTechMember}
        onUpdateTechMember={handleUpdateTechMember}
        onDeleteTechMemberByName={handleDeleteTechMemberByName}
        onRenameOrgField={handleRenameOrgField}
        onClearOrgField={handleClearOrgField}
        initialNode={editingOrgNode}
        orgNodes={orgNodes}
        techMembers={techMembers}
      />

      <TechListsModal
        isOpen={techModalOpen}
        onClose={() => setTechModalOpen(false)}
        orgNodes={orgNodes}
        techMembers={techMembers}
        techRelations={techRelations}
        onSaveTechMember={handleSaveTechMember}
        onUpdateTechMember={handleUpdateTechMember}
        onDeleteTechMember={handleDeleteTechMember}
        onSaveTechRelation={handleSaveTechRelation}
        onDeleteTechRelation={handleDeleteTechRelation}
        onBatchUpdateOrgNodes={handleBatchUpdateOrgNodes}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 bg-gradient-to-r from-[#0d2149] to-[#1a3e84] text-white text-xs font-semibold rounded-xl border border-blue-400/30 shadow-xl"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  DATE_KEY_PATTERN,
  getDayOfYear,
  isSaturdayDateKey,
  toLocalDateKey,
} from '../lib/stats';
import type {
  ShabbatDay,
  ShabbatMode,
  SneezeEvent,
  ToastNotice,
} from '../types';

interface SneezeContextValue {
  user: User | null;
  authReady: boolean;
  dataLoading: boolean;
  signingIn: boolean;
  authError: string | null;
  sneezes: SneezeEvent[];
  shabbatDays: ShabbatDay[];
  holidayDates: string[];
  todayKey: string;
  isTodaySaturday: boolean;
  isTodayHolidayOverride: boolean;
  isTodayShabbatMode: boolean;
  todayShabbatMode: ShabbatMode;
  todayShabbatCount: number;
  todayCount: number;
  yearTotal: number;
  yearDailyAvg: number;
  currentDayOfYear: number;
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  pushToast: (message: string, tone?: ToastNotice['tone'], undoAction?: () => void) => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  logSneeze: (dateKey?: string) => void;
  deleteSneeze: (sneezeId: string) => void;
  setShabbatCount: (count: number, dateKey?: string) => void;
  setDayTotal: (dateKey: string, targetCount: number) => void;
  toggleHolidayDate: (dateKey: string) => Promise<void>;
  addHolidayDate: (dateKey: string) => Promise<void>;
  removeHolidayDate: (dateKey: string) => Promise<void>;
}

const SneezeContext = createContext<SneezeContextValue | null>(null);

function makeSneezeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  }
  return `snz_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function SneezeProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [sneezes, setSneezes] = useState<SneezeEvent[]>([]);
  const [shabbatDays, setShabbatDays] = useState<ShabbatDay[]>([]);
  const [holidayDates, setHolidayDates] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const profileReadyRef = useRef<string | null>(null);
  const shabbatDocKeysRef = useRef<Set<string>>(new Set());
  const shabbatWriteQueueRef = useRef<Map<string, Promise<void>>>(new Map());
  const pendingSneezeCreatesRef = useRef<Map<string, Promise<void>>>(new Map());
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  const [todayKey, setTodayKey] = useState<string>(() => toLocalDateKey());
  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = toLocalDateKey();
      setTodayKey((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (message: string, tone: ToastNotice['tone'] = 'neutral', undoAction?: () => void) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-1), { id, message, tone, undoAction }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, undoAction ? 4500 : 2600);
    },
    []
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        profileReadyRef.current = null;
        shabbatDocKeysRef.current.clear();
        shabbatWriteQueueRef.current.clear();
        pendingSneezeCreatesRef.current.clear();
        setSneezes([]);
        setShabbatDays([]);
        setHolidayDates([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    let cancelled = false;
    setDataLoading(true);
    let unsubProfile: (() => void) | undefined;
    let unsubSneezes: (() => void) | undefined;
    let unsubShabbat: (() => void) | undefined;

    const userPath = `users/${uid}`;
    const sneezesPath = `users/${uid}/sneezes`;
    const shabbatPath = `users/${uid}/shabbatDays`;

    // Subscribe to data listeners immediately in parallel with profile check
    // so logging/rendering is fast from the first moment.
    let sneezesLoaded = false;
    let shabbatLoaded = false;

    const finishLoadingCheck = () => {
      if (sneezesLoaded && shabbatLoaded) {
        setDataLoading(false);
      }
    };

    const init = async () => {
      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName: (user?.displayName || user?.email?.split('@')[0] || 'Sneezer').slice(0, 120),
            holidayDates: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        profileReadyRef.current = uid;
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.WRITE, userPath);
          } catch (wrapped) {
            setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
        return;
      }

      if (cancelled) return;

      unsubProfile = onSnapshot(
        doc(db, 'users', uid),
        (docSnap) => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            const list = Array.isArray(data.holidayDates)
              ? data.holidayDates.filter(
                  (d): d is string => typeof d === 'string' && DATE_KEY_PATTERN.test(d)
                )
              : [];
            setHolidayDates(list);
          }
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.GET, userPath);
          } catch (wrapped) {
            setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      );

      const sneezesQuery = query(
        collection(db, 'users', uid, 'sneezes'),
        where('uid', '==', uid),
        limit(1000)
      );

      unsubSneezes = onSnapshot(
        sneezesQuery,
        (snapshot) => {
          const items: SneezeEvent[] = [];
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            items.push({
              id: docSnap.id,
              uid: d.uid,
              dateKey: d.dateKey,
              occurredAtIso: d.occurredAtIso,
              createdAt: d.createdAt,
              updatedAt: d.updatedAt,
            });
          });
          items.sort((a, b) => (b.occurredAtIso || '').localeCompare(a.occurredAtIso || ''));
          setSneezes(items);
          sneezesLoaded = true;
          finishLoadingCheck();
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, sneezesPath);
          } catch (wrapped) {
            setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      );

      const shabbatQuery = query(
        collection(db, 'users', uid, 'shabbatDays'),
        where('uid', '==', uid),
        limit(400)
      );

      unsubShabbat = onSnapshot(
        shabbatQuery,
        (snapshot) => {
          const items: ShabbatDay[] = [];
          const keys = new Set<string>();
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            keys.add(docSnap.id);
            items.push({
              dateKey: docSnap.id,
              uid: d.uid,
              count: Number(d.count) || 0,
              mode: d.mode === 'holiday' ? 'holiday' : 'saturday',
              createdAt: d.createdAt,
              updatedAt: d.updatedAt,
            });
          });
          shabbatDocKeysRef.current = keys;
          items.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
          setShabbatDays(items);
          shabbatLoaded = true;
          finishLoadingCheck();
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, shabbatPath);
          } catch (wrapped) {
            setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      );
    };

    void init();

    return () => {
      cancelled = true;
      unsubProfile?.();
      unsubSneezes?.();
      unsubShabbat?.();
    };
  }, [authReady, uid, user?.displayName, user?.email]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('Signed in and synced across devices.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in was cancelled or blocked.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
        pushToast('Could not sign in with Google.', 'error');
      }
    } finally {
      setSigningIn(false);
    }
  }, [pushToast]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    pushToast('Signed out.', 'neutral');
  }, [pushToast]);

  const ensureProfileExists = useCallback(async (currentUid: string) => {
    if (profileReadyRef.current === currentUid) return;
    const ref = doc(db, 'users', currentUid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: currentUid,
        displayName: (
          auth.currentUser?.displayName ||
          auth.currentUser?.email?.split('@')[0] ||
          'Sneezer'
        ).slice(0, 120),
        holidayDates: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    profileReadyRef.current = currentUid;
  }, []);

  const logBackgroundError = useCallback(
    (err: unknown, op: OperationType, path: string) => {
      try {
        handleFirestoreError(err, op, path);
      } catch (wrapped) {
        const msg = wrapped instanceof Error ? wrapped.message : String(wrapped);
        console.error('Background Firestore write failed:', msg);
      }
    },
    []
  );

  const enqueueShabbatWrite = useCallback(
    (dateKey: string, task: () => Promise<void>) => {
      const prev = shabbatWriteQueueRef.current.get(dateKey) ?? Promise.resolve();
      const next = prev.catch(() => undefined).then(task);
      shabbatWriteQueueRef.current.set(dateKey, next);
      void next.finally(() => {
        if (shabbatWriteQueueRef.current.get(dateKey) === next) {
          shabbatWriteQueueRef.current.delete(dateKey);
        }
      });
    },
    []
  );

  const deleteSneeze = useCallback(
    (sneezeId: string) => {
      if (!uid) return;
      const path = `users/${uid}/sneezes/${sneezeId}`;
      // Instant optimistic removal
      setSneezes((prev) => prev.filter((s) => s.id !== sneezeId));
      void (async () => {
        try {
          const pendingCreate = pendingSneezeCreatesRef.current.get(sneezeId);
          if (pendingCreate) {
            await pendingCreate.catch(() => undefined);
          }
          await deleteDoc(doc(db, 'users', uid, 'sneezes', sneezeId));
        } catch (err) {
          pushToast('Could not remove sneeze.', 'error');
          logBackgroundError(err, OperationType.DELETE, path);
        }
      })();
    },
    [uid, pushToast, logBackgroundError]
  );

  // Instant optimistic +1 sneeze log (no blocking wait on Firestore round-trip)
  const logSneeze = useCallback(
    (dateKeyArg?: string) => {
      if (!uid) {
        pushToast('Sign in with Google to save sneezes.', 'error');
        return;
      }
      const sneezeId = makeSneezeId();
      const dateKey = dateKeyArg && DATE_KEY_PATTERN.test(dateKeyArg) ? dateKeyArg : todayKey;
      const occurredAtIso =
        dateKey === todayKey ? new Date().toISOString() : `${dateKey}T12:00:00.000Z`;

      const optimisticEvent: SneezeEvent = {
        id: sneezeId,
        uid,
        dateKey,
        occurredAtIso,
      };

      // Update UI immediately
      setSneezes((prev) => [optimisticEvent, ...prev]);
      pushToast(
        dateKey === todayKey ? 'Bless you! +1 logged.' : `Logged for ${dateKey}.`,
        'success',
        () => deleteSneeze(sneezeId)
      );

      // Persist in background
      const path = `users/${uid}/sneezes/${sneezeId}`;
      const createPromise = (async () => {
        try {
          await ensureProfileExists(uid);
          await setDoc(doc(db, 'users', uid, 'sneezes', sneezeId), {
            uid,
            dateKey,
            occurredAtIso,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          setSneezes((prev) => prev.filter((s) => s.id !== sneezeId));
          pushToast('Could not save sneeze. Please check connection.', 'error');
          logBackgroundError(err, OperationType.CREATE, path);
        } finally {
          pendingSneezeCreatesRef.current.delete(sneezeId);
        }
      })();
      pendingSneezeCreatesRef.current.set(sneezeId, createPromise);
    },
    [uid, todayKey, ensureProfileExists, pushToast, deleteSneeze, logBackgroundError]
  );

  // Instant optimistic daily tally update (serialized per day to prevent rapid-tap races)
  const setShabbatCount = useCallback(
    (rawCount: number, dateKeyArg?: string) => {
      if (!uid) {
        pushToast('Sign in with Google to save your count.', 'error');
        return;
      }
      const dateKey = dateKeyArg && DATE_KEY_PATTERN.test(dateKeyArg) ? dateKeyArg : todayKey;
      const count = Math.min(500, Math.max(0, Math.round(rawCount)));
      const mode: ShabbatMode = isSaturdayDateKey(dateKey) ? 'saturday' : 'holiday';

      // Instant optimistic state update
      setShabbatDays((prev) => {
        const idx = prev.findIndex((d) => d.dateKey === dateKey);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], count, mode };
          return next;
        }
        return [{ dateKey, uid, count, mode }, ...prev].sort((a, b) =>
          b.dateKey.localeCompare(a.dateKey)
        );
      });

      const path = `users/${uid}/shabbatDays/${dateKey}`;
      enqueueShabbatWrite(dateKey, async () => {
        try {
          await ensureProfileExists(uid);
          const ref = doc(db, 'users', uid, 'shabbatDays', dateKey);
          if (shabbatDocKeysRef.current.has(dateKey)) {
            await updateDoc(ref, {
              count,
              mode,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, {
              uid,
              dateKey,
              count,
              mode,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            shabbatDocKeysRef.current.add(dateKey);
          }
        } catch (err) {
          pushToast('Could not save count. Please check connection.', 'error');
          logBackgroundError(err, OperationType.WRITE, path);
        }
      });
    },
    [uid, todayKey, ensureProfileExists, pushToast, enqueueShabbatWrite, logBackgroundError]
  );

  // Set exact total for ANY day (regular, Shabbat, or Chag) cleanly & instantly
  const setDayTotal = useCallback(
    (dateKeyArg: string, rawTarget: number) => {
      if (!uid) {
        pushToast('Sign in with Google to edit counts.', 'error');
        return;
      }
      const dateKey = DATE_KEY_PATTERN.test(dateKeyArg) ? dateKeyArg : todayKey;
      const target = Math.min(500, Math.max(0, Math.round(rawTarget)));
      const mode: ShabbatMode = isSaturdayDateKey(dateKey) ? 'saturday' : 'holiday';

      const regularForDay = sneezes.filter((s) => s.dateKey === dateKey);
      const currentRegular = regularForDay.length;
      const hasShabbatDocOptimistic = shabbatDocKeysRef.current.has(dateKey);

      // Compute optimal update:
      // - If target >= currentRegular, keep existing individual regular docs and store any remainder in shabbatDays doc.
      // - If target < currentRegular, delete the excess regular docs and zero out shabbatDays doc if it existed.
      const nextShabbatCount = target >= currentRegular ? target - currentRegular : 0;
      const docsToDelete =
        target < currentRegular ? regularForDay.slice(0, currentRegular - target) : [];
      const shouldWriteShabbatOptimistic = hasShabbatDocOptimistic || nextShabbatCount > 0;

      // Optimistic state update
      if (docsToDelete.length > 0) {
        const delIds = new Set(docsToDelete.map((d) => d.id));
        setSneezes((prev) => prev.filter((s) => !delIds.has(s.id)));
      }
      if (shouldWriteShabbatOptimistic) {
        setShabbatDays((prev) => {
          const idx = prev.findIndex((d) => d.dateKey === dateKey);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], count: nextShabbatCount, mode };
            return next;
          }
          return [{ dateKey, uid, count: nextShabbatCount, mode }, ...prev].sort((a, b) =>
            b.dateKey.localeCompare(a.dateKey)
          );
        });
      }

      pushToast(`Updated ${dateKey} to ${target}.`, 'success');

      // Single atomic Firestore batch write serialized per day
      enqueueShabbatWrite(dateKey, async () => {
        try {
          await ensureProfileExists(uid);
          for (const d of docsToDelete) {
            const pendingCreate = pendingSneezeCreatesRef.current.get(d.id);
            if (pendingCreate) {
              await pendingCreate.catch(() => undefined);
            }
          }
          const hasShabbatDoc = shabbatDocKeysRef.current.has(dateKey);
          const shouldWriteShabbat = hasShabbatDoc || nextShabbatCount > 0;
          const batch = writeBatch(db);
          for (const d of docsToDelete) {
            batch.delete(doc(db, 'users', uid, 'sneezes', d.id));
          }
          if (shouldWriteShabbat) {
            const ref = doc(db, 'users', uid, 'shabbatDays', dateKey);
            if (hasShabbatDoc) {
              batch.update(ref, {
                count: nextShabbatCount,
                mode,
                updatedAt: serverTimestamp(),
              });
            } else {
              batch.set(ref, {
                uid,
                dateKey,
                count: nextShabbatCount,
                mode,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
          await batch.commit();
          if (shouldWriteShabbat) {
            shabbatDocKeysRef.current.add(dateKey);
          }
        } catch (err) {
          pushToast('Could not update day total.', 'error');
          logBackgroundError(err, OperationType.WRITE, `users/${uid}/shabbatDays/${dateKey}`);
        }
      });
    },
    [uid, todayKey, sneezes, ensureProfileExists, pushToast, enqueueShabbatWrite, logBackgroundError]
  );

  const persistHolidayDates = useCallback(
    async (nextDates: string[]) => {
      if (!uid) return;
      const sanitized = Array.from(new Set(nextDates.filter((d) => DATE_KEY_PATTERN.test(d))))
        .sort()
        .slice(0, 60);
      setHolidayDates(sanitized);
      const path = `users/${uid}`;
      try {
        await ensureProfileExists(uid);
        await updateDoc(doc(db, 'users', uid), {
          holidayDates: sanitized,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid, ensureProfileExists]
  );

  const toggleHolidayDate = useCallback(
    async (dateKey: string) => {
      if (!uid) {
        pushToast('Sign in with Google to toggle holiday mode.', 'error');
        return;
      }
      const exists = holidayDates.includes(dateKey);
      const next = exists
        ? holidayDates.filter((d) => d !== dateKey)
        : [...holidayDates, dateKey];
      await persistHolidayDates(next);
      pushToast(
        exists ? 'Returned to standard tracking mode.' : 'Holiday Shabbat mode turned on.',
        'neutral'
      );
    },
    [uid, holidayDates, persistHolidayDates, pushToast]
  );

  const addHolidayDate = useCallback(
    async (dateKey: string) => {
      if (!uid || !DATE_KEY_PATTERN.test(dateKey)) return;
      if (holidayDates.includes(dateKey)) return;
      await persistHolidayDates([...holidayDates, dateKey]);
      pushToast(`Holiday mode scheduled for ${dateKey}.`, 'success');
    },
    [uid, holidayDates, persistHolidayDates, pushToast]
  );

  const removeHolidayDate = useCallback(
    async (dateKey: string) => {
      if (!uid) return;
      await persistHolidayDates(holidayDates.filter((d) => d !== dateKey));
      pushToast(`Removed ${dateKey} from holiday dates.`, 'neutral');
    },
    [uid, holidayDates, persistHolidayDates, pushToast]
  );

  const isTodaySaturday = useMemo(() => isSaturdayDateKey(todayKey), [todayKey]);
  const isTodayHolidayOverride = useMemo(
    () => holidayDates.includes(todayKey),
    [holidayDates, todayKey]
  );
  const isTodayShabbatMode = isTodaySaturday || isTodayHolidayOverride;
  const todayShabbatMode: ShabbatMode = isTodaySaturday ? 'saturday' : 'holiday';

  const todayShabbatCount = useMemo(() => {
    const match = shabbatDays.find((d) => d.dateKey === todayKey);
    return match ? match.count : 0;
  }, [shabbatDays, todayKey]);

  const todayRegularCount = useMemo(
    () => sneezes.filter((s) => s.dateKey === todayKey).length,
    [sneezes, todayKey]
  );

  const todayCount = useMemo(
    () => todayRegularCount + todayShabbatCount,
    [todayRegularCount, todayShabbatCount]
  );

  const currentYearPrefix = todayKey.slice(0, 4);
  const yearTotal = useMemo(() => {
    const regular = sneezes.filter((s) => s.dateKey.startsWith(currentYearPrefix)).length;
    const shabbat = shabbatDays
      .filter((d) => d.dateKey.startsWith(currentYearPrefix))
      .reduce((acc, d) => acc + d.count, 0);
    return regular + shabbat;
  }, [sneezes, shabbatDays, currentYearPrefix]);

  const currentDayOfYear = useMemo(() => getDayOfYear(new Date()), [todayKey]);
  const yearDailyAvg = useMemo(
    () => Number((yearTotal / Math.max(1, currentDayOfYear)).toFixed(2)),
    [yearTotal, currentDayOfYear]
  );

  const value = useMemo<SneezeContextValue>(
    () => ({
      user,
      authReady,
      dataLoading,
      signingIn,
      authError,
      sneezes,
      shabbatDays,
      holidayDates,
      todayKey,
      isTodaySaturday,
      isTodayHolidayOverride,
      isTodayShabbatMode,
      todayShabbatMode,
      todayShabbatCount,
      todayCount,
      yearTotal,
      yearDailyAvg,
      currentDayOfYear,
      toasts,
      dismissToast,
      pushToast,
      signInWithGoogle,
      signOutUser,
      logSneeze,
      deleteSneeze,
      setShabbatCount,
      setDayTotal,
      toggleHolidayDate,
      addHolidayDate,
      removeHolidayDate,
    }),
    [
      user,
      authReady,
      dataLoading,
      signingIn,
      authError,
      sneezes,
      shabbatDays,
      holidayDates,
      todayKey,
      isTodaySaturday,
      isTodayHolidayOverride,
      isTodayShabbatMode,
      todayShabbatMode,
      todayShabbatCount,
      todayCount,
      yearTotal,
      yearDailyAvg,
      currentDayOfYear,
      toasts,
      dismissToast,
      pushToast,
      signInWithGoogle,
      signOutUser,
      logSneeze,
      deleteSneeze,
      setShabbatCount,
      setDayTotal,
      toggleHolidayDate,
      addHolidayDate,
      removeHolidayDate,
    ]
  );

  return <SneezeContext.Provider value={value}>{children}</SneezeContext.Provider>;
}

export function useSneeze() {
  const ctx = useContext(SneezeContext);
  if (!ctx) {
    throw new Error('useSneeze must be used inside SneezeProvider');
  }
  return ctx;
}

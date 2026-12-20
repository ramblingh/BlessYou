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
  TriggerType,
} from '../types';

export interface LogSneezeInput {
  intensity: number;
  triggers: TriggerType[];
  otherNote: string;
  peopleShocked: number;
  dateKey?: string;
}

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
  logSneeze: (input: LogSneezeInput) => Promise<void>;
  deleteSneeze: (sneezeId: string) => Promise<void>;
  setShabbatCount: (count: number, dateKey?: string) => Promise<void>;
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
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  // Keep todayKey fresh if app stays open past midnight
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
      setToasts((prev) => [...prev.slice(-2), { id, message, tone, undoAction }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, undoAction ? 5500 : 3200);
    },
    []
  );

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        profileReadyRef.current = null;
        setSneezes([]);
        setShabbatDays([]);
        setHolidayDates([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  // Ensure user profile doc exists & subscribe to user data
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
              ? data.holidayDates.filter((d): d is string => typeof d === 'string' && DATE_KEY_PATTERN.test(d))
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

      let sneezesLoaded = false;
      let shabbatLoaded = false;

      const finishLoadingCheck = () => {
        if (sneezesLoaded && shabbatLoaded) {
          setDataLoading(false);
        }
      };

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
              intensity: Number(d.intensity) || 1,
              triggers: Array.isArray(d.triggers) ? d.triggers : ['unknown'],
              otherNote: typeof d.otherNote === 'string' ? d.otherNote : '',
              peopleShocked: Number(d.peopleShocked) || 0,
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
          snapshot.forEach((docSnap) => {
            const d = docSnap.data();
            items.push({
              dateKey: docSnap.id,
              uid: d.uid,
              count: Number(d.count) || 0,
              mode: d.mode === 'holiday' ? 'holiday' : 'saturday',
              createdAt: d.createdAt,
              updatedAt: d.updatedAt,
            });
          });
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
        displayName: (auth.currentUser?.displayName || auth.currentUser?.email?.split('@')[0] || 'Sneezer').slice(0, 120),
        holidayDates: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    profileReadyRef.current = currentUid;
  }, []);

  const deleteSneeze = useCallback(
    async (sneezeId: string) => {
      if (!uid) return;
      const path = `users/${uid}/sneezes/${sneezeId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'sneezes', sneezeId));
        pushToast('Sneeze entry removed.', 'neutral');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [uid, pushToast]
  );

  const logSneeze = useCallback(
    async (input: LogSneezeInput) => {
      if (!uid) {
        pushToast('Sign in with Google to save sneezes.', 'error');
        return;
      }
      const sneezeId = makeSneezeId();
      const dateKey = input.dateKey && DATE_KEY_PATTERN.test(input.dateKey) ? input.dateKey : todayKey;
      const clampedIntensity = Math.min(5, Math.max(1, Math.round(input.intensity)));
      const clampedShocked = Math.min(500, Math.max(0, Math.round(input.peopleShocked)));
      const validTriggers: TriggerType[] = Array.from(
        new Set(
          input.triggers.filter((t): t is TriggerType =>
            t === 'light' || t === 'food' || t === 'other' || t === 'unknown'
          )
        )
      ).slice(0, 4);
      const triggers: TriggerType[] = validTriggers.length > 0 ? validTriggers : ['unknown'];
      const otherNote = triggers.includes('other') ? input.otherNote.trim().slice(0, 120) : '';

      const occurredAtIso =
        dateKey === todayKey
          ? new Date().toISOString()
          : `${dateKey}T12:00:00.000Z`;

      const path = `users/${uid}/sneezes/${sneezeId}`;
      try {
        await ensureProfileExists(uid);
        await setDoc(doc(db, 'users', uid, 'sneezes', sneezeId), {
          uid,
          dateKey,
          occurredAtIso,
          intensity: clampedIntensity,
          triggers,
          otherNote,
          peopleShocked: clampedShocked,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast(
          dateKey === todayKey
            ? 'Bless you! Sneeze logged.'
            : `Sneeze logged for ${dateKey}.`,
          'success',
          () => {
            void deleteSneeze(sneezeId);
          }
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [uid, todayKey, ensureProfileExists, pushToast, deleteSneeze]
  );

  const setShabbatCount = useCallback(
    async (rawCount: number, dateKeyArg?: string) => {
      if (!uid) {
        pushToast('Sign in with Google to save your count.', 'error');
        return;
      }
      const dateKey = dateKeyArg && DATE_KEY_PATTERN.test(dateKeyArg) ? dateKeyArg : todayKey;
      const count = Math.min(500, Math.max(0, Math.round(rawCount)));
      const mode: ShabbatMode = isSaturdayDateKey(dateKey) ? 'saturday' : 'holiday';
      const path = `users/${uid}/shabbatDays/${dateKey}`;

      try {
        await ensureProfileExists(uid);
        const ref = doc(db, 'users', uid, 'shabbatDays', dateKey);
        const existingSnap = await getDoc(ref);
        if (!existingSnap.exists()) {
          await setDoc(ref, {
            uid,
            dateKey,
            count,
            mode,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(ref, {
            count,
            mode,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [uid, todayKey, ensureProfileExists, pushToast]
  );

  const persistHolidayDates = useCallback(
    async (nextDates: string[]) => {
      if (!uid) return;
      const sanitized = Array.from(
        new Set(nextDates.filter((d) => DATE_KEY_PATTERN.test(d)))
      )
        .sort()
        .slice(0, 60);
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

  const todayDetailedCount = useMemo(
    () => sneezes.filter((s) => s.dateKey === todayKey).length,
    [sneezes, todayKey]
  );

  const todayCount = useMemo(
    () => todayDetailedCount + todayShabbatCount,
    [todayDetailedCount, todayShabbatCount]
  );

  const currentYearPrefix = todayKey.slice(0, 4);
  const yearTotal = useMemo(() => {
    const detailed = sneezes.filter((s) => s.dateKey.startsWith(currentYearPrefix)).length;
    const shabbat = shabbatDays
      .filter((d) => d.dateKey.startsWith(currentYearPrefix))
      .reduce((acc, d) => acc + d.count, 0);
    return detailed + shabbat;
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

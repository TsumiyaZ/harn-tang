"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { SettlementSlip } from "@/lib/app-data";
import { getRealtimeClient } from "@/lib/supabase-browser";
import type {
  AppNotification,
  AppSnapshot,
  Bill,
  Group,
  LedgerEntry,
  Member,
  NewBillInput,
  PaymentProfile,
  Profile,
  RealtimeConfig,
} from "@/lib/types";

interface AppState {
  currentUserId: string;
  members: Member[];
  groups: Group[];
  bills: Bill[];
  ledger: LedgerEntry[];
  notifications: AppNotification[];
  profile: Profile;
  paymentProfile: PaymentProfile;
}

interface CreateGroupInput {
  name: string;
  emoji: string;
  location?: string;
  imageUrl?: string;
}

interface UpdateGroupInput {
  name: string;
  emoji: string;
  imageUrl?: string | null;
}

interface AppContextValue extends AppState {
  loading: boolean;
  error: string | null;
  currentUser: Member;
  activeGroupId: string;
  debtFilter: string;
  unreadCount: number;
  memberById: (id: string) => Member | undefined;
  groupById: (id: string) => Group | undefined;
  billById: (id: string) => Bill | undefined;
  billsForGroup: (groupId: string) => Bill[];
  setActiveGroupId: (groupId: string) => void;
  setDebtFilter: (groupId: string) => void;
  createGroup: (input: CreateGroupInput) => Promise<string>;
  updateGroup: (groupId: string, input: UpdateGroupInput) => Promise<void>;
  leaveGroup: (groupId: string) => Promise<{ left: boolean; groupDeleted: boolean }>;
  joinGroup: (codeOrLink: string) => Promise<string | null>;
  addBill: (input: NewBillInput) => Promise<string>;
  updateBill: (billId: string, input: NewBillInput) => Promise<void>;
  settleUp: (
    otherId: string,
    amount: number,
    slip?: SettlementSlip | null,
    billId?: string,
  ) => Promise<number>;
  updatePaymentProfile: (patch: Partial<PaymentProfile>) => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  reload: () => Promise<void>;
  refresh: () => Promise<boolean>;
}

const EMPTY_PAYMENT_PROFILE: PaymentProfile = {
  method: "bank",
  promptPay: "",
  bank: "ธนาคารกสิกรไทย (KBank)",
  bankId: "kbank",
  accountNumber: "",
  accountName: "",
  qrImage: "",
};

const EMPTY_STATE: AppState = {
  currentUserId: "",
  members: [],
  groups: [],
  bills: [],
  ledger: [],
  notifications: [],
  profile: { name: "", email: "", tone: "blue" },
  paymentProfile: EMPTY_PAYMENT_PROFILE,
};

const AppContext = createContext<AppContextValue | null>(null);

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const STATE_TIMEOUT_MS = 15_000;
const REALTIME_SYNC_DEBOUNCE_MS = 250;

interface RealtimeNotificationPayload {
  id?: string;
  user_id?: string;
  actor_id?: string;
  group_id?: string;
  expense_id?: string | null;
  type?: string;
  title?: string;
  message?: string;
  amount?: number | string | null;
  is_read?: boolean;
  created_at?: string;
}

function mapRealtimeNotification(
  raw: RealtimeNotificationPayload,
): AppNotification | null {
  if (!raw.id || !raw.user_id || !raw.actor_id || !raw.group_id) return null;
  const parsedAmount =
    raw.amount === null || raw.amount === undefined ? undefined : Number(raw.amount);
  const amount =
    parsedAmount !== undefined && Number.isFinite(parsedAmount) && parsedAmount > 0.004
      ? parsedAmount
      : undefined;

  return {
    id: raw.id,
    userId: raw.user_id,
    actorId: raw.actor_id,
    groupId: raw.group_id,
    expenseId: raw.expense_id ?? undefined,
    type: raw.type === "settle_up" ? "settle_up" : "new_bill",
    title: raw.title ?? "",
    message: raw.message ?? "",
    amount,
    isRead: Boolean(raw.is_read),
    createdAt: raw.created_at ?? new Date().toISOString(),
  };
}

async function requestJson<T>(
  url: string,
  body?: unknown,
  method: "POST" | "PATCH" | "DELETE" = "POST",
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      (data as { error?: string } | null)?.error ??
        `request_failed_${response.status}`,
      response.status,
    );
  }
  return data as T;
}

function normalizeInviteCode(value: string) {
  const trimmed = value.trim();
  const fromLink = trimmed.match(/\/join\/([^/?#]+)/i);
  const raw = fromLink ? fromLink[1] : trimmed;
  return raw.trim().toUpperCase();
}

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<AppState>(EMPTY_STATE);
  const [realtimeConfig, setRealtimeConfig] = useState<RealtimeConfig | null>(null);
  const [activeGroupId, setActiveGroupIdState] = useState("");
  const [debtFilter, setDebtFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const pendingReadIdsRef = useRef<Set<string>>(new Set());
  const notificationsRef = useRef<AppNotification[]>(EMPTY_STATE.notifications);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncInFlightRef = useRef(false);
  const syncQueuedRef = useRef(false);
  const hasConnectedRealtimeRef = useRef(false);

  useEffect(() => {
    notificationsRef.current = state.notifications;
  }, [state.notifications]);

  const applySnapshot = useCallback((snapshot: AppSnapshot) => {
    const pendingRead = pendingReadIdsRef.current;
    const notifications = (snapshot.notifications ?? []).map((item) =>
      pendingRead.has(item.id) ? { ...item, isRead: true } : item,
    );

    setState({
      currentUserId: snapshot.currentUserId,
      members: snapshot.members,
      groups: snapshot.groups,
      bills: snapshot.bills,
      ledger: snapshot.ledger,
      notifications,
      profile: snapshot.profile,
      paymentProfile: snapshot.paymentProfile,
    });
    setRealtimeConfig((current) => {
      const next = snapshot.realtime ?? null;
      if (
        current?.url === next?.url &&
        current?.key === next?.key &&
        current?.topic === next?.topic
      ) {
        return current;
      }
      return next;
    });
    setActiveGroupIdState((current) => {
      if (current && snapshot.groups.some((group) => group.id === current)) {
        return current;
      }
      return snapshot.groups[0]?.id ?? "";
    });
    setError(null);
  }, []);

  const fetchState = useCallback(
    async (options?: { silent?: boolean }): Promise<boolean> => {
      const silent = options?.silent ?? false;
      try {
        const response = await fetch("/api/state", {
          cache: "no-store",
          signal: AbortSignal.timeout(STATE_TIMEOUT_MS),
        });

        if (response.status === 401) {
          if (window.location.pathname !== "/") router.replace("/");
          return false;
        }

        if (!response.ok) throw new Error("state_unavailable");

        const snapshot = (await response.json()) as AppSnapshot;
        applySnapshot(snapshot);
        return true;
      } catch {
        if (!silent) {
          setError("state_unavailable");
        }
        return false;
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [applySnapshot, router],
  );

  const reload = useCallback(async () => {
    await fetchState({ silent: false });
  }, [fetchState]);

  const refresh = useCallback(async () => {
    return fetchState({ silent: true });
  }, [fetchState]);

  const scheduleSync = useCallback(
    (delayMs = REALTIME_SYNC_DEBOUNCE_MS) => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = setTimeout(async () => {
        syncTimerRef.current = null;
        if (syncInFlightRef.current) {
          syncQueuedRef.current = true;
          return;
        }
        syncInFlightRef.current = true;
        try {
          await fetchState({ silent: true });
        } finally {
          syncInFlightRef.current = false;
          if (syncQueuedRef.current) {
            syncQueuedRef.current = false;
            scheduleSync(120);
          }
        }
      }, delayMs);
    },
    [fetchState],
  );

  useEffect(() => {
    let active = true;
    fetch("/api/state", {
      cache: "no-store",
      signal: AbortSignal.timeout(STATE_TIMEOUT_MS),
    })
      .then(async (response) => {
        if (response.status === 401) {
          if (window.location.pathname !== "/") router.replace("/");
          return null;
        }
        if (!response.ok) throw new Error("state_unavailable");
        return (await response.json()) as AppSnapshot;
      })
      .then((snapshot) => {
        if (!active || !snapshot) return;
        applySnapshot(snapshot);
      })
      .catch(() => {
        if (active) setError("state_unavailable");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [applySnapshot, router]);

  // Subscribe to per-user Supabase Realtime broadcast channel for instant
  // notification inserts/updates and app-wide live data sync.
  useEffect(() => {
    if (!realtimeConfig?.url || !realtimeConfig?.key || !realtimeConfig?.topic) {
      return;
    }

    const supabase = getRealtimeClient(realtimeConfig.url, realtimeConfig.key);
    hasConnectedRealtimeRef.current = false;

    const channel = supabase
      .channel(realtimeConfig.topic, {
        config: {
          broadcast: { self: false },
          private: false,
        },
      })
      .on("broadcast", { event: "notification_insert" }, (msg) => {
        const raw = (
          msg.payload as { notification?: RealtimeNotificationPayload } | null
        )?.notification;
        if (raw) {
          const mapped = mapRealtimeNotification(raw);
          if (mapped) {
            setState((prev) => {
              if (prev.notifications.some((n) => n.id === mapped.id)) {
                return prev;
              }
              return {
                ...prev,
                notifications: [mapped, ...prev.notifications].slice(0, 50),
              };
            });
          }
        }
        scheduleSync();
      })
      .on("broadcast", { event: "notification_update" }, (msg) => {
        const payload = msg.payload as {
          notification_id?: string;
          is_read?: boolean;
        } | null;
        const notifId = payload?.notification_id;
        if (notifId && typeof payload?.is_read === "boolean") {
          const nextRead = payload.is_read;
          setState((prev) => ({
            ...prev,
            notifications: prev.notifications.map((n) =>
              n.id === notifId ? { ...n, isRead: nextRead } : n,
            ),
          }));
        }
      })
      .on("broadcast", { event: "state_sync" }, () => {
        scheduleSync();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (hasConnectedRealtimeRef.current) {
            scheduleSync(100);
          }
          hasConnectedRealtimeRef.current = true;
        }
      });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        scheduleSync(120);
      }
    };
    const handleOnline = () => {
      scheduleSync(120);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("online", handleOnline);

    return () => {
      if (syncTimerRef.current) {
        clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      void supabase.removeChannel(channel);
    };
  }, [realtimeConfig?.url, realtimeConfig?.key, realtimeConfig?.topic, scheduleSync]);

  const currentUser = useMemo<Member>(() => {
    const found = state.members.find(
      (member) => member.id === state.currentUserId,
    );
    if (found) return found;

    const name = state.profile.name || "คุณ";
    return {
      id: state.currentUserId || "me",
      name,
      initial: Array.from(name)[0]?.toUpperCase() ?? "?",
      tone: state.profile.tone,
      email: state.profile.email,
      picture: state.profile.avatarUrl,
      payment: state.paymentProfile,
    };
  }, [state]);

  const unreadCount = useMemo(
    () => state.notifications.reduce((count, n) => count + (n.isRead ? 0 : 1), 0),
    [state.notifications],
  );

  const memberById = useCallback(
    (id: string) => state.members.find((member) => member.id === id),
    [state.members],
  );

  const groupById = useCallback(
    (id: string) => state.groups.find((group) => group.id === id),
    [state.groups],
  );

  const billById = useCallback(
    (id: string) => state.bills.find((bill) => bill.id === id),
    [state.bills],
  );

  const billsForGroup = useCallback(
    (groupId: string) =>
      state.bills
        .filter((bill) => bill.groupId === groupId)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
    [state.bills],
  );

  const setActiveGroupId = useCallback((groupId: string) => {
    setActiveGroupIdState(groupId);
  }, []);

  const createGroup = useCallback(
    async (input: CreateGroupInput) => {
      const data = await requestJson<{ group: Group }>("/api/groups", {
        name: input.name,
        emoji: input.emoji,
        location: input.location,
        imageUrl: input.imageUrl,
      });
      await reload();
      setActiveGroupIdState(data.group.id);
      return data.group.id;
    },
    [reload],
  );

  const updateGroup = useCallback(
    async (groupId: string, input: UpdateGroupInput) => {
      await requestJson(`/api/groups/${groupId}`, input, "PATCH");
      await reload();
    },
    [reload],
  );

  const leaveGroup = useCallback(
    async (groupId: string) => {
      const data = await requestJson<{ left: boolean; groupDeleted: boolean }>(
        `/api/groups/${groupId}`,
        undefined,
        "DELETE",
      );
      await reload();
      return data;
    },
    [reload],
  );

  const joinGroup = useCallback(
    async (codeOrLink: string) => {
      const code = normalizeInviteCode(codeOrLink);
      if (!code) return null;

      try {
        const data = await requestJson<{ group: Group }>("/api/groups/join", {
          code,
        });
        await reload();
        setActiveGroupIdState(data.group.id);
        return data.group.id;
      } catch (joinError) {
        if (joinError instanceof ApiError && joinError.status === 404) {
          return null;
        }
        throw joinError;
      }
    },
    [reload],
  );

  const addBill = useCallback(
    async (input: NewBillInput) => {
      const data = await requestJson<{ billId: string }>("/api/bills", input);
      await reload();
      setActiveGroupIdState(input.groupId);
      return data.billId;
    },
    [reload],
  );

  const updateBill = useCallback(
    async (billId: string, input: NewBillInput) => {
      await requestJson(`/api/bills/${billId}`, input, "PATCH");
      await reload();
    },
    [reload],
  );

  const settleUp = useCallback(
    async (
      otherId: string,
      amount: number,
      slip?: SettlementSlip | null,
      billId?: string,
    ) => {
      const data = await requestJson<{ settled: number }>("/api/settlements", {
        otherId,
        amount,
        slip,
        billId,
      });
      await reload();
      return data.settled;
    },
    [reload],
  );

  const updatePaymentProfile = useCallback(
    async (patch: Partial<PaymentProfile>) => {
      await requestJson("/api/profile", patch, "PATCH");
      await reload();
    },
    [reload],
  );

  const updateProfile = useCallback(
    async (patch: Partial<Profile>) => {
      await requestJson(
        "/api/profile",
        { name: patch.name },
        "PATCH",
      );
      await reload();
    },
    [reload],
  );

  const markAsRead = useCallback(
    async (notificationId: string) => {
      const target = notificationsRef.current.find((n) => n.id === notificationId);
      if (!target || target.isRead) return;

      pendingReadIdsRef.current.add(notificationId);
      setState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === notificationId ? { ...n, isRead: true } : n,
        ),
      }));

      try {
        await requestJson("/api/notifications", { id: notificationId }, "PATCH");
      } catch {
        scheduleSync(150);
      } finally {
        pendingReadIdsRef.current.delete(notificationId);
      }
    },
    [scheduleSync],
  );

  const markAllAsRead = useCallback(async () => {
    const unreadIds = notificationsRef.current
      .filter((n) => !n.isRead)
      .map((n) => n.id);
    if (unreadIds.length === 0) return;

    unreadIds.forEach((id) => pendingReadIdsRef.current.add(id));
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.isRead ? n : { ...n, isRead: true },
      ),
    }));

    try {
      await requestJson("/api/notifications", { all: true }, "PATCH");
    } catch {
      scheduleSync(150);
    } finally {
      unreadIds.forEach((id) => pendingReadIdsRef.current.delete(id));
    }
  }, [scheduleSync]);

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      loading,
      error,
      currentUser,
      activeGroupId,
      debtFilter,
      unreadCount,
      memberById,
      groupById,
      billById,
      billsForGroup,
      setActiveGroupId,
      setDebtFilter,
      createGroup,
      updateGroup,
      leaveGroup,
      joinGroup,
      addBill,
      updateBill,
      settleUp,
      updatePaymentProfile,
      updateProfile,
      markAsRead,
      markAllAsRead,
      reload,
      refresh,
    }),
    [
      state,
      loading,
      error,
      currentUser,
      activeGroupId,
      debtFilter,
      unreadCount,
      memberById,
      groupById,
      billById,
      billsForGroup,
      setActiveGroupId,
      createGroup,
      updateGroup,
      leaveGroup,
      joinGroup,
      addBill,
      updateBill,
      settleUp,
      updatePaymentProfile,
      updateProfile,
      markAsRead,
      markAllAsRead,
      reload,
      refresh,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used inside <AppProvider>");
  }
  return context;
}

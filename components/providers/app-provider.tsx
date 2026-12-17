"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { SettlementSlip } from "@/lib/app-data";
import type {
  AppSnapshot,
  Bill,
  Group,
  LedgerEntry,
  Member,
  NewBillInput,
  PaymentProfile,
  Profile,
} from "@/lib/types";

interface AppState {
  currentUserId: string;
  members: Member[];
  groups: Group[];
  bills: Bill[];
  ledger: LedgerEntry[];
  profile: Profile;
  paymentProfile: PaymentProfile;
}

interface CreateGroupInput {
  name: string;
  emoji: string;
  location?: string;
  imageUrl?: string;
}

interface AppContextValue extends AppState {
  loading: boolean;
  error: string | null;
  currentUser: Member;
  activeGroupId: string;
  debtFilter: string;
  memberById: (id: string) => Member | undefined;
  groupById: (id: string) => Group | undefined;
  billById: (id: string) => Bill | undefined;
  billsForGroup: (groupId: string) => Bill[];
  setActiveGroupId: (groupId: string) => void;
  setDebtFilter: (groupId: string) => void;
  createGroup: (input: CreateGroupInput) => Promise<string>;
  joinGroup: (codeOrLink: string) => Promise<string | null>;
  addBill: (input: NewBillInput) => Promise<string>;
  settleUp: (
    otherId: string,
    amount: number,
    slip?: SettlementSlip | null,
  ) => Promise<number>;
  updatePaymentProfile: (patch: Partial<PaymentProfile>) => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  reload: () => Promise<void>;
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

async function requestJson<T>(
  url: string,
  body: unknown,
  method: "POST" | "PATCH" = "POST",
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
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
  const [activeGroupId, setActiveGroupIdState] = useState("");
  const [debtFilter, setDebtFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applySnapshot = useCallback((snapshot: AppSnapshot) => {
    setState({
      currentUserId: snapshot.currentUserId,
      members: snapshot.members,
      groups: snapshot.groups,
      bills: snapshot.bills,
      ledger: snapshot.ledger,
      profile: snapshot.profile,
      paymentProfile: snapshot.paymentProfile,
    });
    setActiveGroupIdState((current) => {
      if (current && snapshot.groups.some((group) => group.id === current)) {
        return current;
      }
      return snapshot.groups[0]?.id ?? "";
    });
    setError(null);
  }, []);

  const reload = useCallback(async () => {
    try {
      const response = await fetch("/api/state", {
        cache: "no-store",
        signal: AbortSignal.timeout(STATE_TIMEOUT_MS),
      });

      if (response.status === 401) {
        if (window.location.pathname !== "/") router.replace("/");
        return;
      }

      if (!response.ok) throw new Error("state_unavailable");

      const snapshot = (await response.json()) as AppSnapshot;
      applySnapshot(snapshot);
    } catch {
      setError("state_unavailable");
    } finally {
      setLoading(false);
    }
  }, [applySnapshot, router]);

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

  const settleUp = useCallback(
    async (otherId: string, amount: number, slip?: SettlementSlip | null) => {
      const data = await requestJson<{ settled: number }>("/api/settlements", {
        otherId,
        amount,
        slip,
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

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      loading,
      error,
      currentUser,
      activeGroupId,
      debtFilter,
      memberById,
      groupById,
      billById,
      billsForGroup,
      setActiveGroupId,
      setDebtFilter,
      createGroup,
      joinGroup,
      addBill,
      settleUp,
      updatePaymentProfile,
      updateProfile,
      reload,
    }),
    [
      state,
      loading,
      error,
      currentUser,
      activeGroupId,
      debtFilter,
      memberById,
      groupById,
      billById,
      billsForGroup,
      setActiveGroupId,
      createGroup,
      joinGroup,
      addBill,
      settleUp,
      updatePaymentProfile,
      updateProfile,
      reload,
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

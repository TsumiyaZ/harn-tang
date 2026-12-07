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
import {
  buildSettlementEntries,
  calculateBill,
} from "@/lib/finance";
import {
  bills as seedBills,
  CURRENT_USER_ID,
  groups as seedGroups,
  ledger as seedLedger,
  members as seedMembers,
  paymentProfile as seedPaymentProfile,
  profile as seedProfile,
} from "@/lib/mock-data";
import type {
  Bill,
  Group,
  LedgerEntry,
  Member,
  NewBillInput,
  PaymentProfile,
  Profile,
} from "@/lib/types";
import { round2 } from "@/lib/utils";

interface AppState {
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
  memberIds?: string[];
}

interface AppContextValue extends AppState {
  currentUserId: string;
  currentUser: Member;
  activeGroupId: string;
  debtFilter: string;
  memberById: (id: string) => Member | undefined;
  groupById: (id: string) => Group | undefined;
  billById: (id: string) => Bill | undefined;
  billsForGroup: (groupId: string) => Bill[];
  setActiveGroupId: (groupId: string) => void;
  setDebtFilter: (groupId: string) => void;
  createGroup: (input: CreateGroupInput) => string;
  joinGroup: (codeOrLink: string) => string | null;
  addBill: (input: NewBillInput) => string;
  settleUp: (otherId: string, amount: number) => number;
  updatePaymentProfile: (patch: Partial<PaymentProfile>) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  resetDemo: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function initialState(): AppState {
  return {
    members: seedMembers.map((member) => ({ ...member })),
    groups: seedGroups.map((group) => ({
      ...group,
      memberIds: [...group.memberIds],
    })),
    bills: seedBills.map((bill) => ({
      ...bill,
      items: bill.items.map((item) => ({
        ...item,
        participantIds: [...item.participantIds],
      })),
      participantIds: [...bill.participantIds],
      shares: { ...bill.shares },
      exactShares: bill.exactShares ? { ...bill.exactShares } : undefined,
    })),
    ledger: seedLedger.map((entry) => ({ ...entry })),
    profile: { ...seedProfile },
    paymentProfile: { ...seedPaymentProfile },
  };
}

let idCounter = 0;
function makeId(prefix: string) {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function makeInviteCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let index = 0; index < 6; index += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function normalizeInviteCode(value: string) {
  const trimmed = value.trim();
  const fromLink = trimmed.match(/\/join\/([^/?#]+)/i);
  const raw = fromLink ? fromLink[1] : trimmed;
  return raw.trim().toUpperCase();
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const [activeGroupId, setActiveGroupIdState] = useState("g2");
  const [debtFilter, setDebtFilter] = useState("all");

  const currentUser =
    state.members.find((member) => member.id === CURRENT_USER_ID) ??
    state.members[0];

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
    (input: CreateGroupInput) => {
      const id = makeId("g");
      const memberIds = Array.from(
        new Set([CURRENT_USER_ID, ...(input.memberIds ?? [])]),
      );
      const group: Group = {
        id,
        name: input.name.trim() || "กลุ่มใหม่",
        emoji: input.emoji,
        inviteCode: makeInviteCode(),
        memberIds,
        createdAt: new Date().toISOString(),
      };
      setState((previous) => ({
        ...previous,
        groups: [group, ...previous.groups],
      }));
      setActiveGroupIdState(id);
      return id;
    },
    [],
  );

  const joinGroup = useCallback(
    (codeOrLink: string) => {
      const code = normalizeInviteCode(codeOrLink);
      if (!code) return null;
      const target = state.groups.find(
        (group) => group.inviteCode.toUpperCase() === code,
      );
      if (!target) return null;

      setState((previous) => ({
        ...previous,
        groups: previous.groups.map((group) =>
          group.id === target.id &&
          !group.memberIds.includes(CURRENT_USER_ID)
            ? {
                ...group,
                memberIds: [...group.memberIds, CURRENT_USER_ID],
              }
            : group,
        ),
      }));
      setActiveGroupIdState(target.id);
      return target.id;
    },
    [state.groups],
  );

  const addBill = useCallback((input: NewBillInput) => {
    const calculated = calculateBill(input);
    const id = makeId("b");
    const createdAt = new Date().toISOString();

    const bill: Bill = {
      id,
      groupId: input.groupId,
      title: input.title.trim() || "ค่าใช้จ่ายใหม่",
      icon: input.icon,
      paidById: input.paidById,
      createdAt,
      items: input.items.map((item) => ({
        ...item,
        participantIds: [...item.participantIds],
      })),
      splitMode: input.splitMode,
      participantIds: [...input.participantIds],
      exactShares: input.exactShares ? { ...input.exactShares } : undefined,
      vatPercent: input.vatPercent,
      servicePercent: input.servicePercent,
      subtotal: calculated.subtotal,
      vatAmount: calculated.vatAmount,
      serviceAmount: calculated.serviceAmount,
      total: calculated.total,
      shares: calculated.shares,
      source: input.source,
      note: input.note,
    };

    const entries: LedgerEntry[] = Object.entries(calculated.shares)
      .filter(
        ([memberId, amount]) =>
          memberId !== input.paidById && amount > 0.004,
      )
      .map(([memberId, amount], index) => ({
        id: makeId(`l${index}`),
        groupId: input.groupId,
        fromId: memberId,
        toId: input.paidById,
        amount: round2(amount),
        kind: "bill",
        billId: id,
        createdAt,
      }));

    setState((previous) => ({
      ...previous,
      bills: [bill, ...previous.bills],
      ledger: [...previous.ledger, ...entries],
    }));
    setActiveGroupIdState(input.groupId);
    return id;
  }, []);

  const settleUp = useCallback(
    (otherId: string, amount: number) => {
      const result = buildSettlementEntries({
        ledger: state.ledger,
        meId: CURRENT_USER_ID,
        otherId,
        amount,
        groupIds: state.groups
          .filter(
            (group) =>
              group.memberIds.includes(CURRENT_USER_ID) &&
              group.memberIds.includes(otherId),
          )
          .map((group) => group.id),
        createdAt: new Date().toISOString(),
        makeId: () => makeId("s"),
      });

      if (result.entries.length > 0) {
        setState((previous) => ({
          ...previous,
          ledger: [...previous.ledger, ...result.entries],
        }));
      }
      return result.settled;
    },
    [state.groups, state.ledger],
  );

  const updatePaymentProfile = useCallback((patch: Partial<PaymentProfile>) => {
    setState((previous) => ({
      ...previous,
      paymentProfile: { ...previous.paymentProfile, ...patch },
    }));
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setState((previous) => ({
      ...previous,
      profile: { ...previous.profile, ...patch },
    }));
  }, []);

  useEffect(() => {
    let active = true;

    fetch("/api/auth/me", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then(
        (
          data: {
            user?: { name?: string; email?: string; picture?: string | null };
          } | null,
        ) => {
          if (!active || !data?.user) return;
          setState((previous) => {
            const name = data.user?.name?.trim() || previous.profile.name;
            const email = data.user?.email?.trim() || previous.profile.email;
            const picture = data.user?.picture ?? undefined;
            return {
              ...previous,
              profile: { ...previous.profile, name, email, avatarUrl: picture },
              members: previous.members.map((member) =>
                member.id === CURRENT_USER_ID
                  ? {
                      ...member,
                      name,
                      email,
                      picture,
                      initial:
                        Array.from(name)[0]?.toUpperCase() ?? member.initial,
                    }
                  : member,
              ),
            };
          });
        },
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const resetDemo = useCallback(() => {
    setState(initialState());
    setActiveGroupIdState("g2");
    setDebtFilter("all");
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      currentUserId: CURRENT_USER_ID,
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
      resetDemo,
    }),
    [
      state,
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
      resetDemo,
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

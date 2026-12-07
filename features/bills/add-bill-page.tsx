"use client";

import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, MoneyInput, TextInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { MemberChip } from "@/components/ui/member-chip";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { ItemEditor } from "./item-editor";
import { buildMockReceiptItems } from "@/lib/mock-data";
import { calculateBill } from "@/lib/finance";
import type { BillItem, Group, SplitMode } from "@/lib/types";
import { cn, round2, thb } from "@/lib/utils";

const billIcons = [
  "receipt_long",
  "restaurant",
  "local_bar",
  "hotel",
  "directions_car",
  "home",
  "shopping_bag",
  "local_gas_station",
];

const scanSteps = [
  "กำลังอ่านตัวเลขบนใบเสร็จ",
  "กำลังแยกรายการอาหารและเครื่องดื่ม",
  "กำลังจับคู่รายการกับสมาชิกในกลุ่ม",
];

export function AddBillPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = use(params);
  const { groupById } = useApp();
  const group = groupById(groupId);

  if (!group) {
    return <MissingGroup />;
  }

  return <AddBillForm group={group} />;
}

function MissingGroup() {
  const router = useRouter();
  return (
    <div className="grid min-h-dvh place-items-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-3xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary-fixed text-primary">
          <Icon name="group_off" size={28} />
        </span>
        <h1 className="mt-3 text-headline-sm text-text-primary">ไม่พบกลุ่มนี้</h1>
        <p className="mt-1 text-body-md text-on-surface-variant">
          ลองกลับไปเลือกกลุ่มใหม่อีกครั้ง
        </p>
        <Button className="mt-4" onClick={() => router.push("/groups")}>
          กลับไปหน้ากลุ่ม
        </Button>
      </div>
    </div>
  );
}

function AddBillForm({ group }: { group: Group }) {
  const router = useRouter();
  const toast = useToast();
  const { members, currentUserId, addBill, setActiveGroupId } = useApp();

  const groupMembers = useMemo(
    () => members.filter((member) => group.memberIds.includes(member.id)),
    [members, group.memberIds],
  );

  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState("receipt_long");
  const [paidById, setPaidById] = useState(currentUserId);
  const [splitMode, setSplitMode] = useState<SplitMode>("equal");
  const [participants, setParticipants] = useState<string[]>(group.memberIds);
  const [items, setItems] = useState<BillItem[]>([]);
  const [amount, setAmount] = useState("");
  const [exactValues, setExactValues] = useState<Record<string, string>>({});
  const [taxEnabled, setTaxEnabled] = useState(false);
  const [vatPercent, setVatPercent] = useState("7");
  const [servicePercent, setServicePercent] = useState("0");
  const [note, setNote] = useState("");
  const [source, setSource] = useState<"ai" | "manual">("manual");
  const [scanning, setScanning] = useState(false);
  const [scanStep, setScanStep] = useState(0);
  const [scanDone, setScanDone] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BillItem | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const itemizedParticipantIds = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) =>
      item.participantIds.forEach((id) => set.add(id)),
    );
    return Array.from(set);
  }, [items]);

  const exactShares = useMemo(() => {
    const shares: Record<string, number> = {};
    groupMembers.forEach((member) => {
      const value = Number(exactValues[member.id] ?? 0);
      if (value > 0) shares[member.id] = round2(value);
    });
    return shares;
  }, [exactValues, groupMembers]);

  const mathParticipants =
    splitMode === "itemized"
      ? itemizedParticipantIds
      : splitMode === "exact"
        ? Object.keys(exactShares)
        : participants;

  const calculated = useMemo(
    () =>
      calculateBill({
        groupId: group.id,
        title,
        icon,
        paidById,
        source,
        splitMode,
        participantIds: mathParticipants,
        items,
        exactShares,
        amount: splitMode === "equal" ? Number(amount) || 0 : undefined,
        vatPercent: taxEnabled ? Number(vatPercent) || 0 : 0,
        servicePercent: taxEnabled ? Number(servicePercent) || 0 : 0,
        note,
      }),
    [
      group.id,
      title,
      icon,
      paidById,
      source,
      splitMode,
      mathParticipants,
      items,
      exactShares,
      amount,
      taxEnabled,
      vatPercent,
      servicePercent,
      note,
    ],
  );

  const perPerson =
    splitMode === "equal" && mathParticipants.length > 0
      ? calculated.total / mathParticipants.length
      : 0;

  function toggleParticipant(id: string) {
    setParticipants((previous) =>
      previous.includes(id)
        ? previous.filter((value) => value !== id)
        : [...previous, id],
    );
  }

  function toggleItemMember(itemId: string, memberId: string) {
    setItems((previous) =>
      previous.map((item) => {
        if (item.id !== itemId) return item;
        const selected = item.participantIds.includes(memberId);
        return {
          ...item,
          participantIds: selected
            ? item.participantIds.filter((value) => value !== memberId)
            : [...item.participantIds, memberId],
        };
      }),
    );
  }

  function selectAllItems(itemId: string) {
    setItems((previous) =>
      previous.map((item) =>
        item.id === itemId
          ? { ...item, participantIds: [...group.memberIds] }
          : item,
      ),
    );
  }

  function resetManual() {
    setTitle("");
    setIcon("receipt_long");
    setItems([]);
    setSplitMode("equal");
    setAmount("");
    setParticipants([...group.memberIds]);
    setExactValues({});
    setSource("manual");
    setScanDone(false);
    setErrors({});
    toast("โหมดกรอกเอง: ใส่ยอดรวมแล้วหารเท่ากันได้เลย", "info");
  }

  async function runScan() {
    if (scanning) return;
    setScanning(true);
    setScanStep(0);
    setErrors({});
    setSource("ai");

    const wait = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    await wait(700);
    setScanStep(1);
    await wait(850);
    setScanStep(2);
    await wait(850);

    const scanned = buildMockReceiptItems(group.memberIds);
    setItems(scanned);
    setSplitMode("itemized");
    setTitle("มื้ออาหารจากใบเสร็จ");
    setIcon("restaurant");
    setParticipants([...group.memberIds]);
    setScanning(false);
    setScanDone(true);
    toast("AI อ่านใบเสร็จแล้ว ตรวจรายการก่อนบันทึกได้เลย", "success");
  }

  function openAddItem() {
    setEditingItem(null);
    setEditorOpen(true);
  }

  function openEditItem(item: BillItem) {
    setEditingItem(item);
    setEditorOpen(true);
  }

  function saveItem(item: BillItem) {
    setItems((previous) => {
      const exists = previous.some((row) => row.id === item.id);
      return exists
        ? previous.map((row) => (row.id === item.id ? item : row))
        : [...previous, item];
    });
    setSplitMode("itemized");
    toast("อัปเดตรายการแล้ว", "success");
  }

  function removeItem(item: BillItem) {
    setItems((previous) => previous.filter((row) => row.id !== item.id));
    toast(`ลบ "${item.name}" แล้ว`, "info");
  }

  function saveBill() {
    const nextErrors: Record<string, string> = {};

    if (!title.trim()) {
      nextErrors.title = "ตั้งชื่อบิลก่อนบันทึก";
    }
    if (splitMode === "equal" && items.length === 0) {
      if (!(Number(amount) > 0)) {
        nextErrors.amount = "ใส่ยอดรวมของบิลก่อนนะ";
      }
      if (participants.length === 0) {
        nextErrors.participants = "เลือกอย่างน้อย 1 คนที่ร่วมหาร";
      }
    }
    if (splitMode === "equal" && items.length > 0 && participants.length === 0) {
      nextErrors.participants = "เลือกอย่างน้อย 1 คนที่ร่วมหาร";
    }
    if (splitMode === "exact") {
      if (Object.keys(exactShares).length === 0) {
        nextErrors.exact = "ใส่ยอดของอย่างน้อย 1 คน";
      }
    }
    if (splitMode === "itemized") {
      if (items.length === 0) {
        nextErrors.items = "เพิ่มรายการอย่างน้อย 1 รายการ";
      } else if (items.some((item) => item.participantIds.length === 0)) {
        nextErrors.items = "มีรายการที่ยังไม่ได้เลือกคนหาร";
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      toast(
        Object.values(nextErrors)[0] ?? "ตรวจข้อมูลก่อนบันทึกอีกครั้ง",
        "error",
      );
      return;
    }

    const billId = addBill({
      groupId: group.id,
      title,
      icon,
      paidById,
      source,
      splitMode,
      participantIds: mathParticipants,
      items,
      exactShares,
      amount: splitMode === "equal" ? Number(amount) || 0 : undefined,
      vatPercent: taxEnabled ? Number(vatPercent) || 0 : 0,
      servicePercent: taxEnabled ? Number(servicePercent) || 0 : 0,
      note: note.trim() || undefined,
    });

    setActiveGroupId(group.id);
    toast("บันทึกบิลแล้ว ระบบคำนวณยอดให้ทุกคนเรียบร้อย", "success");
    router.push(`/bills/${billId}`);
  }

  const payerName =
    groupMembers.find((member) => member.id === paidById)?.name ?? "เพื่อน";
  const total = calculated.total;

  return (
    <div className="min-h-dvh bg-surface pb-32">
      <AppHeader
        variant="back"
        title="เพิ่มค่าใช้จ่าย"
        backHref={`/groups/${group.id}`}
        actions={
          <span className="hidden max-w-[42vw] truncate rounded-full bg-surface-container-low px-2.5 py-1 text-label-sm text-on-surface-variant sm:inline-block">
            {group.name}
          </span>
        }
      />

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-6 pt-4">
        <section aria-label="วิธีการเพิ่มบิล" className="grid grid-cols-12 gap-3">
          <button
            type="button"
            onClick={runScan}
            disabled={scanning}
            aria-label="ถ่ายรูปบิลให้ AI อ่านรายการ"
            className="press col-span-7 flex h-12 items-center justify-center gap-2 rounded-xl bg-brand-gradient px-3 text-label-lg font-semibold text-on-primary shadow-[0_6px_16px_rgba(37,99,235,0.24)] disabled:opacity-70"
          >
            <Icon name="photo_camera" size={20} />
            <span className="truncate">
              {scanning ? "กำลังสแกน..." : "สแกนบิลด้วย AI"}
            </span>
          </button>
          <button
            type="button"
            onClick={resetManual}
            className="press col-span-5 flex h-12 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-container-lowest px-2.5 text-label-lg font-semibold text-text-primary hover:bg-surface-card"
          >
            <Icon name="edit_note" size={19} />
            <span className="truncate">กรอกเอง</span>
          </button>
        </section>

        {scanning && (
          <section
            aria-live="polite"
            className="animate-fade-up overflow-hidden rounded-2xl border border-primary/25 bg-primary-fixed/35"
          >
            <div className="flex items-center gap-3 border-b border-primary/15 px-4 py-3">
              <span className="relative grid h-11 w-11 place-items-center rounded-xl bg-surface-container-lowest text-primary shadow-sm">
                <Icon name="document_scanner" size={22} />
                <span className="absolute -right-1 -top-1 h-3 w-3 animate-ping rounded-full bg-primary-container" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-label-lg font-semibold text-text-primary">
                  AI กำลังอ่านใบเสร็จ
                </p>
                <p className="text-label-md text-on-surface-variant">
                  {scanSteps[Math.min(scanStep, scanSteps.length - 1)]}
                </p>
              </div>
            </div>
            <div className="space-y-2 px-4 py-3">
              {scanSteps.map((step, index) => {
                const done = index < scanStep;
                const active = index === scanStep;
                return (
                  <div key={step} className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold",
                        done
                          ? "bg-owed-to-you text-emerald-950"
                          : active
                            ? "bg-primary-container text-white"
                            : "bg-surface-container text-on-surface-variant",
                      )}
                    >
                      {done ? "✓" : index + 1}
                    </span>
                    <span
                      className={cn(
                        "text-label-md",
                        active
                          ? "font-semibold text-primary"
                          : "text-on-surface-variant",
                      )}
                    >
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {scanDone && (
          <div className="animate-fade-up flex items-center gap-2.5 rounded-xl border border-owed-to-you/25 bg-owed-to-you/10 px-3.5 py-2.5">
            <Icon name="auto_awesome" size={18} className="text-owed-to-you" filled />
            <p className="text-label-md font-medium text-text-primary">
              AI อ่านได้ {items.length} รายการ · ตรวจและแตะเลือกคนหารได้เลย
            </p>
          </div>
        )}

        <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
          <Field label="ชื่อบิล" htmlFor="bill-title" error={errors.title}>
            <TextInput
              id="bill-title"
              placeholder="เช่น หมูกระทะหลังสอบ"
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                if (errors.title) setErrors((previous) => ({ ...previous, title: "" }));
              }}
            />
          </Field>

          <div className="space-y-2">
            <p className="text-label-lg font-semibold text-text-primary">
              ไอคอนบิล
            </p>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              {billIcons.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-label={`เลือกไอคอน ${option}`}
                  onClick={() => setIcon(option)}
                  className={cn(
                    "press grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition-all",
                    icon === option
                      ? "border-primary-container bg-primary-fixed text-primary"
                      : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:bg-surface-card",
                  )}
                >
                  <Icon name={option} size={20} filled={icon === option} />
                </button>
              ))}
            </div>
          </div>
        </section>

        <section aria-label="ใครเป็นคนสำรองจ่าย" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-title-md font-semibold text-text-primary">
              ใครเป็นคนสำรองจ่าย
            </h2>
            <span className="rounded-full bg-primary-fixed/60 px-2.5 py-0.5 text-label-md font-semibold text-primary">
              {payerName} จ่ายก่อน
            </span>
          </div>
          <div className="no-scrollbar flex items-start gap-4 overflow-x-auto px-0.5 py-1">
            {groupMembers.map((member) => {
              const active = paidById === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => setPaidById(member.id)}
                  className="press flex min-w-[60px] flex-col items-center gap-1.5"
                >
                  <span
                    className={cn(
                      "grid h-12 w-12 place-items-center rounded-full text-title-md font-semibold transition-all",
                      active
                        ? "bg-primary-fixed text-primary ring-2 ring-primary-container ring-offset-2 ring-offset-surface"
                        : "border border-border-subtle bg-surface-container-lowest text-on-surface-variant",
                    )}
                  >
                    {member.initial}
                  </span>
                  <span
                    className={cn(
                      "max-w-[64px] truncate text-label-md",
                      active
                        ? "font-semibold text-primary"
                        : "text-on-surface-variant",
                    )}
                  >
                    {member.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-title-md font-semibold text-text-primary">
            วิธีหารบิล
          </h2>
          <Segmented
            value={splitMode}
            onChange={setSplitMode}
            options={[
              { value: "equal", label: "หารเท่ากัน", icon: "group" },
              { value: "exact", label: "ระบุยอด", icon: "payments" },
              { value: "itemized", label: "ตามรายการ", icon: "receipt_long" },
            ]}
          />

          {splitMode === "equal" && (
            <div className="animate-fade-up space-y-4 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
              {items.length === 0 ? (
                <Field label="ยอดรวมทั้งบิล" htmlFor="bill-amount" error={errors.amount}>
                  <MoneyInput
                    value={amount}
                    onChange={(value) => {
                      setAmount(value);
                      if (errors.amount)
                        setErrors((previous) => ({ ...previous, amount: "" }));
                    }}
                    placeholder="0.00"
                  />
                </Field>
              ) : (
                <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary-fixed/40 px-3.5 py-3">
                  <div>
                    <p className="text-label-md text-on-surface-variant">
                      ยอดจากรายการที่เพิ่มไว้
                    </p>
                    <p className="money text-headline-sm font-bold text-primary">
                      {thb(calculated.subtotal, {
                        decimals: calculated.subtotal % 1 !== 0,
                      })}
                    </p>
                  </div>
                  <span className="rounded-lg bg-surface-container-lowest px-2.5 py-1 text-label-md font-semibold text-primary">
                    {items.length} รายการ
                  </span>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-label-lg font-semibold text-text-primary">
                    หารกับใคร
                  </p>
                  <span className="text-label-md text-text-muted">
                    {participants.length} คน · คนละ{" "}
                    {perPerson > 0 ? thb(perPerson, { decimals: perPerson % 1 !== 0 }) : "฿0"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {groupMembers.map((member) => (
                    <MemberChip
                      key={member.id}
                      member={member}
                      selected={participants.includes(member.id)}
                      onClick={() => toggleParticipant(member.id)}
                    />
                  ))}
                </div>
                {errors.participants && (
                  <p className="text-label-md font-medium text-you-owe">
                    {errors.participants}
                  </p>
                )}
              </div>
            </div>
          )}

          {splitMode === "exact" && (
            <div className="animate-fade-up space-y-3 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
              <div className="flex items-start gap-2 rounded-xl bg-surface-card px-3 py-2.5 text-label-md text-on-surface-variant">
                <Icon name="info" size={16} className="mt-0.5 shrink-0 text-primary" />
                <p>
                  ใส่ยอดที่แต่ละคนต้องรับผิดชอบเอง ระบบจะรวมเป็นยอดบิลให้อัตโนมัติ
                </p>
              </div>
              <div className="divide-y divide-border-subtle">
                {groupMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                  >
                    <Avatar member={member} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-label-lg font-semibold text-text-primary">
                        {member.name}
                      </p>
                      <p className="text-label-sm text-text-muted">
                        {member.id === paidById ? "ผู้สำรองจ่าย" : "ลูกหนี้"}
                      </p>
                    </div>
                    <div className="w-28 shrink-0">
                      <MoneyInput
                        value={exactValues[member.id] ?? ""}
                        onChange={(value) => {
                          setExactValues((previous) => ({
                            ...previous,
                            [member.id]: value,
                          }));
                          if (errors.exact)
                            setErrors((previous) => ({ ...previous, exact: "" }));
                        }}
                        placeholder="0.00"
                      />
                    </div>
                  </div>
                ))}
              </div>
              {errors.exact && (
                <p className="text-label-md font-medium text-you-owe">
                  {errors.exact}
                </p>
              )}
              <div className="flex items-center justify-between rounded-xl bg-surface-card px-3.5 py-2.5">
                <span className="text-label-md text-on-surface-variant">
                  รวมยอดที่ระบุ
                </span>
                <span className="money text-title-md font-bold text-text-primary">
                  {thb(total, { decimals: total % 1 !== 0 })}
                </span>
              </div>
            </div>
          )}

          {splitMode === "itemized" && (
            <div className="animate-fade-up space-y-3">
              <div className="flex items-center justify-between px-0.5">
                <div className="flex items-center gap-2">
                  <Icon name="receipt_long" size={18} className="text-primary" />
                  <h3 className="text-title-md font-semibold text-text-primary">
                    รายการในบิล
                  </h3>
                </div>
                <span className="text-label-md text-on-surface-variant">
                  {items.length} รายการ
                </span>
              </div>

              {items.length === 0 && (
                <div className="flex flex-col items-center rounded-2xl border border-dashed border-border-subtle bg-surface-container-lowest px-5 py-9 text-center">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary-fixed text-primary">
                    <Icon name="playlist_add" size={24} />
                  </span>
                  <p className="mt-2 text-title-md font-semibold text-text-primary">
                    ยังไม่มีรายการ
                  </p>
                  <p className="mt-0.5 text-body-md text-on-surface-variant">
                    สแกนใบเสร็จ หรือเพิ่มรายการเองทีละรายการ
                  </p>
                  <Button
                    size="sm"
                    variant="soft"
                    className="mt-3"
                    onClick={openAddItem}
                    icon={<Icon name="add" size={18} />}
                  >
                    เพิ่มรายการแรก
                  </Button>
                </div>
              )}

              <div className="space-y-3">
                {items.map((item) => {
                  const itemAmount = item.quantity * item.unitPrice;
                  const count = item.participantIds.length;
                  const perItem = count > 0 ? itemAmount / count : 0;
                  return (
                    <article
                      key={item.id}
                      className="rounded-2xl border border-border-subtle bg-surface-card p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <h4 className="truncate text-title-md font-semibold text-text-primary">
                            {item.name}
                          </h4>
                          <p className="text-label-md text-on-surface-variant">
                            {count > 0
                              ? `หาร ${count} คน · คนละ ${thb(perItem, { decimals: perItem % 1 !== 0 })}`
                              : "ยังไม่ได้เลือกคนหาร"}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <span className="money mr-1 text-title-md font-semibold text-text-primary">
                            {thb(itemAmount, { decimals: itemAmount % 1 !== 0 })}
                          </span>
                          <button
                            type="button"
                            aria-label="แก้ไขรายการ"
                            onClick={() => openEditItem(item)}
                            className="press grid h-9 w-9 place-items-center rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-primary"
                          >
                            <Icon name="edit" size={17} />
                          </button>
                          <button
                            type="button"
                            aria-label="ลบรายการ"
                            onClick={() => removeItem(item)}
                            className="press grid h-9 w-9 place-items-center rounded-lg text-on-surface-variant hover:bg-error-container hover:text-error"
                          >
                            <Icon name="delete" size={17} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-subtle/70 pt-3">
                        {groupMembers.map((member) => {
                          const selected = item.participantIds.includes(member.id);
                          return (
                            <button
                              key={member.id}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleItemMember(item.id, member.id)}
                              className={cn(
                                "press flex h-8 items-center gap-1.5 rounded-lg border px-2 text-label-md transition-all",
                                selected
                                  ? "border-primary-container bg-primary-fixed text-primary"
                                  : "border-border-subtle bg-surface-container-lowest text-on-surface-variant",
                              )}
                            >
                              <span
                                className={cn(
                                  "grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold",
                                  selected
                                    ? "bg-primary-container text-white"
                                    : "bg-surface-container text-on-surface-variant",
                                )}
                              >
                                {member.initial}
                              </span>
                              <span>{member.name}</span>
                            </button>
                          );
                        })}
                        {count < groupMembers.length && (
                          <button
                            type="button"
                            onClick={() => selectAllItems(item.id)}
                            className="press rounded-lg px-2 py-1 text-label-md font-semibold text-primary hover:bg-primary-fixed/40"
                          >
                            ทั้งกลุ่ม
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={openAddItem}
                className="press flex h-12 w-full items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-border-subtle bg-surface-container-lowest/60 text-label-lg font-semibold text-on-surface-variant transition-all hover:border-primary-container hover:bg-primary-fixed/20 hover:text-primary"
              >
                <Icon name="add" size={20} />
                เพิ่มรายการ
              </button>
              {errors.items && (
                <p className="text-label-md font-medium text-you-owe">
                  {errors.items}
                </p>
              )}
            </div>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-title-md font-semibold text-text-primary">
                VAT / Service Charge
              </h2>
              <p className="text-label-md text-text-muted">
                เปิดเมื่อใบเสร็จมีภาษีหรือค่าบริการ
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={taxEnabled}
              onClick={() => setTaxEnabled((value) => !value)}
              className={cn(
                "relative h-7 w-12 shrink-0 rounded-full transition-colors",
                taxEnabled ? "bg-primary-container" : "bg-surface-container-high",
              )}
            >
              <span
                className={cn(
                  "absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-all",
                  taxEnabled ? "left-6" : "left-1",
                )}
              />
            </button>
          </div>

          {taxEnabled && (
            <div className="animate-fade-up grid grid-cols-2 gap-3">
              <Field label="VAT (%)" htmlFor="vat-percent">
                <TextInput
                  id="vat-percent"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  value={vatPercent}
                  onChange={(event) => setVatPercent(event.target.value)}
                />
              </Field>
              <Field label="Service (%)" htmlFor="service-percent">
                <TextInput
                  id="service-percent"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  value={servicePercent}
                  onChange={(event) => setServicePercent(event.target.value)}
                />
              </Field>
              <div className="col-span-2 flex items-center justify-between rounded-xl bg-surface-card px-3.5 py-2.5 text-label-md">
                <span className="text-on-surface-variant">
                  VAT {thb(calculated.vatAmount)} · Service{" "}
                  {thb(calculated.serviceAmount)}
                </span>
                <span className="money font-semibold text-text-primary">
                  +{thb(calculated.vatAmount + calculated.serviceAmount)}
                </span>
              </div>
            </div>
          )}
        </section>

        <section className="space-y-2 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
          <label
            htmlFor="bill-note"
            className="text-title-md font-semibold text-text-primary"
          >
            โน้ตเพิ่มเติม
          </label>
          <textarea
            id="bill-note"
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="เช่น จ่ายผ่านบัตรเครดิต ขอเงินคืนภายในวันศุกร์"
            className="w-full resize-none rounded-xl border border-border-subtle bg-surface-container-lowest px-3.5 py-2.5 text-body-md text-text-primary placeholder:text-outline/70 focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/35"
          />
        </section>

        <div className="flex items-start gap-2.5 rounded-xl bg-primary-fixed/30 px-3.5 py-3 text-label-md text-on-surface-variant">
          <Icon name="lock" size={16} className="mt-0.5 shrink-0 text-primary" />
          <p>
            บิลนี้เลือกผู้ร่วมหารได้เฉพาะสมาชิก {groupMembers.length} คนในกลุ่ม
            และทุกคนในกลุ่มมีสิทธิ์เพิ่มบิลได้เท่ากัน
          </p>
        </div>
      </main>

      <footer className="safe-bottom fixed inset-x-0 bottom-0 z-50 border-t border-border-subtle bg-surface-container-lowest/95 px-4 py-3 shadow-[0_-6px_24px_rgba(15,23,42,0.07)] backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
          <div className="flex min-w-0 flex-col">
            <span className="text-label-md text-on-surface-variant">
              รวมทั้งหมด
            </span>
            <span className="money text-display-lg-mobile font-bold leading-tight text-text-primary">
              {thb(total, { decimals: total % 1 !== 0 })}
            </span>
            {splitMode === "equal" && perPerson > 0 && (
              <span className="text-label-sm text-text-muted">
                คนละ {thb(perPerson, { decimals: perPerson % 1 !== 0 })}
              </span>
            )}
          </div>
          <Button
            size="lg"
            fullWidth
            onClick={saveBill}
            disabled={scanning}
            className="max-w-[240px]"
            icon={<Icon name="check_circle" size={19} />}
          >
            บันทึกบิล
          </Button>
        </div>
      </footer>

      {editorOpen && (
        <ItemEditor
          key={editingItem?.id ?? "new"}
          open
          onClose={() => setEditorOpen(false)}
          onSave={saveItem}
          members={groupMembers}
          initial={editingItem}
          suggestedParticipants={group.memberIds}
        />
      )}
    </div>
  );
}

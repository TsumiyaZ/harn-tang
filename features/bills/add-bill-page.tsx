"use client";

import {
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, MoneyInput, TextInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { MemberChip } from "@/components/ui/member-chip";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { useToast } from "@/components/ui/toast";
import { ItemEditor } from "./item-editor";
import { calculateBill } from "@/lib/finance";
import {
  IMAGE_UPLOAD_MAX_BYTES,
  compressImageFile,
  uploadMediaFile,
} from "@/lib/image-upload";
import type { ScannedReceipt } from "@/lib/receipt-scan";
import type { Bill, BillItem, BillSource, Group, SplitMode } from "@/lib/types";
import { cn, round2, thb } from "@/lib/utils";

const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;

const scanErrorMessages: Record<string, string> = {
  not_a_receipt:
    "รูปนี้ดูเหมือนไม่ใช่ใบเสร็จ ลองถ่ายหรือเลือกรูปบิลใหม่อีกครั้ง",
  no_items_found:
    "อ่านรายการจากรูปนี้ไม่ชัดเจน ลองถ่ายให้ชัดขึ้นหรือกรอกเองนะ",
  rate_limited: "ระบบ AI ถูกใช้งานถี่เกินไป รอสักครู่แล้วลองสแกนใหม่อีกครั้ง",
  ai_not_configured: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY หรือ GEMINI_MODEL ใน .env",
  unsupported_type: "รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WEBP หรือ HEIC",
  file_too_large: "รูปใหญ่เกินไป กรุณาใช้รูปขนาดไม่เกิน 10 MB",
};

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

export function AddBillPage({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = use(params);
  const { groupById, loading } = useApp();
  const group = groupById(groupId);

  if (loading) {
    return <PageSkeleton label="กำลังเตรียมฟอร์มเพิ่มบิล..." />;
  }

  if (!group) {
    return <MissingGroup />;
  }

  return (
    <AppShell>
      <AddBillForm group={group} />
    </AppShell>
  );
}

export function EditBillPage({
  params,
}: {
  params: Promise<{ billId: string }>;
}) {
  const { billId } = use(params);
  const { billById, groupById, currentUserId, loading } = useApp();
  const bill = billById(billId);
  const group = bill ? groupById(bill.groupId) : undefined;

  if (loading) {
    return <PageSkeleton label="กำลังโหลดข้อมูลบิล..." />;
  }

  if (!bill || !group) {
    return <MissingBill />;
  }

  if (bill.paidById !== currentUserId) {
    return <CannotEditBill billId={bill.id} />;
  }

  return (
    <AppShell>
      <AddBillForm key={bill.id} group={group} existingBill={bill} />
    </AppShell>
  );
}

function CannotEditBill({ billId }: { billId: string }) {
  const router = useRouter();
  return (
    <div className="grid min-h-dvh place-items-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant">
          <Icon name="lock" size={24} />
        </span>
        <h1 className="mt-3 text-headline-sm text-text-primary">
          ไม่มีสิทธิ์แก้ไขบิลนี้
        </h1>
        <p className="mt-1 text-body-md text-text-muted">
          เฉพาะผู้สำรองจ่ายเท่านั้นที่แก้ไขบิลได้
        </p>
        <Button
          className="mt-5"
          fullWidth
          onClick={() => router.push(`/bills/${billId}`)}
        >
          กลับไปรายละเอียดบิล
        </Button>
      </div>
    </div>
  );
}

function MissingBill() {
  const router = useRouter();
  return (
    <div className="grid min-h-dvh place-items-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant">
          <Icon name="receipt_long" size={24} />
        </span>
        <h1 className="mt-3 text-headline-sm text-text-primary">ไม่พบบิลนี้</h1>
        <Button className="mt-5" fullWidth onClick={() => router.push("/groups")}>
          กลับไปหน้ากลุ่ม
        </Button>
      </div>
    </div>
  );
}

function MissingGroup() {
  const router = useRouter();
  return (
    <div className="grid min-h-dvh place-items-center bg-surface px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant">
          <Icon name="group_off" size={24} />
        </span>
        <h1 className="mt-3 text-headline-sm text-text-primary">ไม่พบกลุ่มนี้</h1>
        <p className="mt-1 text-body-md text-text-muted">
          ลองกลับไปเลือกกลุ่มใหม่อีกครั้ง
        </p>
        <Button className="mt-5" fullWidth onClick={() => router.push("/groups")}>
          กลับไปหน้ากลุ่ม
        </Button>
      </div>
    </div>
  );
}

function AddBillForm({
  group,
  existingBill,
}: {
  group: Group;
  existingBill?: Bill;
}) {
  const isEdit = Boolean(existingBill);
  const router = useRouter();
  const toast = useToast();
  const receiptInputRef = useRef<HTMLInputElement>(null);
  const billPhotoInputRef = useRef<HTMLInputElement>(null);
  const { members, currentUserId, addBill, updateBill, setActiveGroupId } =
    useApp();

  const groupMembers = useMemo(() => {
    const allowedIds = new Set(group.memberIds);
    if (existingBill) {
      allowedIds.add(existingBill.paidById);
      existingBill.participantIds.forEach((id) => allowedIds.add(id));
      Object.keys(existingBill.shares).forEach((id) => allowedIds.add(id));
      existingBill.items.forEach((item) =>
        item.participantIds.forEach((id) => allowedIds.add(id)),
      );
    }
    return members.filter((member) => allowedIds.has(member.id));
  }, [members, group.memberIds, existingBill]);

  const [title, setTitle] = useState(existingBill?.title ?? "");
  const [icon, setIcon] = useState(existingBill?.icon ?? "receipt_long");
  const [paidById, setPaidById] = useState(
    existingBill?.paidById ?? currentUserId,
  );
  const [splitMode, setSplitMode] = useState<SplitMode>(
    existingBill?.splitMode ?? "equal",
  );
  const [participants, setParticipants] = useState<string[]>(() => {
    if (!existingBill) return group.memberIds;
    return existingBill.participantIds.length > 0
      ? existingBill.participantIds
      : Object.keys(existingBill.shares);
  });
  const [items, setItems] = useState<BillItem[]>(existingBill?.items ?? []);
  const [amount, setAmount] = useState(() => {
    if (
      existingBill &&
      existingBill.splitMode === "equal" &&
      existingBill.items.length === 0
    ) {
      return String(existingBill.total);
    }
    return "";
  });
  const [exactValues, setExactValues] = useState<Record<string, string>>(() => {
    if (!existingBill || existingBill.splitMode !== "exact") return {};
    const sourceShares = existingBill.exactShares ?? existingBill.shares;
    const initial: Record<string, string> = {};
    Object.entries(sourceShares).forEach(([memberId, value]) => {
      if (value > 0) initial[memberId] = String(value);
    });
    return initial;
  });
  const [taxEnabled, setTaxEnabled] = useState(() =>
    existingBill
      ? existingBill.vatPercent > 0 || existingBill.servicePercent > 0
      : false,
  );
  const [vatPercent, setVatPercent] = useState(() =>
    existingBill && existingBill.vatPercent > 0
      ? String(existingBill.vatPercent)
      : "7",
  );
  const [servicePercent, setServicePercent] = useState(() =>
    existingBill && existingBill.servicePercent > 0
      ? String(existingBill.servicePercent)
      : "0",
  );
  const [note, setNote] = useState(existingBill?.note ?? "");
  const [source, setSource] = useState<BillSource>(
    existingBill?.source ?? "manual",
  );
  const [scanning, setScanning] = useState(false);
  const [billImageFile, setBillImageFile] = useState<File | null>(null);
  const [billPhotoUrl, setBillPhotoUrl] = useState<string | null>(
    existingBill?.imageUrl ?? null,
  );
  const [billPhotoOpen, setBillPhotoOpen] = useState(false);
  const [scannedReceiptFile, setScannedReceiptFile] = useState<File | null>(
    null,
  );
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(
    null,
  );
  const [scanningPreviewUrl, setScanningPreviewUrl] = useState<string | null>(
    null,
  );
  const previewUrlsRef = useRef<{
    receipt: string | null;
    pending: string | null;
    eventPhoto: string | null;
  }>({
    receipt: null,
    pending: null,
    eventPhoto: null,
  });
  const [receiptPreviewOpen, setReceiptPreviewOpen] = useState(false);
  const [scannedReceiptTotal, setScannedReceiptTotal] = useState<number | null>(
    null,
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<BillItem | null>(null);
  const [itemsExpanded, setItemsExpanded] = useState(false);
  const [savedAiDraft, setSavedAiDraft] = useState<{
    items: BillItem[];
    receiptPreviewUrl: string | null;
    scannedReceiptFile: File | null;
    scannedReceiptTotal: number | null;
    taxEnabled: boolean;
    vatPercent: string;
    servicePercent: string;
    icon: string;
    splitMode: SplitMode;
  } | null>(null);
  const [savedManualDraft, setSavedManualDraft] = useState<{
    items: BillItem[];
    splitMode: SplitMode;
    amount: string;
    participants: string[];
    exactValues: Record<string, string>;
    taxEnabled: boolean;
    vatPercent: string;
    servicePercent: string;
  } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      if (urls.receipt) URL.revokeObjectURL(urls.receipt);
      if (urls.pending) URL.revokeObjectURL(urls.pending);
      if (urls.eventPhoto) URL.revokeObjectURL(urls.eventPhoto);
    };
  }, []);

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

  const taxAvailable =
    splitMode === "itemized" || (splitMode === "equal" && items.length > 0);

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

  function openReceiptPicker() {
    if (scanning) return;
    receiptInputRef.current?.click();
  }

  function clearBillImage() {
    if (previewUrlsRef.current.eventPhoto) {
      URL.revokeObjectURL(previewUrlsRef.current.eventPhoto);
      previewUrlsRef.current.eventPhoto = null;
    }
    setBillImageFile(null);
    setBillPhotoUrl(null);
    setBillPhotoOpen(false);
  }

  function applyBillPhoto(file: File) {
    if (previewUrlsRef.current.eventPhoto) {
      URL.revokeObjectURL(previewUrlsRef.current.eventPhoto);
    }
    const nextUrl = URL.createObjectURL(file);
    previewUrlsRef.current.eventPhoto = nextUrl;
    setBillImageFile(file);
    setBillPhotoUrl(nextUrl);
  }

  function handleBillPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      toast("รองรับเฉพาะไฟล์ PNG, JPG หรือ WEBP", "error");
      return;
    }
    if (file.size > IMAGE_UPLOAD_MAX_BYTES * 2) {
      toast("รูปใหญ่เกินไป กรุณาใช้รูปที่เล็กลง", "error");
      return;
    }

    applyBillPhoto(file);
  }

  function useScannedReceiptAsPhoto() {
    if (!scannedReceiptFile) return;
    applyBillPhoto(scannedReceiptFile);
    toast("นำรูปใบเสร็จมาใช้เป็นรูปบิลแล้ว", "info");
  }

  async function handleReceiptFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || scanning) return;

    if (!file.type.startsWith("image/")) {
      toast("รองรับเฉพาะไฟล์รูปภาพใบเสร็จเท่านั้น", "error");
      return;
    }
    if (file.size > RECEIPT_MAX_BYTES) {
      toast("รูปใหญ่เกินไป กรุณาใช้รูปขนาดไม่เกิน 10 MB", "error");
      return;
    }

    const nextPreview = URL.createObjectURL(file);
    previewUrlsRef.current.pending = nextPreview;
    setScanningPreviewUrl(nextPreview);
    setScanning(true);

    try {
      const prepared = await compressImageFile(file, {
        maxDimension: 1600,
        quality: 0.85,
        thresholdBytes: 700_000,
      });
      const form = new FormData();
      form.append("file", prepared);

      const response = await fetch("/api/bills/scan", {
        method: "POST",
        body: form,
        cache: "no-store",
      });

      const data = (await response.json().catch(() => null)) as {
        receipt?: ScannedReceipt;
        error?: string;
      } | null;

      if (response.status === 401) {
        URL.revokeObjectURL(nextPreview);
        previewUrlsRef.current.pending = null;
        setScanningPreviewUrl(null);
        router.replace("/");
        return;
      }

      if (!response.ok || !data?.receipt) {
        URL.revokeObjectURL(nextPreview);
        previewUrlsRef.current.pending = null;
        setScanningPreviewUrl(null);
        const message =
          (data?.error && scanErrorMessages[data.error]) ||
          "สแกนใบเสร็จไม่สำเร็จ ลองใหม่อีกครั้งหรือกรอกรายการเอง";
        toast(message, "error");
        return;
      }

      const receipt = data.receipt;
      const prefix = `ai-${Date.now().toString(36)}`;
      const scannedItems: BillItem[] = receipt.items.map((item, index) => ({
        id: `${prefix}-${index}`,
        name: item.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        participantIds: [...group.memberIds],
      }));

      if (source === "manual") {
        setSavedManualDraft({
          items,
          splitMode,
          amount,
          participants,
          exactValues,
          taxEnabled,
          vatPercent,
          servicePercent,
        });
      }

      if (previewUrlsRef.current.receipt) {
        URL.revokeObjectURL(previewUrlsRef.current.receipt);
      }
      const nextScannedFile = ["image/png", "image/jpeg", "image/webp"].includes(
        prepared.type,
      )
        ? prepared
        : null;
      const nextIcon = billIcons.includes(receipt.icon)
        ? receipt.icon
        : "restaurant";
      const hasTax = receipt.vatPercent > 0 || receipt.servicePercent > 0;
      const nextVat = String(hasTax ? receipt.vatPercent : 7);
      const nextService = String(hasTax ? receipt.servicePercent : 0);

      previewUrlsRef.current.receipt = nextPreview;
      previewUrlsRef.current.pending = null;
      setReceiptPreviewUrl(nextPreview);
      setScannedReceiptFile(nextScannedFile);
      setScanningPreviewUrl(null);

      if (receipt.title?.trim()) {
        setTitle(receipt.title.trim());
      }
      setIcon(nextIcon);
      setItems(scannedItems);
      setSplitMode("itemized");
      setSource("ai");
      setScannedReceiptTotal(receipt.receiptTotal);
      setTaxEnabled(hasTax);
      setVatPercent(nextVat);
      setServicePercent(nextService);
      setSavedAiDraft({
        items: scannedItems,
        receiptPreviewUrl: nextPreview,
        scannedReceiptFile: nextScannedFile,
        scannedReceiptTotal: receipt.receiptTotal,
        taxEnabled: hasTax,
        vatPercent: nextVat,
        servicePercent: nextService,
        icon: nextIcon,
        splitMode: "itemized",
      });

      if (receipt.note && !note.trim()) {
        setNote(receipt.note);
      }

      setErrors({});
      toast(
        `AI อ่านใบเสร็จแล้ว แยกได้ ${scannedItems.length} รายการ — เลือกคนหารแต่ละรายการได้เลย`,
        "success",
      );
    } catch {
      URL.revokeObjectURL(nextPreview);
      previewUrlsRef.current.pending = null;
      setScanningPreviewUrl(null);
      toast("เชื่อมต่อระบบ AI ไม่สำเร็จ ลองใหม่อีกครั้ง", "error");
    } finally {
      setScanning(false);
    }
  }

  function switchToManual() {
    if (source === "manual") return;

    // Preserve the current AI scan + any edits so switching modes never wastes quota.
    setSavedAiDraft({
      items,
      receiptPreviewUrl,
      scannedReceiptFile,
      scannedReceiptTotal,
      taxEnabled,
      vatPercent,
      servicePercent,
      icon,
      splitMode,
    });

    if (savedManualDraft) {
      setItems(savedManualDraft.items);
      setSplitMode(savedManualDraft.splitMode);
      setAmount(savedManualDraft.amount);
      setParticipants(savedManualDraft.participants);
      setExactValues(savedManualDraft.exactValues);
      setTaxEnabled(savedManualDraft.taxEnabled);
      setVatPercent(savedManualDraft.vatPercent);
      setServicePercent(savedManualDraft.servicePercent);
    } else {
      setItems([]);
      setSplitMode("equal");
      setAmount("");
      setParticipants([...group.memberIds]);
      setExactValues({});
      setTaxEnabled(false);
      setVatPercent("7");
      setServicePercent("0");
    }

    setSource("manual");
    setErrors({});
    toast("สลับเป็นกรอกเองแล้ว (ผลสแกน AI ยังเก็บไว้อยู่)", "info");
  }

  function restoreAiDraft() {
    if (!savedAiDraft) return;
    if (source === "manual") {
      setSavedManualDraft({
        items,
        splitMode,
        amount,
        participants,
        exactValues,
        taxEnabled,
        vatPercent,
        servicePercent,
      });
    }

    setItems(savedAiDraft.items);
    setReceiptPreviewUrl(savedAiDraft.receiptPreviewUrl);
    setScannedReceiptFile(savedAiDraft.scannedReceiptFile);
    setScannedReceiptTotal(savedAiDraft.scannedReceiptTotal);
    setTaxEnabled(savedAiDraft.taxEnabled);
    setVatPercent(savedAiDraft.vatPercent);
    setServicePercent(savedAiDraft.servicePercent);
    setIcon(savedAiDraft.icon);
    setSplitMode(savedAiDraft.splitMode);
    setSource("ai");
    setErrors({});
    toast(
      `กู้คืนผลสแกน AI แล้ว (${savedAiDraft.items.length} รายการ)`,
      "info",
    );
  }

  function handleAiModeButton() {
    if (source === "manual" && savedAiDraft) {
      restoreAiDraft();
      return;
    }
    openReceiptPicker();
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

  async function saveBill() {
    if (submitting) return;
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

    setSubmitting(true);
    try {
      let imageUrl: string | undefined = billPhotoUrl ?? undefined;
      if (billImageFile) {
        imageUrl = await uploadMediaFile(billImageFile, "bills");
      }

      const payload = {
        groupId: group.id,
        title,
        icon,
        imageUrl,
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
      };

      if (existingBill) {
        await updateBill(existingBill.id, payload);
        setActiveGroupId(group.id);
        toast("บันทึกการแก้ไขบิลแล้ว", "success");
        router.push(`/bills/${existingBill.id}`);
        return;
      }

      const billId = await addBill(payload);
      setActiveGroupId(group.id);
      toast("บันทึกบิลแล้ว ระบบคำนวณยอดให้ทุกคนเรียบร้อย", "success");
      router.push(`/bills/${billId}`);
    } catch (saveError) {
      const msg =
        saveError instanceof Error && saveError.message === "file_too_large"
          ? "รูปบิลใหญ่เกิน 5 MB กรุณาเลือกรูปที่เล็กลง"
          : "บันทึกบิลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
      toast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  const payerName =
    groupMembers.find((member) => member.id === paidById)?.name ?? "เพื่อน";
  const total = calculated.total;
  const shareRows = groupMembers
    .map((member) => ({
      member,
      amount: calculated.shares[member.id] ?? 0,
    }))
    .filter((row) => row.amount > 0.004);

  return (
    <div className="flex min-h-dvh flex-col bg-surface pb-28 lg:pb-10">
      <AppHeader
        variant="back"
        title={isEdit ? "แก้ไขบิล" : "เพิ่มค่าใช้จ่าย"}
        subtitle={group.name}
        backHref={existingBill ? `/bills/${existingBill.id}` : `/groups/${group.id}`}
        showBackButton
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 md:px-8 md:py-7">
        <input
          ref={receiptInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*"
          className="sr-only"
          onChange={handleReceiptFile}
        />
        <input
          ref={billPhotoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={handleBillPhotoChange}
        />

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left column: Scan/Manual, Bill Details, Split Editor */}
          <div className="space-y-5 lg:col-span-7">
            {!isEdit && (
              <section
                aria-label="วิธีการเพิ่มบิล"
                className="grid grid-cols-12 gap-2.5"
              >
                <button
                  type="button"
                  disabled={scanning}
                  onClick={handleAiModeButton}
                  className={cn(
                    "press ring-focus col-span-7 flex min-h-12 items-center justify-center gap-2 rounded-xl px-3.5 text-label-lg font-semibold transition-colors disabled:opacity-70",
                    source === "ai" || scanning
                      ? "bg-[#0d9488] text-white shadow-soft hover:bg-[#0f766e] dark:bg-[#14b8a6] dark:text-slate-950 dark:hover:bg-[#2dd4bf]"
                      : "border border-primary/30 bg-primary-fixed text-primary hover:bg-primary-fixed-dim/80",
                  )}
                >
                  <Icon
                    name={
                      scanning
                        ? "progress_activity"
                        : source === "manual" && savedAiDraft
                          ? "auto_awesome"
                          : "photo_camera"
                    }
                    size={20}
                    className={scanning ? "animate-spin" : undefined}
                  />
                  <span className="truncate">
                    {scanning
                      ? "กำลังสแกนใบเสร็จ..."
                      : source === "ai"
                        ? "สแกนบิลใหม่"
                        : savedAiDraft
                          ? `ผลสแกน AI (${savedAiDraft.items.length})`
                          : "สแกนบิลด้วย AI"}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={scanning}
                  onClick={switchToManual}
                  className={cn(
                    "press ring-focus col-span-5 flex min-h-12 items-center justify-center gap-1.5 rounded-xl px-3 text-label-lg font-semibold transition-colors disabled:opacity-60",
                    source === "manual" && !scanning
                      ? "border border-text-primary bg-text-primary text-surface"
                      : "border border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:border-outline-variant hover:text-text-primary",
                  )}
                >
                  <Icon name="edit_note" size={19} />
                  <span className="truncate">กรอกเอง</span>
                </button>
              </section>
            )}

            {!isEdit && !scanning && source === "manual" && savedAiDraft && (
              <section className="animate-fade-up flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-primary/25 bg-primary-fixed/40 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2 text-label-md font-medium text-text-primary">
                  <Icon
                    name="auto_awesome"
                    size={17}
                    className="shrink-0 text-primary"
                  />
                  <span className="truncate">
                    เก็บผลสแกน AI ไว้ {savedAiDraft.items.length} รายการ
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    onClick={restoreAiDraft}
                  >
                    ใช้ผลสแกนเดิม
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={openReceiptPicker}
                  >
                    สแกนใหม่
                  </Button>
                </div>
              </section>
            )}

            {scanning && (
              <section className="animate-fade-up flex items-center gap-3.5 rounded-2xl border border-primary/25 bg-primary-fixed/50 p-4">
                {scanningPreviewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={scanningPreviewUrl}
                    alt="กำลังสแกนใบเสร็จ"
                    className="h-14 w-12 shrink-0 rounded-lg border border-border-subtle bg-white object-cover"
                  />
                ) : (
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary-fixed text-primary">
                    <Icon
                      name="progress_activity"
                      size={24}
                      className="animate-spin"
                    />
                  </span>
                )}
                <div className="flex min-w-0 flex-1 items-center gap-1.5 text-title-md font-semibold text-primary">
                  <Icon name="auto_awesome" size={17} />
                  <span>AI กำลังอ่านใบเสร็จ...</span>
                </div>
              </section>
            )}

            {!isEdit && !scanning && source === "ai" && (
              <section className="animate-fade-up space-y-2.5 rounded-2xl border border-primary/20 bg-surface-container-lowest p-4">
                <div className="flex items-center gap-3">
                  {receiptPreviewUrl ? (
                    <button
                      type="button"
                      onClick={() => setReceiptPreviewOpen(true)}
                      aria-label="ดูรูปใบเสร็จเต็มจอ"
                      className="press h-12 w-10 shrink-0 overflow-hidden rounded-lg border border-border-subtle bg-white"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={receiptPreviewUrl}
                        alt="รูปใบเสร็จที่สแกน"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-primary-fixed px-2.5 py-0.5 text-label-sm font-semibold text-primary">
                        <Icon name="auto_awesome" size={13} />
                        AI สแกนสำเร็จ
                      </span>
                      <span className="text-label-md font-semibold text-text-primary">
                        {items.length} รายการ
                      </span>
                    </div>
                    {scannedReceiptTotal !== null && (
                      <p className="money mt-0.5 text-label-sm text-text-muted">
                        ยอดบนใบเสร็จ{" "}
                        {thb(scannedReceiptTotal, {
                          decimals: scannedReceiptTotal % 1 !== 0,
                        })}
                      </p>
                    )}
                  </div>
                  {receiptPreviewUrl ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setReceiptPreviewOpen(true)}
                    >
                      ดูรูปบิล
                    </Button>
                  ) : null}
                </div>

                {scannedReceiptTotal !== null &&
                  Math.abs(scannedReceiptTotal - total) > 1 && (
                    <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-label-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
                      <Icon
                        name="info"
                        size={16}
                        className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
                      />
                      <p>
                        ยอดที่คำนวณ ({thb(total, { decimals: total % 1 !== 0 })}) ต่างจากยอดท้ายใบเสร็จ (
                        {thb(scannedReceiptTotal, {
                          decimals: scannedReceiptTotal % 1 !== 0,
                        })}
                        ) อยู่{" "}
                        {thb(Math.abs(scannedReceiptTotal - total), {
                          decimals: true,
                        })}{" "}
                        — ลองเช็กรายการ ส่วนลด หรือ VAT/Service อีกครั้ง
                      </p>
                    </div>
                  )}
              </section>
            )}

            <section className="space-y-4 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 md:p-5">
              <Field label="ชื่อบิล" htmlFor="bill-title" error={errors.title}>
                <TextInput
                  id="bill-title"
                  placeholder="เช่น หมูกระทะหลังสอบ"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    if (errors.title)
                      setErrors((previous) => ({ ...previous, title: "" }));
                  }}
                />
              </Field>

              <div className="space-y-2">
                <p className="text-label-lg font-medium text-text-primary">
                  หมวดหมู่
                </p>
                <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
                  {billIcons.map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-label={`เลือกไอคอน ${option}`}
                      aria-pressed={icon === option}
                      onClick={() => setIcon(option)}
                      className={cn(
                        "press ring-focus grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition-colors md:h-10 md:w-10",
                        icon === option
                          ? "border-primary/40 bg-primary-fixed text-primary"
                          : "border-border-subtle bg-surface-container-lowest text-text-muted hover:bg-surface-container-low hover:text-text-primary",
                      )}
                    >
                      <Icon name={option} size={20} filled={icon === option} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5 border-t border-border-subtle/80 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-label-lg font-medium text-text-primary">
                    รูปภาพประกอบ{" "}
                    <span className="font-normal text-text-muted">
                      (ไม่บังคับ)
                    </span>
                  </p>
                  {billPhotoUrl && (
                    <button
                      type="button"
                      onClick={clearBillImage}
                      className="press shrink-0 rounded-lg px-2 py-1 text-label-sm font-semibold text-you-owe hover:bg-you-owe/10"
                    >
                      ลบรูป
                    </button>
                  )}
                </div>

                {billPhotoUrl ? (
                  <div className="overflow-hidden rounded-xl border border-border-subtle bg-surface-container-low/40">
                    <button
                      type="button"
                      onClick={() => setBillPhotoOpen(true)}
                      aria-label="ดูรูปเหตุการณ์ขนาดเต็ม"
                      className="press ring-focus block w-full overflow-hidden bg-surface-container-low"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={billPhotoUrl}
                        alt="รูปเหตุการณ์ประกอบบิล"
                        className="h-48 w-full object-cover sm:h-56"
                      />
                    </button>
                    <div className="flex items-center justify-end gap-1.5 border-t border-border-subtle/80 bg-surface-container-lowest px-3 py-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setBillPhotoOpen(true)}
                      >
                        ดูเต็มจอ
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => billPhotoInputRef.current?.click()}
                      >
                        เปลี่ยนรูป
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => billPhotoInputRef.current?.click()}
                      className="press ring-focus flex min-h-16 w-full items-center gap-3.5 rounded-xl border border-dashed border-border-subtle bg-surface-container-low/40 px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary-fixed/25"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-container-lowest text-primary">
                        <Icon name="add_photo_alternate" size={22} />
                      </span>
                      <span className="text-label-md font-semibold text-text-primary">
                        เพิ่มรูปภาพ
                      </span>
                    </button>

                    {scannedReceiptFile && (
                      <button
                        type="button"
                        onClick={useScannedReceiptAsPhoto}
                        className="press ring-focus inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-container-lowest px-3 text-label-sm font-medium text-on-surface-variant transition-colors hover:border-primary/35 hover:text-primary md:min-h-8"
                      >
                        <Icon name="receipt_long" size={15} />
                        ใช้รูปใบเสร็จที่สแกนไว้เป็นรูปบิลแทน
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 border-t border-border-subtle/80 pt-4">
                <label
                  htmlFor="bill-note"
                  className="block text-label-lg font-medium text-text-primary"
                >
                  โน้ตเพิ่มเติม{" "}
                  <span className="font-normal text-text-muted">(ไม่บังคับ)</span>
                </label>
                <textarea
                  id="bill-note"
                  rows={2}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="เช่น จ่ายผ่านบัตรเครดิต ขอเงินคืนภายในวันศุกร์"
                  className="w-full resize-none rounded-xl border border-border-subtle bg-surface-container-lowest px-3.5 py-2.5 text-body-md text-text-primary placeholder:text-text-muted/65 transition-colors focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20"
                />
              </div>
            </section>

            <section className="space-y-3.5 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 md:p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-headline-sm text-text-primary">
                  วิธีหารบิล
                </h2>
                {splitMode === "itemized" && (
                  <div className="flex items-center gap-2">
                    <span className="text-label-md text-text-muted">
                      {items.length} รายการ
                    </span>
                    {items.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setItemsExpanded((prev) => !prev)}
                        className="press ring-focus rounded-full bg-surface-container-low px-2.5 py-1 text-label-sm font-semibold text-primary transition-colors hover:bg-primary-fixed"
                      >
                        {itemsExpanded ? "ย่อกรอบเลื่อน" : "ขยายทั้งหมด"}
                      </button>
                    )}
                  </div>
                )}
              </div>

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
                <div className="animate-fade-up space-y-4 pt-1">
                  {items.length === 0 ? (
                    <Field
                      label="ยอดรวมทั้งบิล"
                      htmlFor="bill-amount"
                      error={errors.amount}
                    >
                      <MoneyInput
                        id="bill-amount"
                        value={amount}
                        onChange={(value) => {
                          setAmount(value);
                          if (errors.amount)
                            setErrors((previous) => ({
                              ...previous,
                              amount: "",
                            }));
                        }}
                        placeholder="0.00"
                      />
                    </Field>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl bg-surface-container-low px-4 py-3">
                      <div>
                        <p className="text-label-sm text-text-muted">
                          ยอดจากรายการที่เพิ่มไว้
                        </p>
                        <p className="money text-headline-sm font-bold text-text-primary">
                          {thb(calculated.subtotal, {
                            decimals: calculated.subtotal % 1 !== 0,
                          })}
                        </p>
                      </div>
                      <span className="rounded-full bg-surface-container-lowest px-2.5 py-1 text-label-sm font-semibold text-primary">
                        {items.length} รายการ
                      </span>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-label-lg font-medium text-text-primary">
                        หารกับใคร
                      </p>
                      <span className="money text-label-md text-text-muted">
                        {participants.length} คน · คนละ{" "}
                        {perPerson > 0
                          ? thb(perPerson, { decimals: perPerson % 1 !== 0 })
                          : "฿0"}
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
                <div className="animate-fade-up space-y-3 pt-1">
                  <div className="divide-y divide-border-subtle">
                    {groupMembers.map((member) => (
                      <div
                        key={member.id}
                        className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <Avatar member={member} size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-label-lg font-semibold text-text-primary">
                            {member.name}
                          </p>
                          <p className="text-label-sm text-text-muted">
                            {member.id === paidById ? "ผู้สำรองจ่าย" : "ผู้ร่วมหาร"}
                          </p>
                        </div>
                        <div className="w-32 shrink-0">
                          <MoneyInput
                            value={exactValues[member.id] ?? ""}
                            onChange={(value) => {
                              setExactValues((previous) => ({
                                ...previous,
                                [member.id]: value,
                              }));
                              if (errors.exact)
                                setErrors((previous) => ({
                                  ...previous,
                                  exact: "",
                                }));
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
                  <div className="flex items-center justify-between rounded-xl bg-surface-container-low px-3.5 py-2.5">
                    <span className="text-label-md text-text-muted">
                      รวมยอดที่ระบุ
                    </span>
                    <span className="money text-title-md font-bold text-text-primary">
                      {thb(total, { decimals: total % 1 !== 0 })}
                    </span>
                  </div>
                </div>
              )}

              {splitMode === "itemized" && (
                <div className="animate-fade-up space-y-3.5 pt-1">
                  {items.length === 0 ? (
                    <div className="flex flex-col items-center rounded-xl border border-dashed border-border-subtle bg-surface-container-low/40 px-5 py-8 text-center">
                      <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-fixed text-primary">
                        <Icon name="playlist_add" size={22} />
                      </span>
                      <p className="mt-2.5 text-title-md font-semibold text-text-primary">
                        ยังไม่มีรายการในบิล
                      </p>
                      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                        <Button
                          size="sm"
                          onClick={openReceiptPicker}
                          disabled={scanning}
                          icon={<Icon name="photo_camera" size={17} />}
                        >
                          สแกนบิลด้วย AI
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={openAddItem}
                          icon={<Icon name="add" size={17} />}
                        >
                          เพิ่มรายการเอง
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={cn(
                        "divide-y divide-border-subtle rounded-xl border border-border-subtle",
                        items.length > 3 && !itemsExpanded
                          ? "thin-scrollbar max-h-[380px] overflow-y-auto overscroll-contain sm:max-h-[460px]"
                          : "overflow-hidden",
                      )}
                    >
                      {items.map((item) => {
                        const itemAmount = item.quantity * item.unitPrice;
                        const count = item.participantIds.length;
                        const perItem = count > 0 ? itemAmount / count : 0;
                        return (
                          <article
                            key={item.id}
                            className="space-y-2.5 bg-surface-container-lowest p-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <h3 className="truncate text-title-md font-semibold text-text-primary">
                                    {item.name}
                                  </h3>
                                  {item.quantity !== 1 && (
                                    <span className="shrink-0 rounded-md bg-surface-container-low px-1.5 py-0.5 text-label-sm font-semibold text-on-surface-variant">
                                      ×{item.quantity}
                                    </span>
                                  )}
                                </div>
                                <p className="money mt-0.5 text-label-sm text-text-muted">
                                  {count > 0
                                    ? `หาร ${count} คน · คนละ ${thb(perItem, { decimals: perItem % 1 !== 0 })}`
                                    : "ยังไม่ได้เลือกคนหาร"}
                                </p>
                              </div>

                              <div className="flex shrink-0 items-center gap-0.5">
                                <span className="money mr-1 text-title-md font-semibold text-text-primary">
                                  {thb(itemAmount, {
                                    decimals: itemAmount % 1 !== 0,
                                  })}
                                </span>
                                <button
                                  type="button"
                                  aria-label="แก้ไขรายการ"
                                  onClick={() => openEditItem(item)}
                                  className="press ring-focus grid h-11 w-11 place-items-center rounded-xl text-text-muted hover:bg-surface-container-low hover:text-text-primary md:h-9 md:w-9"
                                >
                                  <Icon name="edit" size={17} />
                                </button>
                                <button
                                  type="button"
                                  aria-label="ลบรายการ"
                                  onClick={() => removeItem(item)}
                                  className="press ring-focus grid h-11 w-11 place-items-center rounded-xl text-text-muted hover:bg-error-container hover:text-error md:h-9 md:w-9"
                                >
                                  <Icon name="delete" size={17} />
                                </button>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {groupMembers.map((member) => {
                                const selected = item.participantIds.includes(
                                  member.id,
                                );
                                return (
                                  <MemberChip
                                    key={member.id}
                                    member={member}
                                    selected={selected}
                                    onClick={() =>
                                      toggleItemMember(item.id, member.id)
                                    }
                                  />
                                );
                              })}
                              {count < groupMembers.length && (
                                <button
                                  type="button"
                                  onClick={() => selectAllItems(item.id)}
                                  className="press ring-focus inline-flex min-h-11 items-center rounded-full px-3 text-label-sm font-semibold text-primary hover:bg-primary-fixed md:min-h-9"
                                >
                                  ทั้งกลุ่ม
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={openAddItem}
                      className="press ring-focus flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-subtle text-label-lg font-medium text-on-surface-variant transition-colors hover:border-primary/40 hover:bg-primary-fixed/30 hover:text-primary"
                    >
                      <Icon name="add" size={19} />
                      เพิ่มรายการ
                    </button>
                  )}

                  {errors.items && (
                    <p className="text-label-md font-medium text-you-owe">
                      {errors.items}
                    </p>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Right column: Who Paid, VAT/Service, Live Summary (sticky on desktop) */}
          <div className="space-y-5 lg:sticky lg:top-20 lg:col-span-5">
            <section
              aria-label="ใครเป็นคนสำรองจ่าย"
              className="space-y-3 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 md:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-headline-sm text-text-primary">
                  ผู้สำรองจ่าย
                </h2>
                <span className="rounded-full bg-primary-fixed px-2.5 py-0.5 text-label-sm font-semibold text-primary">
                  {payerName}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {groupMembers.map((member) => {
                  const active = paidById === member.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPaidById(member.id)}
                      className={cn(
                        "press ring-focus inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-label-md font-medium transition-colors md:min-h-9 md:px-2.5",
                        active
                          ? "border-primary/40 bg-primary-fixed font-semibold text-primary"
                          : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:border-outline-variant hover:text-text-primary",
                      )}
                    >
                      <Avatar member={member} size="xs" />
                      <span className="max-w-[110px] truncate">
                        {member.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section
              className={cn(
                "space-y-3 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4 md:p-5",
                !taxAvailable && "opacity-75",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-title-md font-semibold text-text-primary">
                    VAT / Service Charge
                  </h2>
                  {!taxAvailable && (
                    <p className="mt-0.5 text-label-sm text-text-muted">
                      ใช้ได้เมื่อเพิ่มรายการย่อย
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={taxEnabled}
                  disabled={!taxAvailable}
                  onClick={() => setTaxEnabled((value) => !value)}
                  className={cn(
                    "relative h-7 w-12 shrink-0 rounded-full transition-colors",
                    taxEnabled
                      ? "bg-[#0d9488] dark:bg-[#14b8a6]"
                      : "bg-surface-container-high",
                    !taxAvailable && "cursor-not-allowed opacity-50",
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
                <div className="animate-fade-up grid grid-cols-2 gap-3 pt-1">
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
                      onChange={(event) =>
                        setServicePercent(event.target.value)
                      }
                    />
                  </Field>
                  <div className="col-span-2 flex items-center justify-between rounded-xl bg-surface-container-low px-3.5 py-2.5 text-label-sm">
                    <span className="text-text-muted">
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

            {/* Desktop Live Summary & Save CTA */}
            <section className="hidden space-y-4 rounded-2xl border border-border-subtle bg-surface-container-lowest p-5 lg:block">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-label-md font-medium text-text-muted">
                  ยอดรวมทั้งหมด
                </span>
                <span className="money text-headline-lg font-bold text-text-primary">
                  {thb(total, { decimals: total % 1 !== 0 })}
                </span>
              </div>

              {shareRows.length > 0 && (
                <div className="space-y-2 border-t border-border-subtle/80 pt-3">
                  <p className="text-label-sm font-medium text-text-muted">
                    ส่วนแบ่งแต่ละคน
                  </p>
                  <div className="space-y-1.5">
                    {shareRows.map(({ member, amount: share }) => (
                      <div
                        key={member.id}
                        className="flex items-center justify-between text-body-md"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Avatar member={member} size="xs" />
                          <span className="truncate text-on-surface-variant">
                            {member.name}
                          </span>
                        </span>
                        <span className="money font-semibold text-text-primary">
                          {thb(share, { decimals: share % 1 !== 0 })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <Button
                size="lg"
                fullWidth
                onClick={saveBill}
                disabled={submitting || scanning}
                loading={submitting}
                icon={<Icon name="check_circle" size={19} />}
              >
                {isEdit ? "บันทึกการแก้ไข" : "บันทึกบิล"}
              </Button>
            </section>
          </div>
        </div>
      </main>

      {/* Mobile Sticky Footer CTA */}
      <footer className="safe-bottom fixed inset-x-0 bottom-0 z-50 border-t border-border-subtle bg-surface-container-lowest/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <div className="flex min-w-0 flex-col">
            <span className="text-label-sm text-text-muted">รวมทั้งหมด</span>
            <span className="money text-headline-md font-bold leading-tight text-text-primary">
              {thb(total, { decimals: total % 1 !== 0 })}
            </span>
            {splitMode === "equal" && perPerson > 0 && (
              <span className="money text-label-sm text-text-muted">
                คนละ {thb(perPerson, { decimals: perPerson % 1 !== 0 })}
              </span>
            )}
          </div>
          <Button
            size="lg"
            onClick={saveBill}
            disabled={submitting || scanning}
            loading={submitting}
            className="min-w-[160px]"
            icon={<Icon name="check_circle" size={19} />}
          >
            {isEdit ? "บันทึกการแก้ไข" : "บันทึกบิล"}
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

      {receiptPreviewOpen && receiptPreviewUrl && (
        <Modal
          open
          onClose={() => setReceiptPreviewOpen(false)}
          centered
          size="md"
          eyebrow="ใบเสร็จที่สแกน"
          title={title || "รูปใบเสร็จ"}
          description="ใช้เทียบรายการและราคากับข้อมูลที่ AI แยกออกมา"
          footer={
            <div className="flex gap-2.5">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setReceiptPreviewOpen(false);
                  openReceiptPicker();
                }}
                icon={<Icon name="photo_camera" size={18} />}
              >
                สแกนบิลใหม่
              </Button>
              <Button fullWidth onClick={() => setReceiptPreviewOpen(false)}>
                ปิด
              </Button>
            </div>
          }
        >
          <div className="grid place-items-center overflow-hidden rounded-xl bg-surface-container-low p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={receiptPreviewUrl}
              alt="รูปใบเสร็จที่สแกน"
              className="max-h-[65vh] w-auto max-w-full rounded-lg object-contain"
            />
          </div>
        </Modal>
      )}

      {billPhotoOpen && billPhotoUrl && (
        <Modal
          open
          onClose={() => setBillPhotoOpen(false)}
          centered
          size="md"
          eyebrow="รูปเหตุการณ์"
          title={title || "รูปเหตุการณ์ประกอบบิล"}
          description="รูปนี้จะแสดงให้เพื่อนในกลุ่มดูร่วมกันในหน้าบิล"
          footer={
            <div className="flex gap-2.5">
              <Button
                variant="secondary"
                fullWidth
                onClick={() => {
                  setBillPhotoOpen(false);
                  billPhotoInputRef.current?.click();
                }}
                icon={<Icon name="add_photo_alternate" size={18} />}
              >
                เปลี่ยนรูป
              </Button>
              <Button fullWidth onClick={() => setBillPhotoOpen(false)}>
                ปิด
              </Button>
            </div>
          }
        >
          <div className="grid place-items-center overflow-hidden rounded-xl bg-surface-container-low p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={billPhotoUrl}
              alt="รูปเหตุการณ์ประกอบบิล"
              className="max-h-[65vh] w-auto max-w-full rounded-lg object-contain"
            />
          </div>
        </Modal>
      )}
    </div>
  );
}

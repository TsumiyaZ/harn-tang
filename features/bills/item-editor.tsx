"use client";

import { useState } from "react";
import type { BillItem, Member } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { MemberChip } from "@/components/ui/member-chip";
import { Modal } from "@/components/ui/modal";
import { Icon } from "@/components/ui/icon";
import { thb } from "@/lib/utils";

interface ItemEditorProps {
  open: boolean;
  onClose: () => void;
  onSave: (item: BillItem) => void;
  members: Member[];
  initial?: BillItem | null;
  suggestedParticipants: string[];
}

export function ItemEditor({
  open,
  onClose,
  onSave,
  members,
  initial,
  suggestedParticipants,
}: ItemEditorProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [quantity, setQuantity] = useState(String(initial?.quantity ?? 1));
  const [unitPrice, setUnitPrice] = useState(
    initial ? String(initial.unitPrice) : "",
  );
  const [participantIds, setParticipantIds] = useState<string[]>(
    initial ? [...initial.participantIds] : [...suggestedParticipants],
  );
  const [error, setError] = useState("");

  const amount = Math.max(0, Number(quantity) || 0) * Math.max(0, Number(unitPrice) || 0);

  function toggle(id: string) {
    setParticipantIds((previous) =>
      previous.includes(id)
        ? previous.filter((value) => value !== id)
        : [...previous, id],
    );
  }

  function submit() {
    if (!name.trim()) {
      setError("ใส่ชื่อรายการก่อนนะ");
      return;
    }
    if (!(Number(unitPrice) > 0)) {
      setError("ใส่ราคาต่อหน่วยมากกว่า 0");
      return;
    }
    if (participantIds.length === 0) {
      setError("เลือกอย่างน้อย 1 คนที่ร่วมหารรายการนี้");
      return;
    }
    onSave({
      id: initial?.id ?? `item-${Date.now().toString(36)}`,
      name: name.trim(),
      quantity: Math.max(1, Number(quantity) || 1),
      unitPrice: Number(unitPrice),
      participantIds,
    });
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={initial ? "แก้ไขรายการ" : "เพิ่มรายการ"}
      title={initial ? "แก้ไขรายการในบิล" : "เพิ่มรายการใหม่"}
      description="ระบุชื่อ ราคา และเลือกว่าใครร่วมหารรายการนี้"
      size="md"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" fullWidth onClick={onClose}>
            ยกเลิก
          </Button>
          <Button
            fullWidth
            onClick={submit}
            icon={<Icon name="check" size={18} />}
          >
            บันทึกรายการ
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <Field label="ชื่อรายการ" htmlFor="item-name">
          <TextInput
            id="item-name"
            autoFocus
            placeholder="เช่น หมูสามชั้นสไลด์"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError("");
            }}
          />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="จำนวน" htmlFor="item-quantity">
            <TextInput
              id="item-quantity"
              type="number"
              inputMode="numeric"
              min={1}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
          </Field>
          <Field label="ราคาต่อหน่วย" htmlFor="item-price">
            <div className="relative">
              <TextInput
                id="item-price"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                placeholder="0.00"
                value={unitPrice}
                onChange={(event) => setUnitPrice(event.target.value)}
                className="money pr-12"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-label-md text-on-surface-variant">
                บาท
              </span>
            </div>
          </Field>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary-fixed/40 px-3.5 py-2.5">
          <span className="text-label-md font-medium text-on-surface-variant">
            ราคารวมรายการนี้
          </span>
          <span className="money text-title-md font-bold text-primary">
            {thb(amount, { decimals: amount % 1 !== 0 })}
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-label-lg font-semibold text-text-primary">
              ใครร่วมหารรายการนี้
            </p>
            <span className="text-label-md text-text-muted">
              {participantIds.length} คน · คนละ{" "}
              {participantIds.length > 0
                ? thb(amount / participantIds.length, {
                    decimals: (amount / participantIds.length) % 1 !== 0,
                  })
                : "฿0"}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {members.map((member) => (
              <MemberChip
                key={member.id}
                member={member}
                selected={participantIds.includes(member.id)}
                onClick={() => toggle(member.id)}
              />
            ))}
          </div>
          {error && (
            <p className="text-label-md font-medium text-you-owe">{error}</p>
          )}
        </div>
      </div>
    </Modal>
  );
}

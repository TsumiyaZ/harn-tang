"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const emojiOptions = ["🏔️", "🍖", "🏠", "🎉", "✈️", "🍻", "🎓", "🚗", "🏖️", "🍜"];

export function CreateGroupDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const { members, currentUserId, createGroup } = useApp();

  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🎉");
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");

  const candidates = members.filter((member) => member.id !== currentUserId);

  function reset() {
    setName("");
    setEmoji("🎉");
    setSelected([]);
    setError("");
  }

  function close() {
    reset();
    onClose();
  }

  function toggleMember(id: string) {
    setSelected((previous) =>
      previous.includes(id)
        ? previous.filter((value) => value !== id)
        : [...previous, id],
    );
  }

  function submit() {
    if (!name.trim()) {
      setError("ตั้งชื่อกลุ่มก่อนนะ");
      return;
    }
    const id = createGroup({ name, emoji, memberIds: selected });
    toast(`สร้างกลุ่ม "${name.trim()}" แล้ว`, "success");
    close();
    router.push(`/groups/${id}`);
  }

  return (
    <Modal
      open={open}
      onClose={close}
      eyebrow="กลุ่มใหม่"
      title="สร้างกลุ่มหารตังค์"
      description="ตั้งชื่อกลุ่ม เลือกอิโมจิ แล้วชวนเพื่อนเข้าร่วมได้ทันที"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" fullWidth onClick={close}>
            ยกเลิก
          </Button>
          <Button
            fullWidth
            onClick={submit}
            icon={<Icon name="group_add" size={19} />}
          >
            สร้างกลุ่ม
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <Field label="ชื่อกลุ่ม" htmlFor="group-name" error={error}>
          <TextInput
            id="group-name"
            placeholder="เช่น ตี้ชาบูวันศุกร์"
            value={name}
            autoFocus
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") submit();
            }}
          />
        </Field>

        <div className="space-y-2">
          <p className="text-label-lg font-semibold text-text-primary">
            อิโมจิประจำกลุ่ม
          </p>
          <div className="grid grid-cols-5 gap-2">
            {emojiOptions.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setEmoji(option)}
                aria-label={`เลือก ${option}`}
                className={cn(
                  "press grid h-12 place-items-center rounded-xl border text-xl transition-all",
                  emoji === option
                    ? "border-primary-container bg-primary-fixed shadow-sm"
                    : "border-border-subtle bg-surface-container-lowest hover:bg-surface-card",
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-label-lg font-semibold text-text-primary">
              ชวนเพื่อนเข้ากลุ่ม
            </p>
            <span className="text-label-md text-text-muted">
              เลือกแล้ว {selected.length} คน
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {candidates.map((member) => {
              const active = selected.includes(member.id);
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => toggleMember(member.id)}
                  className={cn(
                    "press flex items-center gap-2 rounded-xl border p-2 text-left transition-all",
                    active
                      ? "border-primary-container bg-primary-fixed/70"
                      : "border-border-subtle bg-surface-container-lowest hover:bg-surface-card",
                  )}
                >
                  <Avatar member={member} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-label-md font-semibold text-text-primary">
                    {member.name}
                  </span>
                  <Icon
                    name={active ? "check_circle" : "add_circle"}
                    size={18}
                    filled={active}
                    className={active ? "text-primary" : "text-outline"}
                  />
                </button>
              );
            })}
          </div>
          <p className="text-label-md text-text-muted">
            หลังสร้างกลุ่มแล้ว ยังคัดลอกลิงก์/รหัสกลุ่มไปชวนเพิ่มได้อีก
          </p>
        </div>
      </div>
    </Modal>
  );
}

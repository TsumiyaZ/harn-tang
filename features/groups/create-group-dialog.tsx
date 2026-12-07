"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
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
  const { createGroup } = useApp();

  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🎉");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function reset() {
    setName("");
    setEmoji("🎉");
    setError("");
    setSubmitting(false);
  }

  function close() {
    reset();
    onClose();
  }

  async function submit() {
    if (submitting) return;
    if (!name.trim()) {
      setError("ตั้งชื่อกลุ่มก่อนนะ");
      return;
    }

    setSubmitting(true);
    try {
      const id = await createGroup({ name: name.trim(), emoji });
      toast(`สร้างกลุ่ม "${name.trim()}" แล้ว`, "success");
      close();
      router.push(`/groups/${id}`);
    } catch {
      toast("สร้างกลุ่มไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", "error");
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      eyebrow="กลุ่มใหม่"
      title="สร้างกลุ่มหารตังค์"
      description="ตั้งชื่อกลุ่มและเลือกอิโมจิ แล้วคัดลอกลิงก์เชิญให้เพื่อนเข้าร่วมได้ทันที"
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" fullWidth onClick={close} disabled={submitting}>
            ยกเลิก
          </Button>
          <Button
            fullWidth
            onClick={submit}
            loading={submitting}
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

        <div className="flex items-start gap-2 rounded-xl bg-surface-card px-3.5 py-3 text-label-md text-on-surface-variant">
          <Icon name="info" size={16} className="mt-0.5 shrink-0 text-primary" />
          <p>
            หลังสร้างกลุ่ม ระบบจะออกทั้งลิงก์เชิญและรหัสกลุ่มให้อัตโนมัติ
            เพื่อนที่เข้าสู่ระบบด้วย Google จะกดเข้าร่วมได้ทันที
          </p>
        </div>
      </div>
    </Modal>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";

export function JoinGroupDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const { joinGroup } = useApp();

  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function close() {
    setValue("");
    setError("");
    setSubmitting(false);
    onClose();
  }

  async function submit() {
    if (submitting) return;
    if (!value.trim()) {
      setError("กรอกรหัสกลุ่มหรือลิงก์เชิญก่อนนะ");
      return;
    }

    setSubmitting(true);
    try {
      const groupId = await joinGroup(value);
      if (!groupId) {
        setError("ไม่พบกลุ่มจากรหัสนี้ ลองตรวจสอบอีกครั้ง");
        return;
      }
      toast("เข้าร่วมกลุ่มแล้ว", "success");
      close();
      router.push(`/groups/${groupId}`);
    } catch {
      setError("เข้าร่วมกลุ่มไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      eyebrow="เข้าร่วมกลุ่ม"
      title="เข้าร่วมด้วยรหัสหรือลิงก์เชิญ"
      description="วางลิงก์เชิญหรือกรอกรหัส 6 ตัวอักษรที่เพื่อนส่งให้"
      size="sm"
      footer={
        <div className="flex gap-2.5">
          <Button
            variant="secondary"
            fullWidth
            onClick={close}
            disabled={submitting}
          >
            ยกเลิก
          </Button>
          <Button
            fullWidth
            onClick={submit}
            loading={submitting}
            icon={<Icon name="login" size={18} />}
          >
            เข้าร่วมกลุ่ม
          </Button>
        </div>
      }
    >
      <Field
        label="รหัสกลุ่ม หรือลิงก์เชิญ"
        htmlFor="invite-code"
        error={error}
        hint="ตัวอย่าง: ABCDEF หรือ https://.../join/ABCDEF"
      >
        <TextInput
          id="invite-code"
          placeholder="ABCDEF"
          value={value}
          autoFocus
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") submit();
          }}
          className="money uppercase tracking-[0.16em]"
        />
      </Field>
    </Modal>
  );
}

"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { GroupAvatar } from "@/components/ui/group-avatar";
import { Modal } from "@/components/ui/modal";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { IMAGE_UPLOAD_MAX_BYTES, uploadMediaFile } from "@/lib/image-upload";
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
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🎉");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function clearImage() {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
    setImageFile(null);
    setImagePreview(null);
  }

  function reset() {
    setName("");
    setEmoji("🎉");
    clearImage();
    setError("");
    setSubmitting(false);
  }

  function close() {
    reset();
    onClose();
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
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

    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    const nextUrl = URL.createObjectURL(file);
    previewRef.current = nextUrl;
    setImageFile(file);
    setImagePreview(nextUrl);
  }

  async function submit() {
    if (submitting) return;
    if (!name.trim()) {
      setError("ตั้งชื่อกลุ่มก่อนนะ");
      return;
    }

    setSubmitting(true);
    try {
      let imageUrl: string | undefined;
      if (imageFile) {
        imageUrl = await uploadMediaFile(imageFile, "groups");
      }

      const id = await createGroup({
        name: name.trim(),
        emoji,
        imageUrl,
      });
      toast(`สร้างกลุ่ม "${name.trim()}" แล้ว`, "success");
      close();
      router.push(`/groups/${id}`);
    } catch (uploadError) {
      const msg =
        uploadError instanceof Error && uploadError.message === "file_too_large"
          ? "รูปกลุ่มใหญ่เกิน 5 MB กรุณาเลือกรูปที่เล็กลง"
          : "สร้างกลุ่มไม่สำเร็จ กรุณาลองใหม่อีกครั้ง";
      toast(msg, "error");
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      eyebrow="กลุ่มใหม่"
      title="สร้างกลุ่มหารตังค์"
      description="ตั้งชื่อกลุ่มและเลือกรูปภาพหรืออิโมจิ ระบบจะออกลิงก์เชิญให้ทันที"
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
            icon={<Icon name="group_add" size={18} />}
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

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-label-lg font-medium text-text-primary">
              รูปภาพหรืออิโมจิประจำกลุ่ม
            </p>
            {imagePreview && (
              <button
                type="button"
                onClick={clearImage}
                className="press rounded-lg px-2 py-1 text-label-sm font-semibold text-you-owe hover:bg-you-owe/10"
              >
                ลบรูป
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={handleImageChange}
          />

          <div className="flex items-center gap-3.5 rounded-xl border border-border-subtle bg-surface-container-low/50 p-3">
            <GroupAvatar
              emoji={emoji}
              imageUrl={imagePreview ?? undefined}
              name={name || "กลุ่มใหม่"}
              size="xl"
              className="bg-surface-container-lowest"
            />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                icon={<Icon name="add_photo_alternate" size={17} className="text-primary" />}
              >
                {imagePreview ? "เปลี่ยนรูปกลุ่ม" : "อัปโหลดรูปกลุ่ม"}
              </Button>
              <p className="text-label-sm text-text-muted">
                {imagePreview
                  ? "กำลังใช้รูปภาพที่เลือก · กดอิโมจิด้านล่างเพื่อสลับกลับ"
                  : "PNG, JPG, WEBP หรือเลือกอิโมจิด้านล่าง"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {emojiOptions.map((option) => {
              const selected = !imagePreview && emoji === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    clearImage();
                    setEmoji(option);
                  }}
                  aria-label={`เลือก ${option}`}
                  aria-pressed={selected}
                  className={cn(
                    "press ring-focus grid h-12 place-items-center rounded-xl border text-xl transition-colors",
                    selected
                      ? "border-primary bg-primary-fixed"
                      : "border-border-subtle bg-surface-container-lowest hover:bg-surface-container-low",
                    imagePreview && "opacity-65 hover:opacity-100",
                  )}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Modal>
  );
}

"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { GroupAvatar } from "@/components/ui/group-avatar";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { IMAGE_UPLOAD_MAX_BYTES, uploadMediaFile } from "@/lib/image-upload";
import type { Group } from "@/lib/types";
import { cn } from "@/lib/utils";

const emojiOptions = ["🏔️", "🍖", "🏠", "🎉", "✈️", "🍻", "🎓", "🚗", "🏖️", "🍜"];

export function GroupSettingsDialog({
  open,
  onClose,
  group,
}: {
  open: boolean;
  onClose: () => void;
  group: Group;
}) {
  const router = useRouter();
  const toast = useToast();
  const { updateGroup, leaveGroup } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(group.name);
  const [emoji, setEmoji] = useState(group.emoji);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(
    group.imageUrl ?? null,
  );
  const previewRef = useRef<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const isLastMember = group.memberIds.length <= 1;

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

  function handleClose() {
    if (saving || leaving) return;
    setConfirmLeave(false);
    setError("");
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

  async function handleSave() {
    if (saving || leaving) return;
    const trimmed = name.trim();
    if (!trimmed) {
      setError("ตั้งชื่อกลุ่มก่อนนะ");
      return;
    }

    setSaving(true);
    try {
      let imageUrl: string | null = imagePreview;
      if (imageFile) {
        imageUrl = await uploadMediaFile(imageFile, "groups");
      }

      await updateGroup(group.id, {
        name: trimmed,
        emoji,
        imageUrl,
      });
      toast("บันทึกข้อมูลกลุ่มแล้ว", "success");
      onClose();
    } catch (saveError) {
      const msg =
        saveError instanceof Error && saveError.message === "file_too_large"
          ? "รูปกลุ่มใหญ่เกิน 5 MB กรุณาเลือกรูปที่เล็กลง"
          : "บันทึกข้อมูลกลุ่มไม่สำเร็จ กรุณาลองใหม่";
      toast(msg, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleLeave() {
    if (leaving || saving) return;
    setLeaving(true);
    try {
      const result = await leaveGroup(group.id);
      toast(
        result.groupDeleted
          ? `ลบกลุ่ม "${group.name}" แล้ว`
          : `ออกจากกลุ่ม "${group.name}" แล้ว`,
        "success",
      );
      onClose();
      router.replace("/groups");
    } catch (leaveError) {
      const code = leaveError instanceof Error ? leaveError.message : "";
      if (code === "unsettled_group_debts") {
        toast("ยังมีบิลค้างชำระในกลุ่มนี้ เคลียร์ยอดก่อนออกจากกลุ่ม", "error");
      } else {
        toast("ออกจากกลุ่มไม่สำเร็จ กรุณาลองใหม่", "error");
      }
      setLeaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="ตั้งค่ากลุ่ม"
      size="sm"
      footer={
        <div className="flex gap-2.5">
          <Button
            variant="secondary"
            fullWidth
            onClick={handleClose}
            disabled={saving || leaving}
          >
            ยกเลิก
          </Button>
          <Button
            fullWidth
            onClick={handleSave}
            loading={saving}
            disabled={leaving}
            icon={<Icon name="check" size={18} />}
          >
            บันทึก
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        <Field label="ชื่อกลุ่ม" htmlFor="edit-group-name" error={error}>
          <TextInput
            id="edit-group-name"
            placeholder="ชื่อกลุ่ม"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (error) setError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") handleSave();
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
              name={name || group.name}
              size="xl"
              className="bg-surface-container-lowest"
            />
            <div className="min-w-0 flex-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                icon={
                  <Icon
                    name="add_photo_alternate"
                    size={17}
                    className="text-primary"
                  />
                }
              >
                {imagePreview ? "เปลี่ยนรูปกลุ่ม" : "อัปโหลดรูปกลุ่ม"}
              </Button>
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

        <div className="border-t border-border-subtle pt-4">
          {!confirmLeave ? (
            <Button
              type="button"
              variant="danger"
              fullWidth
              disabled={saving}
              onClick={() => setConfirmLeave(true)}
              icon={<Icon name="logout" size={18} />}
            >
              {isLastMember ? "ออกจากกลุ่มและลบกลุ่ม" : "ออกจากกลุ่ม"}
            </Button>
          ) : (
            <div className="animate-fade-up space-y-3 rounded-xl border border-you-owe/25 bg-you-owe/8 p-3.5">
              <p className="text-body-md font-medium text-text-primary">
                {isLastMember
                  ? "คุณเป็นสมาชิกคนสุดท้าย การออกจะลบกลุ่มนี้"
                  : `ออกจากกลุ่ม "${group.name}"?`}
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  fullWidth
                  disabled={leaving}
                  onClick={() => setConfirmLeave(false)}
                >
                  ยกเลิก
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  fullWidth
                  loading={leaving}
                  onClick={handleLeave}
                  icon={<Icon name="logout" size={17} />}
                >
                  ยืนยันออก
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

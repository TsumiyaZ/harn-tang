"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

export function LogoutConfirmModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [loggingOut, setLoggingOut] = useState(false);

  async function confirmLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors and still navigate to the login screen.
    }
    toast("ออกจากระบบแล้ว", "info");
    onClose();
    router.push("/");
    router.refresh();
  }

  return (
    <Modal
      open={open}
      onClose={() => {
        if (!loggingOut) onClose();
      }}
      centered
      size="xs"
    >
      <div className="flex flex-col items-center text-center">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-you-owe/12 text-you-owe">
          <Icon name="logout" size={22} />
        </span>
        <h2 className="mt-3 text-headline-sm font-bold text-text-primary">
          ออกจากระบบ?
        </h2>
        <p className="mt-1 text-body-md text-text-muted">
          ต้องการออกจากระบบบัญชีของคุณใช่ไหม
        </p>

        <div className="mt-5 grid w-full grid-cols-2 gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            fullWidth
            disabled={loggingOut}
            onClick={onClose}
          >
            ยกเลิก
          </Button>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void confirmLogout()}
            className="press ring-focus inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#dc2626] px-3.5 text-label-md font-semibold text-white transition-colors hover:bg-[#b91c1c] disabled:pointer-events-none disabled:opacity-50 md:h-9 md:min-h-9 dark:bg-[#ef4444] dark:hover:bg-[#dc2626]"
          >
            {loggingOut && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/70 border-t-transparent" />
            )}
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}

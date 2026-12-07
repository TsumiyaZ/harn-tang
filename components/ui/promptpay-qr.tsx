"use client";

import { QRCodeSVG } from "qrcode.react";
import { cn } from "@/lib/utils";

/**
 * Renders a scannable PromptPay QR code from an EMVCo payload.
 * Build the payload with `buildPromptPayPayload` in `lib/promptpay.ts`.
 */
export function PromptPayQr({
  payload,
  className,
  label = "PromptPay QR",
}: {
  payload: string;
  className?: string;
  label?: string;
}) {
  return (
    <div
      className={cn(
        "grid place-items-center rounded-2xl border border-border-subtle bg-white p-3 shadow-soft",
        className,
      )}
    >
      <QRCodeSVG
        value={payload}
        size={176}
        level="M"
        marginSize={0}
        bgColor="#ffffff"
        fgColor="#0f172a"
        title={label}
        className="h-full w-full"
      />
    </div>
  );
}

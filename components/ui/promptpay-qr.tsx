"use client";

import type { Ref } from "react";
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
  size = 176,
  svgRef,
}: {
  payload: string;
  className?: string;
  label?: string;
  size?: number;
  svgRef?: Ref<SVGSVGElement>;
}) {
  return (
    <div
      className={cn(
        "grid place-items-center rounded-2xl border border-border-subtle bg-white p-3 shadow-soft",
        className,
      )}
    >
      <QRCodeSVG
        ref={svgRef}
        value={payload}
        size={size}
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

/**
 * Export a rendered PromptPay QR SVG to a crisp PNG card with a generous white
 * quiet zone so Thai banking apps can scan it reliably from the photo library.
 */
export async function downloadPromptPayQrPng({
  svg,
  filename,
  recipientName,
  promptPayDisplay,
  amountLabel,
}: {
  svg: SVGSVGElement;
  filename: string;
  recipientName?: string;
  promptPayDisplay?: string;
  amountLabel?: string;
}): Promise<void> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  if (!clone.getAttribute("xmlns")) {
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  }
  clone.setAttribute("width", "480");
  clone.setAttribute("height", "480");

  const markup = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("qr_image_load_failed"));
      img.src = svgUrl;
    });

    const width = 720;
    const headerHeight = 112;
    const qrSize = 460;
    const qrY = headerHeight + 56;
    const footerLines = [recipientName, promptPayDisplay, amountLabel].filter(
      Boolean,
    );
    const height = qrY + qrSize + 56 + (footerLines.length > 0 ? 150 : 32);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas_unavailable");

    // Solid white card background (provides wide quiet zone around the QR)
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    // Header band (PromptPay navy)
    ctx.fillStyle = "#113566";
    ctx.fillRect(0, 0, width, headerHeight);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 30px system-ui, -apple-system, sans-serif";
    ctx.fillText("THAI QR PAYMENT", width / 2, 46);
    ctx.fillStyle = "#93c5fd";
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    ctx.fillText("PromptPay · Harn-Tang", width / 2, 82);

    // Crisp QR image centered with wide white quiet zone
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, (width - qrSize) / 2, qrY, qrSize, qrSize);

    // Footer details (recipient, PromptPay ID, amount)
    let cursorY = qrY + qrSize + 52;
    if (amountLabel) {
      ctx.fillStyle = "#1d4ed8";
      ctx.font = "700 44px system-ui, -apple-system, sans-serif";
      ctx.fillText(amountLabel, width / 2, cursorY);
      cursorY += 48;
    }
    if (recipientName) {
      ctx.fillStyle = "#0f172a";
      ctx.font = "600 26px system-ui, -apple-system, sans-serif";
      ctx.fillText(recipientName, width / 2, cursorY);
      cursorY += 36;
    }
    if (promptPayDisplay) {
      ctx.fillStyle = "#64748b";
      ctx.font = "500 22px system-ui, -apple-system, sans-serif";
      ctx.fillText(`PromptPay: ${promptPayDisplay}`, width / 2, cursorY);
    }

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!pngBlob) throw new Error("png_export_failed");

    const href = URL.createObjectURL(pngBlob);
    const link = document.createElement("a");
    link.href = href;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(href);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

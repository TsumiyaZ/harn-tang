import jsQR from "jsqr";
import { parsePromptPayPayload, type ScannedPromptPay } from "@/lib/promptpay";

export interface QrDecodeResult {
  raw: string;
  promptPay: ScannedPromptPay | null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image_load_failed"));
    image.src = src;
  });
}

/**
 * Decode a QR image in the browser with jsQR and, when it is a PromptPay QR,
 * pull the receiving account out of the EMVCo payload.
 */
export async function decodeQrImage(
  dataUrl: string,
  maxSide = 1400,
): Promise<QrDecodeResult | null> {
  const image = await loadImage(dataUrl);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  if (!sourceWidth || !sourceHeight) return null;

  const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;

  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height);

  const code =
    jsQR(pixels.data, width, height, { inversionAttempts: "attemptBoth" }) ??
    jsQR(pixels.data, width, height, { inversionAttempts: "onlyInvert" });

  if (!code?.data) return null;

  return {
    raw: code.data,
    promptPay: parsePromptPayPayload(code.data),
  };
}

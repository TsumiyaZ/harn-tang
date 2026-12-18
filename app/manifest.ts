import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "หารตังค์ (Harn-Tang)",
    short_name: "หารตังค์",
    description:
      "สร้างกลุ่ม ถ่ายรูปบิลให้ AI แยกรายการ หารค่าใช้จ่าย และเคลียร์ยอดด้วย PromptPay QR + ตรวจสลิปอัตโนมัติ",
    start_url: "/groups",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fafc",
    theme_color: "#0d9488",
    lang: "th",
    categories: ["finance", "utilities", "lifestyle"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "กลุ่มของฉัน",
        short_name: "กลุ่ม",
        url: "/groups",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "ยอดหนี้และการเคลียร์ยอด",
        short_name: "ยอดหนี้",
        url: "/debts",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "ประวัติค่าใช้จ่าย",
        short_name: "ประวัติ",
        url: "/history",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  };
}

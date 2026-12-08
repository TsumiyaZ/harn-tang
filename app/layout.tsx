import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/components/providers/app-provider";
import { SnowfallOverlay } from "@/components/effects/snowfall";
import { ToastProvider } from "@/components/ui/toast";
import { themeInitScript } from "@/lib/theme";

export const metadata: Metadata = {
  title: {
    default: "หารตังค์ (Harn-Tang) — หารบิลกับเพื่อนจบในไม่กี่แตะ",
    template: "%s · หารตังค์",
  },
  description:
    "สร้างกลุ่ม ถ่ายรูปบิลให้ AI แยกรายการ หารค่าใช้จ่าย และติดตามยอดหนี้กับเพื่อนได้ในที่เดียว",
  applicationName: "Harn-Tang",
  keywords: ["หารตังค์", "หารบิล", "split bill", "PromptPay", "แชร์ค่าใช้จ่าย"],
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f8f9ff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+Thai:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-surface text-text-primary antialiased">
        <AppProvider>
          <ToastProvider>{children}</ToastProvider>
        </AppProvider>
        <SnowfallOverlay />
      </body>
    </html>
  );
}

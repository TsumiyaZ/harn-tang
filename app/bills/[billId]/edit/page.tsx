"use client";

import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { EditBillPage } from "@/features/bills/add-bill-page";

export default function Page({
  params,
}: {
  params: Promise<{ billId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="กำลังโหลดข้อมูลบิล..." />}>
      <EditBillPage params={params} />
    </Suspense>
  );
}

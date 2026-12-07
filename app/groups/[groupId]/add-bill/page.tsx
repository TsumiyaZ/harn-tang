"use client";

import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { AddBillPage } from "@/features/bills/add-bill-page";

export default function Page({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="กำลังเตรียมฟอร์มเพิ่มบิล..." />}>
      <AddBillPage params={params} />
    </Suspense>
  );
}

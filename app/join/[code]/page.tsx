"use client";

import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { JoinPage } from "@/features/groups/join-page";

export default function Page({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="กำลังตรวจสอบคำเชิญ..." />}>
      <JoinPage params={params} />
    </Suspense>
  );
}

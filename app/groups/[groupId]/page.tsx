"use client";

import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { GroupPage } from "@/features/groups/group-page";

export default function Page({
  params,
}: {
  params: Promise<{ groupId: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton label="กำลังเปิดกลุ่ม..." />}>
      <GroupPage params={params} />
    </Suspense>
  );
}

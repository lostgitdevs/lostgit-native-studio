"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";

const CodeWorkspace = dynamic(() => import("@/components/studio/code-workspace"), {
  ssr: false,
  loading: () => (
    <div className="flex-1 p-6 space-y-4">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-[520px] w-full rounded-2xl" />
    </div>
  ),
});

export default function StudioCodePage() {
  const params = useParams<{ projectId: string }>();
  return <CodeWorkspace projectId={params?.projectId ?? ""} />;
}

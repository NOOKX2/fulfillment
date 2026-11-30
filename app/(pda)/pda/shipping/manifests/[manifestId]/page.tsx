import { Suspense } from "react";
import { PdaManifestDetail } from "@/components/features/pda/PdaManifest";
import { Skeleton } from "@/components/ui/Card";

export default function PdaManifestDetailPage({
  params,
}: {
  params: Promise<{ manifestId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      {params.then(({ manifestId }) => (
        <PdaManifestDetail manifestId={manifestId} />
      ))}
    </Suspense>
  );
}

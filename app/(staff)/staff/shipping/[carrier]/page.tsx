import { Suspense } from "react";
import { PdaShippingLane } from "@/components/features/pda/PdaShipping";
import { Skeleton } from "@/components/ui/Card";

export default function PdaShippingCarrierPage({
  params,
}: {
  params: Promise<{ carrier: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      {params.then(({ carrier }) => (
        <PdaShippingLane carrier={carrier} />
      ))}
    </Suspense>
  );
}

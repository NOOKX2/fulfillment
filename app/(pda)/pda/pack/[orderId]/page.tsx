import { Suspense } from "react";
import { PdaPackOrder } from "@/components/features/pda/PdaPack";
import { Skeleton } from "@/components/ui/Card";

export default function PdaPackOrderPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      {params.then(({ orderId }) => (
        <PdaPackOrder orderId={orderId} />
      ))}
    </Suspense>
  );
}

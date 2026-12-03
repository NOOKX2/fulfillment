"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ReturnFlow } from "@/components/features/returns/ReturnFlow";
import { ScanInput } from "@/components/scan/ScanInput";
import { ScanSimulator } from "@/components/scan/ScanSimulator";
import { StatusPill } from "@/components/ui/Badge";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";

export function PdaReturnList() {
  const { tr } = useT();
  const router = useRouter();
  const data = useWms((s) => s.data);
  const open = data.returns.filter((r) => r.status !== "completed" && r.status !== "rejected");
  const intake = (raw: string) => {
    const res = actions.returnIntake({ raw });
    if (res.ok) router.push(`/staff/returns/${res.data.returnId}`);
  };
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">{tr("รับคืนสินค้า", "Returns")}</h1>
      <ScanInput pda onScan={intake} label={tr("สแกน RMA / ใบปะหน้าเดิม", "Scan RMA / original AWB")} />
      <ScanSimulator
        dark
        chips={[
          ...data.returns
            .filter((r) => r.status === "expected")
            .slice(0, 4)
            .map((r) => ({ label: `RMA ${r.rmaNo}`, value: r.rmaNo })),
          { label: tr("RMA ที่ไม่มีในระบบ", "Unknown RMA"), value: "RMA-999999", wrong: true },
        ]}
        onScan={intake}
      />
      {open.length === 0 ? <p className="text-muted">{tr("ไม่มีรายการคืนค้าง", "No open returns")}</p> : null}
      <ul className="divide-y-2 divide-silver-metal/40 border-y-2 border-silver-metal/40">
        {open.map((r) => (
          <li key={r.id}>
            <Link href={`/staff/returns/${r.id}`} className="block min-h-14 border-l-8 border-gold py-3.5 pl-3.5 pr-1 hover:bg-white/5">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="font-mono text-lg font-bold text-ink">{r.rmaNo}</span>
                <StatusPill status={r.status} />
              </div>
              <div className="text-sm text-muted">{data.orders.find((o) => o.id === r.orderId)?.channelOrderNo}</div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PdaReturn({ returnId }: { returnId: string }) {
  const { tr } = useT();
  const exists = useWms((s) => s.data.returns.some((r) => r.id === returnId));
  if (!exists) return <p>{tr("ไม่พบรายการคืน", "Return not found")}</p>;
  return (
    <div>
      <Link href="/staff/returns" className="mb-2 inline-block text-sm text-gold-deep underline underline-offset-2">
        ← {tr("รายการคืน", "Returns")}
      </Link>
      <ReturnFlow returnId={returnId} pda />
    </div>
  );
}

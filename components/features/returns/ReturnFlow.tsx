"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { useT } from "@/lib/i18n/useT";
import { actions } from "@/lib/store/actions";
import { useWms } from "@/lib/store/store";
import { CountCard } from "./parts/CountCard";
import { IntakeCard } from "./parts/IntakeCard";
import { ReturnHeader } from "./parts/ReturnHeader";
import { ReturnLineItem } from "./parts/ReturnLineItem";
import { canCloseReturn, countableLines, restockableLine } from "./returnFlowLogic";

/** Return handling: intake → count → grade → repack/restock/destroy/RTV. Console and PDA share this. */
export function ReturnFlow({ returnId, pda = false }: { returnId: string; pda?: boolean }) {
  const { tr } = useT();
  const ret = useWms((s) => s.data.returns.find((r) => r.id === returnId));
  const order = useWms((s) => s.data.orders.find((o) => o.id === ret?.orderId));
  const sub = pda ? "text-silver-metal" : "text-muted";

  const countable = useMemo(() => (ret ? countableLines(ret) : []), [ret]);
  const restockLine = useMemo(() => (ret ? restockableLine(ret) : undefined), [ret]);

  if (!ret || !order) return null;
  const canClose = canCloseReturn(ret);

  return (
    <div className="space-y-4">
      <ReturnHeader ret={ret} order={order} dark={false} />

      {ret.status === "expected" ? <IntakeCard ret={ret} pda={pda} /> : null}

      {ret.status !== "expected" && ret.status !== "completed" && countable.length > 0 ? (
        <CountCard ret={ret} countable={countable} pda={pda} />
      ) : null}

      {ret.status !== "expected" ? (
        <Card dark={false}>
          <CardTitle>{tr("รายการสินค้า", "Items")}</CardTitle>
          <ul className="space-y-3">
            {ret.lines.map((line) => (
              <ReturnLineItem
                key={line.id}
                returnId={returnId}
                line={line}
                needsRestock={restockLine?.id === line.id}
                pda={pda}
              />
            ))}
          </ul>
          {ret.status !== "completed" ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button disabled={!canClose} onClick={() => actions.closeReturn({ returnId })}>
                ■ {tr("ปิดรายการคืน", "Close return")}
              </Button>
              {!canClose ? (
                <span className={`text-xs ${sub}`}>
                  {tr("ต้องประเมินและจัดการสินค้าที่รับแล้วทุกรายการก่อน (รับคืนบางส่วนได้)", "Grade and resolve every received item first (partial returns are allowed).")}
                </span>
              ) : null}
            </div>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}

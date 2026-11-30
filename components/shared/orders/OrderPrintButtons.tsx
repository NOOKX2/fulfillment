"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useT } from "@/lib/i18n/useT";
import { useWms } from "@/lib/store/store";
import { OrderSheet } from "./OrderSheet";

/** Arms a print sheet for one click: mount, open the print dialog, then unmount. */
function usePrintArm() {
  const [printing, setPrinting] = useState(false);
  const print = () => {
    setPrinting(true);
    requestAnimationFrame(() => {
      window.print();
      setTimeout(() => setPrinting(false), 500);
    });
  };
  return { printing, print };
}

/** Screen button + print sheet armed only for this click. */
export function OrderPrintButton({
  orderId,
  onDark = false,
  className = "",
}: {
  orderId: string;
  onDark?: boolean;
  className?: string;
}) {
  const { tr } = useT();
  const data = useWms((s) => s.data);
  const { printing, print } = usePrintArm();
  const order = data.orders.find((o) => o.id === orderId);
  if (!order) return null;

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onDark={onDark}
        className={className}
        onClick={print}
        title={`${tr("พิมพ์ / บันทึก PDF", "Print / Save PDF")} · ${order.channelOrderNo}`}
      >
        🖨 {tr("ใบออเดอร์", "Order")}
      </Button>
      {printing ? <OrderSheet orderId={orderId} /> : null}
    </>
  );
}

/** Print every order in a wave (one A4 sheet each). */
export function WaveOrdersPrintButton({
  orderIds,
  onDark = false,
  className = "",
}: {
  orderIds: string[];
  onDark?: boolean;
  className?: string;
}) {
  const { tr } = useT();
  const { printing, print } = usePrintArm();
  if (orderIds.length === 0) return null;

  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onDark={onDark}
        className={className}
        onClick={print}
        title={tr("พิมพ์ / บันทึก PDF ใบออเดอร์ทั้งหมดในรอบ", "Print / Save PDF all orders in wave")}
      >
        🖨 {tr("ใบออเดอร์", "Orders")}
      </Button>
      {printing
        ? orderIds.map((id, i) => (
            <OrderSheet
              key={id}
              orderId={id}
              className={i < orderIds.length - 1 ? "break-after-page" : ""}
            />
          ))
        : null}
    </>
  );
}

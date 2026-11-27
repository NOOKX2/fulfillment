import type { CarrierCode, Channel } from "./types";

export interface OrderPayload {
  channel: Channel;
  buyerName: string;
  address: string;
  phone: string;
  lines: { skuCode: string; qty: number; unitPrice: number }[];
  paid: boolean;
  cod?: boolean;
  carrier: CarrierCode;
  shipByHours: number;
}

const A = {
  bkk: "99/1 ถ.สุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพฯ 10110",
  cnx: "45 ถ.นิมมานเหมินท์ ต.สุเทพ อ.เมือง เชียงใหม่ 50200",
  kkc: "12 ถ.มิตรภาพ ต.ในเมือง อ.เมือง ขอนแก่น 40000",
  hkt: "7 ถ.ภูเก็ต ต.ตลาดใหญ่ อ.เมือง ภูเก็ต 83000",
  nma: "88 ถ.มิตรภาพ ต.ในเมือง อ.เมือง นครราชสีมา 30000",
  cbi: "21 ถ.สุขุมวิท ต.เสม็ด อ.เมือง ชลบุรี 20000",
};

/** Fixed pool of simulated marketplace payloads, cycled by `simCursor`. */
export const ORDER_POOL: OrderPayload[] = [
  { channel: "shopee", buyerName: "สมชาย ใจดี", address: A.bkk, phone: "0812345678", lines: [{ skuCode: "BB-ORG-42-6P", qty: 1, unitPrice: 590 }], paid: true, carrier: "flash", shipByHours: 24 },
  { channel: "lazada", buyerName: "Naree P.", address: A.cnx, phone: "0823456789", lines: [{ skuCode: "HT-CF-ORIG-20S", qty: 1, unitPrice: 279 }], paid: true, carrier: "jt", shipByHours: 24 },
  { channel: "tiktok", buyerName: "ปริญญา ศรีสุข", address: A.kkc, phone: "0834567890", lines: [{ skuCode: "BB-GIN-42-6P", qty: 2, unitPrice: 620 }], paid: true, carrier: "spx", shipByHours: 24 },
  { channel: "website", buyerName: "Kittipong R.", address: A.bkk, phone: "0845678901", lines: [{ skuCode: "BB-COL-200-3P", qty: 1, unitPrice: 890 }], paid: false, cod: true, carrier: "thaipost", shipByHours: 48 },
  { channel: "shopee", buyerName: "วิภา แก้วมณี", address: A.hkt, phone: "0856789012", lines: [{ skuCode: "BB-ORG-75-6P", qty: 1, unitPrice: 790 }, { skuCode: "HT-CF-ORIG-20S", qty: 1, unitPrice: 279 }], paid: true, carrier: "flash", shipByHours: 24 },
  { channel: "lazada", buyerName: "Anan T.", address: A.nma, phone: "0867890123", lines: [{ skuCode: "BB-ORG-200-3P", qty: 2, unitPrice: 690 }], paid: false, carrier: "jt", shipByHours: 48 },
  { channel: "tiktok", buyerName: "มาลี ทองดี", address: A.cbi, phone: "0878901234", lines: [{ skuCode: "BB-COL-42-6P", qty: 1, unitPrice: 650 }], paid: true, carrier: "spx", shipByHours: 24 },
  { channel: "shopee", buyerName: "Chaiwat S.", address: A.bkk, phone: "0889012345", lines: [{ skuCode: "BB-GIN-75-6P", qty: 1, unitPrice: 820 }], paid: true, carrier: "flash", shipByHours: 24 },
  { channel: "website", buyerName: "สุดา วงศ์ไทย", address: A.cnx, phone: "0890123456", lines: [{ skuCode: "HT-CF-ORIG-20S", qty: 1, unitPrice: 279 }, { skuCode: "BB-ORG-42-6P", qty: 2, unitPrice: 590 }], paid: true, carrier: "thaipost", shipByHours: 48 },
  { channel: "shopee", buyerName: "Pimchanok L.", address: A.kkc, phone: "0801234567", lines: [{ skuCode: "BB-COL-250-3P", qty: 1, unitPrice: 950 }], paid: true, carrier: "flash", shipByHours: 24 },
  { channel: "lazada", buyerName: "ธนากร มั่นคง", address: A.hkt, phone: "0812223334", lines: [{ skuCode: "BB-GIN-42-12P", qty: 1, unitPrice: 1100 }], paid: true, carrier: "jt", shipByHours: 24 },
  { channel: "tiktok", buyerName: "Jirapat K.", address: A.bkk, phone: "0823334445", lines: [{ skuCode: "HT-CF-MOCHA-20S", qty: 2, unitPrice: 159 }, { skuCode: "BB-COL-42-6P", qty: 1, unitPrice: 650 }], paid: true, carrier: "spx", shipByHours: 24 },
  { channel: "shopee", buyerName: "อรทัย บุญเรือง", address: A.nma, phone: "0834445556", lines: [{ skuCode: "BB-COL-200-6P", qty: 1, unitPrice: 1590 }], paid: false, carrier: "flash", shipByHours: 48 },
  { channel: "website", buyerName: "Natthapong W.", address: A.cbi, phone: "0845556667", lines: [{ skuCode: "HT-CF-ORIG-20S", qty: 1, unitPrice: 279 }], paid: true, carrier: "thaipost", shipByHours: 48 },
  // scarce SKU: only 1 unit of HT-CF-LATTE-20S in stock → second paid order waits for stock
  { channel: "shopee", buyerName: "Wipada M.", address: A.bkk, phone: "0856667778", lines: [{ skuCode: "HT-CF-LATTE-20S", qty: 1, unitPrice: 169 }], paid: true, carrier: "flash", shipByHours: 24 },
  { channel: "tiktok", buyerName: "ศุภชัย ดีงาม", address: A.cnx, phone: "0867778889", lines: [{ skuCode: "HT-CF-LATTE-20S", qty: 1, unitPrice: 169 }], paid: true, carrier: "spx", shipByHours: 24 },
  { channel: "lazada", buyerName: "Kanya S.", address: A.kkc, phone: "0878889990", lines: [{ skuCode: "BB-ORG-75-6P", qty: 2, unitPrice: 790 }], paid: true, carrier: "jt", shipByHours: 24 },
  { channel: "shopee", buyerName: "ณัฐวุฒิ ใจเย็น", address: A.hkt, phone: "0889990001", lines: [{ skuCode: "HT-CF-ORIG-20S", qty: 1, unitPrice: 279 }, { skuCode: "BB-GIN-42-6P", qty: 1, unitPrice: 620 }], paid: true, carrier: "flash", shipByHours: 24 },
  { channel: "website", buyerName: "Siriporn A.", address: A.bkk, phone: "0890001112", lines: [{ skuCode: "BB-COL-42-6P", qty: 2, unitPrice: 650 }], paid: true, carrier: "thaipost", shipByHours: 48 },
];

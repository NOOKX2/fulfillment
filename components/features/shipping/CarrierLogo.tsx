import type { CarrierCode } from "@/lib/domain/types";

const SRC: Record<CarrierCode, string> = {
  flash: "/carriers/flash.png",
  jt: "/carriers/jt.png",
  spx: "/carriers/spx.png",
  thaipost: "/carriers/thaipost.png",
};

const LABEL: Record<CarrierCode, string> = {
  flash: "Flash Express",
  jt: "J&T Express",
  spx: "SPX Express",
  thaipost: "Thailand Post",
};

/** Carrier brand logos for PDA / shipping UI. */
export function CarrierLogo({
  code,
  className = "",
  size = 44,
}: {
  code: CarrierCode;
  className?: string;
  /** Square box size; logo is letterboxed with object-contain. */
  size?: number;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white ${className}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static public brand assets */}
      <img
        src={SRC[code]}
        alt={LABEL[code]}
        width={size}
        height={size}
        className="size-full object-contain p-0.5"
        draggable={false}
      />
    </span>
  );
}

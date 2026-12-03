import type { Sku } from "@/lib/domain/types";

type Look = { bg: string; body: string; cap: string; label: string };

const LOOKS: Record<string, Look> = {
  "cat-bb-original": { bg: "#FFF4D6", body: "#C8892B", cap: "#7A4A0E", label: "#FFF9E8" },
  "cat-bb-collagen": { bg: "#FDE6EE", body: "#E27AA0", cap: "#9C3560", label: "#FFF5F8" },
  "cat-bb-ginseng": { bg: "#E6F2E4", body: "#5E9C55", cap: "#2F5E2A", label: "#F6FBF4" },
  "cat-ht-coffee": { bg: "#EFE4DA", body: "#6B4430", cap: "#3A2316", label: "#FBF4EE" },
};
const FALLBACK: Look = { bg: "#EEEEEE", body: "#888888", cap: "#444444", label: "#FFFFFF" };

/** Pack size from the SKU name, e.g. "(6 ขวด)" / "(20 sachets)" -> 6 / 20. */
function packCount(sku: Sku): number {
  const m = sku.name.en.match(/\((\d+)[\s-]/);
  return m ? Number(m[1]) : 1;
}

function Bottles({ look, n }: { look: Look; n: number }) {
  const count = Math.min(Math.max(n, 1), 3);
  const w = 14;
  const gap = 4;
  const total = count * w + (count - 1) * gap;
  const x0 = 24 - total / 2;
  return (
    <>
      {Array.from({ length: count }).map((_, i) => {
        const x = x0 + i * (w + gap);
        return (
          <g key={i}>
            <rect x={x + 4} y={8} width={w - 8} height={6} rx={1.5} fill={look.cap} />
            <rect x={x} y={13} width={w} height={28} rx={4} fill={look.body} />
            <rect x={x + 2} y={21} width={w - 4} height={12} rx={1.5} fill={look.label} />
          </g>
        );
      })}
    </>
  );
}

function Sachets({ look }: { look: Look }) {
  return (
    <>
      <rect x={9} y={11} width={30} height={30} rx={3} fill={look.body} />
      <rect x={9} y={11} width={30} height={5} rx={3} fill={look.cap} />
      <rect x={14} y={21} width={20} height={13} rx={2} fill={look.label} />
      <circle cx={24} cy={27.5} r={3.5} fill={look.cap} />
    </>
  );
}

/**
 * Product thumbnail. Uses `sku.imageUrl` when set, otherwise a drawn illustration
 * that follows the product's category colour and pack type.
 */
export function SkuThumb({
  sku,
  size = 40,
  className = "",
}: {
  sku: Sku | undefined;
  size?: number;
  className?: string;
}) {
  const box = `inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg ${className}`;
  if (!sku) {
    return (
      <span
        aria-hidden
        className={`${box} bg-silver text-xs font-bold text-muted`}
        style={{ width: size, height: size }}
      >
        ?
      </span>
    );
  }
  if (sku.imageUrl) {
    return (
      <span className={`${box} bg-white`} style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary merchant-supplied URLs */}
        <img
          src={sku.imageUrl}
          alt={sku.name.en}
          width={size}
          height={size}
          className="size-full object-cover"
          draggable={false}
        />
      </span>
    );
  }
  const look = LOOKS[sku.categoryId] ?? FALLBACK;
  const isCoffee = sku.packClass === "envelope";
  return (
    <span className={box} style={{ width: size, height: size, background: look.bg }}>
      <svg viewBox="0 0 48 48" width={size} height={size} role="img" aria-label={sku.name.en}>
        {isCoffee ? <Sachets look={look} /> : <Bottles look={look} n={packCount(sku)} />}
      </svg>
    </span>
  );
}

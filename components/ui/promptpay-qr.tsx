import { cn } from "@/lib/utils";

function hashString(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function makeRandom(seed: number) {
  let state = seed || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

const GRID = 29;

function isFinderArea(row: number, column: number) {
  const inTopLeft = row < 8 && column < 8;
  const inTopRight = row < 8 && column >= GRID - 8;
  const inBottomLeft = row >= GRID - 8 && column < 8;
  return inTopLeft || inTopRight || inBottomLeft;
}

/**
 * Decorative PromptPay-style QR. It is deterministic for the same payload,
 * so the amount / account change is visible while the code stays stable.
 */
export function PromptPayQr({
  payload,
  className,
}: {
  payload: string;
  className?: string;
}) {
  const random = makeRandom(hashString(payload));
  const cells: { row: number; column: number }[] = [];

  for (let row = 0; row < GRID; row += 1) {
    for (let column = 0; column < GRID; column += 1) {
      if (isFinderArea(row, column)) continue;
      if (random() > 0.52) cells.push({ row, column });
    }
  }

  return (
    <div
      className={cn(
        "relative rounded-2xl border border-border-subtle bg-white p-3 shadow-soft",
        className,
      )}
    >
      <svg
        viewBox={`0 0 ${GRID} ${GRID}`}
        className="h-full w-full"
        shapeRendering="crispEdges"
        role="img"
        aria-label="ตัวอย่าง QR พร้อมเพย์ (mock)"
      >
        <rect width={GRID} height={GRID} fill="#ffffff" />
        {cells.map((cell) => (
          <rect
            key={`${cell.row}-${cell.column}`}
            x={cell.column}
            y={cell.row}
            width="1"
            height="1"
            fill="#0f172a"
          />
        ))}

        {/* Finder patterns */}
        {[
          { x: 0, y: 0 },
          { x: GRID - 7, y: 0 },
          { x: 0, y: GRID - 7 },
        ].map((finder) => (
          <g key={`${finder.x}-${finder.y}`}>
            <rect
              x={finder.x}
              y={finder.y}
              width="7"
              height="7"
              fill="#0f172a"
            />
            <rect
              x={finder.x + 1}
              y={finder.y + 1}
              width="5"
              height="5"
              fill="#ffffff"
            />
            <rect
              x={finder.x + 2}
              y={finder.y + 2}
              width="3"
              height="3"
              fill="#0f172a"
            />
          </g>
        ))}
      </svg>

      <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg border-[3px] border-white bg-primary-container text-sm font-bold text-white shadow-sm">
        ฿
      </div>
    </div>
  );
}

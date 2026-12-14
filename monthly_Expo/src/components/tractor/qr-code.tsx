import { useMemo } from "react";

import { generateQrMatrix } from "@/lib/tractor/qr";

interface QrCodeSvgProps {
  value: string;
  size?: number;
  className?: string;
}

export function QrCodeSvg({ value, size = 168, className }: QrCodeSvgProps) {
  const matrix = useMemo(() => generateQrMatrix(value || "TR-RECEIPT"), [value]);
  const count = matrix.length;
  // ISO/IEC 18004 recommends a 4-module white quiet zone for reliable camera/Lens scanning.
  const quiet = 4;
  const total = count + quiet * 2;
  const pathData = useMemo(() => {
    const parts: string[] = [];
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (matrix[r]![c]) {
          parts.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
        }
      }
    }
    return parts.join("");
  }, [count, matrix]);

  return (
    <svg
      role="img"
      aria-label={`QR verification code for ${value}`}
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width="100%" height="100%" fill="#ffffff" />
      <path d={pathData} fill="#000000" />
    </svg>
  );
}

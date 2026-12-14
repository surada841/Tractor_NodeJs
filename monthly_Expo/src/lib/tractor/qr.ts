/**
 * Minimal, pure-TypeScript ISO/IEC 18004 QR Code Byte-Mode Encoder (Versions 1..12, ECC Level M).
 * Produces deterministic boolean[][] QR matrices with zero external dependencies.
 */

// GF(256) arithmetic tables (primitive polynomial 0x11D)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255]!;
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[(GF_LOG[a]! + GF_LOG[b]!) % 255]!;
}

function rsGeneratorPoly(degree: number): Uint8Array {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const factor = GF_EXP[i]!;
    for (let j = 0; j < poly.length; j++) {
      next[j]! ^= poly[j]!;
      next[j + 1]! ^= gfMul(poly[j]!, factor);
    }
    poly = next;
  }
  return poly;
}

function rsRemainder(data: Uint8Array, eccLen: number): Uint8Array {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(data.length + eccLen);
  res.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const factor = res[i]!;
    if (factor !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j]! ^= gfMul(gen[j]!, factor);
      }
    }
  }
  return res.slice(data.length);
}

// Capacity table for ECC Level M: [version, dataCodewords, eccPerBlock, numBlocksGroup1, dataPerBlockGroup1, numBlocksGroup2, dataPerBlockGroup2]
const VERSION_M_SPECS: Array<[number, number, number, number, number, number, number]> = [
  [1, 16, 10, 1, 16, 0, 0],
  [2, 28, 16, 1, 28, 0, 0],
  [3, 44, 26, 1, 44, 0, 0],
  [4, 64, 18, 2, 32, 0, 0],
  [5, 86, 24, 2, 43, 0, 0],
  [6, 108, 16, 4, 27, 0, 0],
  [7, 124, 18, 4, 31, 0, 0],
  [8, 154, 22, 2, 38, 2, 39],
  [9, 182, 22, 3, 36, 2, 37],
  [10, 216, 26, 4, 43, 1, 44],
  [11, 254, 30, 1, 50, 4, 51],
  [12, 290, 22, 6, 36, 2, 37],
];

const ALIGNMENT_POSITIONS: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
  11: [6, 30, 54],
  12: [6, 32, 58],
};

// Format info strings for ECC Level M (00) + mask 0..7, precomputed BCH(15,5) masked with 0x5412
const FORMAT_BITS_M = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
];

function encodeByteMode(bytes: Uint8Array): {
  version: number;
  codewords: Uint8Array;
} {
  let chosen = VERSION_M_SPECS[VERSION_M_SPECS.length - 1]!;
  for (const spec of VERSION_M_SPECS) {
    const countBits = spec[0] <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + bytes.length * 8;
    if (neededBits <= spec[1] * 8) {
      chosen = spec;
      break;
    }
  }

  const [version, totalDataCodewords, eccPerBlock, b1Count, b1Data, b2Count, b2Data] = chosen;
  const countBits = version <= 9 ? 8 : 16;
  const maxBytes = Math.floor((totalDataCodewords * 8 - 4 - countBits) / 8);
  const payload = bytes.slice(0, maxBytes);

  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };

  // Byte mode = 0100
  pushBits(0b0100, 4);
  pushBits(payload.length, countBits);
  for (const b of payload) pushBits(b, 8);

  const totalDataBits = totalDataCodewords * 8;
  const terminator = Math.min(4, totalDataBits - bits.length);
  pushBits(0, terminator);
  while (bits.length % 8 !== 0) bits.push(0);

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (bits.length < totalDataBits) {
    pushBits(padBytes[padIdx % 2]!, 8);
    padIdx++;
  }

  const dataBytes = new Uint8Array(totalDataCodewords);
  for (let i = 0; i < totalDataCodewords; i++) {
    let val = 0;
    for (let b = 0; b < 8; b++) {
      val = (val << 1) | (bits[i * 8 + b] ?? 0);
    }
    dataBytes[i] = val;
  }

  // Split into blocks + generate RS ECC
  const dataBlocks: Uint8Array[] = [];
  const eccBlocks: Uint8Array[] = [];
  let offset = 0;
  for (let i = 0; i < b1Count; i++) {
    const slice = dataBytes.slice(offset, offset + b1Data);
    offset += b1Data;
    dataBlocks.push(slice);
    eccBlocks.push(rsRemainder(slice, eccPerBlock));
  }
  for (let i = 0; i < b2Count; i++) {
    const slice = dataBytes.slice(offset, offset + b2Data);
    offset += b2Data;
    dataBlocks.push(slice);
    eccBlocks.push(rsRemainder(slice, eccPerBlock));
  }

  const interleaved: number[] = [];
  const maxDataLen = Math.max(b1Data, b2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) {
      if (i < blk.length) interleaved.push(blk[i]!);
    }
  }
  for (let i = 0; i < eccPerBlock; i++) {
    for (const ecc of eccBlocks) {
      interleaved.push(ecc[i]!);
    }
  }

  return { version, codewords: new Uint8Array(interleaved) };
}

function buildMatrix(version: number, codewords: Uint8Array): boolean[][] {
  const size = version * 4 + 17;
  const grid: Array<Array<boolean | null>> = Array.from({ length: size }, () =>
    Array<boolean | null>(size).fill(null),
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );

  const setModule = (r: number, c: number, dark: boolean, isFunc = true) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r]![c] = dark;
    if (isFunc) reserved[r]![c] = true;
  };

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const inOuter = r === 0 || r === 6 || c === 0 || c === 6;
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        const onBorder = r === -1 || r === 7 || c === -1 || c === 7;
        setModule(rr, cc, !onBorder && (inOuter || inInner), true);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Alignment patterns
  const centers = ALIGNMENT_POSITIONS[version] ?? [];
  for (const r0 of centers) {
    for (const c0 of centers) {
      if (
        (r0 <= 8 && c0 <= 8) ||
        (r0 <= 8 && c0 >= size - 9) ||
        (r0 >= size - 9 && c0 <= 8)
      ) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setModule(r0 + dr, c0 + dc, dark, true);
        }
      }
    }
  }

  // Timing strips
  for (let i = 8; i < size - 8; i++) {
    const dark = i % 2 === 0;
    if (!reserved[6]![i]) setModule(6, i, dark, true);
    if (!reserved[i]![6]) setModule(i, 6, dark, true);
  }

  // Dark module & reserve format/version areas
  setModule(4 * version + 9, 8, true, true);
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      reserved[8]![i] = true;
      reserved[i]![8] = true;
    }
  }
  for (let i = size - 8; i < size; i++) {
    reserved[8]![i] = true;
    reserved[i]![8] = true;
  }
  if (version >= 7) {
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 3; c++) {
        reserved[r]![size - 11 + c] = true;
        reserved[size - 11 + c]![r] = true;
      }
    }
  }

  // Place data bits in zigzag
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  let upward = true;
  for (let col = size - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const c = col - dx;
        if (reserved[r]![c]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          const byteVal = codewords[bitIdx >> 3]!;
          dark = ((byteVal >>> (7 - (bitIdx & 7))) & 1) === 1;
          bitIdx++;
        }
        // Apply mask 0: (r + c) % 2 === 0
        if ((r + c) % 2 === 0) dark = !dark;
        grid[r]![c] = dark;
      }
    }
    upward = !upward;
  }

  // Write format info for mask 0 (ECC Level M) per ISO/IEC 18004 Figure 25.
  // Bit 0 is LSB, bit 14 is MSB.
  const fmt = FORMAT_BITS_M[0]!;
  for (let i = 0; i < 15; i++) {
    const bit = ((fmt >>> i) & 1) === 1;
    // Vertical copy: (size-1..size-7, 8) are bits 0..6? No:
    // Top-left column goes down (0,8)..(5,8),(7,8),(8,8) = bits 0..7 (LSB->MSB)
    // Bottom-left column goes up (size-1,8)..(size-7,8) = bits 0..6
    if (i < 6) grid[i]![8] = bit;
    else if (i < 8) grid[i + 1]![8] = bit;
    else grid[size - 15 + i]![8] = bit;
    // Horizontal copy:
    // Top-right row goes left (8,size-1)..(8,size-8) = bits 0..7
    // Top-left row goes right (8,7),(8,5)..(8,0) = bits 8..14
    if (i < 8) grid[8]![size - 1 - i] = bit;
    else if (i < 9) grid[8]![7] = bit;
    else grid[8]![14 - i] = bit;
  }

  // Write version info for versions 7..12 using Golay(18,6)
  if (version >= 7) {
    let v = version << 12;
    const poly = 0x1f25;
    for (let i = 5; i >= 0; i--) {
      if ((v >>> (i + 12)) & 1) v ^= poly << i;
    }
    const verBits = (version << 12) | v;
    for (let i = 0; i < 18; i++) {
      const bit = ((verBits >>> i) & 1) === 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      grid[r]![c] = bit;
      grid[c]![r] = bit;
    }
  }

  return grid.map((row) => row.map((cell) => Boolean(cell)));
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);
  const { version, codewords } = encodeByteMode(bytes);
  return buildMatrix(version, codewords);
}

export function qrMatrixToSvgString(matrix: boolean[][], sizePx = 160): string {
  const count = matrix.length;
  const quiet = 4;
  const total = count + quiet * 2;
  const paths: string[] = [];
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (matrix[r]![c]) {
        paths.push(`M${c + quiet},${r + quiet}h1v1h-1z`);
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sizePx}" height="${sizePx}" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff"/><path d="${paths.join("")}" fill="#000000"/></svg>`;
}

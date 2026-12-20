export interface SizeDetailRow {
  sizename: string;
  sizeid: number;
  qty: string | number;
  uan?: string;
  basebuyingprice: string | number;
  purchasediscount: string | number;
  purchasediscountpercentage: string | number;
  marginpercentage: string | number;
  sellingprice: string | number;
  mrp: string | number;
  salediscountpercentage: string | number;
  salediscount: string | number;
  finalprice: string | number;
}

export interface SizeMasterItem {
  id: number;
  name: string;
}

export function round2(val: any): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/**
 * Distribute totalQty across `count` rows accurately with remainder added 1 unit at a time
 * from the first row so the sum ALWAYS equals totalQty (never loses or creates units).
 */
export function distributeQuantity(totalQty: number, count: number): number[] {
  if (count <= 0) return [];
  const total = Number.isFinite(totalQty) && totalQty > 0 ? totalQty : 0;
  if (total === 0) return Array.from({ length: count }, () => 1);
  if (Number.isInteger(total)) {
    const base = Math.floor(total / count);
    const rem = total - base * count;
    return Array.from({ length: count }, (_, idx) => (idx < rem ? base + 1 : base));
  }
  // Decimal total (e.g. meters)
  const base = Math.floor((total / count) * 100) / 100;
  const out = Array.from({ length: count }, () => base);
  const diff = round2(total - round2(base * count));
  out[0] = round2(out[0] + diff);
  return out;
}

export function parseJumpSizeSpec(
  raw: string,
  sizeMaster?: SizeMasterItem[]
): { sizes: string[]; error?: string } {
  const txt = String(raw || "").trim();
  if (!txt) {
    return {
      sizes: [],
      error: "Please enter Start-Increment-End (e.g. 28-2-36 or S-1-XL) or comma-separated sizes (e.g. XL,2XL).",
    };
  }
  if (txt.includes(",")) {
    const parts = txt
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) {
      return { sizes: [], error: "No valid sizes found in comma-separated list." };
    }
    const seen = new Set<string>();
    const out: string[] = [];
    for (const p of parts) {
      const k = p.toUpperCase();
      if (seen.has(k)) {
        return { sizes: [], error: `Duplicate size "${p}" in input.` };
      }
      seen.add(k);
      out.push(p);
    }
    return { sizes: out };
  }

  const dashParts = txt.split("-").map((s) => s.trim());
  const masterNamed = Array.isArray(sizeMaster)
    ? sizeMaster.filter((s) => Number(s.id) > 0 && String(s.name || "").trim() !== "")
    : [];

  if (dashParts.length === 3) {
    const start = Number(dashParts[0]);
    const step = Number(dashParts[1]);
    const end = Number(dashParts[2]);
    if (Number.isFinite(start) && Number.isFinite(step) && Number.isFinite(end)) {
      if (step <= 0) {
        return { sizes: [], error: "Increment must be greater than 0." };
      }
      if (end < start) {
        return { sizes: [], error: "End size must be greater than or equal to Start size." };
      }
      const sizes: string[] = [];
      let cur = start;
      let guard = 0;
      while (cur <= end + 1e-9) {
        if (guard++ >= 100) {
          return { sizes: [], error: "Range generates more than 100 sizes. Please narrow the range." };
        }
        const rounded = Math.round(cur * 1000) / 1000;
        sizes.push(Number.isInteger(rounded) ? String(rounded) : String(rounded));
        cur += step;
      }
      return { sizes };
    }
    // Named size master range: e.g. S-1-XL
    if (masterNamed.length > 0 && Number.isFinite(step) && step > 0) {
      const sIdx = masterNamed.findIndex((m) => m.name.trim().toUpperCase() === dashParts[0].toUpperCase());
      const eIdx = masterNamed.findIndex((m) => m.name.trim().toUpperCase() === dashParts[2].toUpperCase());
      if (sIdx >= 0 && eIdx >= sIdx) {
        const out: string[] = [];
        for (let i = sIdx; i <= eIdx; i += Math.max(1, Math.round(step))) {
          out.push(masterNamed[i].name.trim());
        }
        return { sizes: out };
      }
    }
    return { sizes: [], error: "Start, Increment, and End must be valid numbers (e.g. 28-2-36) or Size Master names (e.g. S-1-XL)." };
  }

  if (dashParts.length === 2) {
    const start = Number(dashParts[0]);
    const end = Number(dashParts[1]);
    if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
      const sizes: string[] = [];
      for (let v = start; v <= end && sizes.length < 100; v += 1) {
        sizes.push(String(v));
      }
      return { sizes };
    }
    if (masterNamed.length > 0) {
      const sIdx = masterNamed.findIndex((m) => m.name.trim().toUpperCase() === dashParts[0].toUpperCase());
      const eIdx = masterNamed.findIndex((m) => m.name.trim().toUpperCase() === dashParts[1].toUpperCase());
      if (sIdx >= 0 && eIdx >= sIdx) {
        return { sizes: masterNamed.slice(sIdx, eIdx + 1).map((m) => m.name.trim()) };
      }
    }
  }

  if (dashParts.length > 3) {
    return { sizes: [], error: "Invalid range format. Use Start-Increment-End (e.g. 28-2-36) or comma-separated sizes." };
  }

  // Single literal size fallback (e.g. "XL" or "38")
  return { sizes: [txt] };
}

export function computePopupTotals(
  list: SizeDetailRow[],
  targetTotalQty?: number
): {
  created: number;
  totalQty: number;
  rowCount: number;
  totalAmount: number;
} {
  let distributedQty = 0;
  let totalAmount = 0;
  for (const row of list || []) {
    const q = Number(row.qty || 0);
    if (Number.isFinite(q) && q > 0) {
      distributedQty += q;
      const unit = Number(row.basebuyingprice || row.finalprice || row.sellingprice || 0);
      totalAmount += q * (Number.isFinite(unit) ? unit : 0);
    }
  }
  const distRounded = round2(distributedQty);
  const target = Number(targetTotalQty || 0);
  return {
    created: distRounded,
    totalQty: Number.isFinite(target) && target > 0 ? round2(target) : distRounded,
    rowCount: (list || []).length,
    totalAmount: round2(totalAmount),
  };
}

export function validateSizeDetailRows(
  list: SizeDetailRow[],
  targetTotalQty?: number
): { valid: boolean; error?: string } {
  if (!Array.isArray(list) || list.length === 0) {
    return { valid: false, error: "Please add at least one size row before validating or saving." };
  }
  const seen = new Set<string>();
  let sumQty = 0;
  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    const nm = String(row.sizename || "").trim();
    if (!nm) {
      return { valid: false, error: `Row #${i + 1}: Size name cannot be empty.` };
    }
    const key = nm.toUpperCase();
    if (seen.has(key)) {
      return { valid: false, error: `Duplicate size "${nm}" found at row #${i + 1}.` };
    }
    seen.add(key);
    const q = Number(row.qty);
    if (!Number.isFinite(q) || q <= 0) {
      return { valid: false, error: `Row #${i + 1} (${nm}): Quantity must be greater than 0.` };
    }
    sumQty += q;
  }
  const target = Number(targetTotalQty || 0);
  if (Number.isFinite(target) && target > 0 && Math.abs(round2(sumQty) - round2(target)) > 0.001) {
    return {
      valid: false,
      error: `Distributed quantity (${round2(sumQty)}) does not match Total Quantity (${round2(target)}).`,
    };
  }
  return { valid: true };
}

export function applyJumpPriceAdjustment(
  list: SizeDetailRow[],
  spec: string,
  baseRowPricing: Partial<SizeDetailRow>,
  recomputeFn: (row: any, mode: string) => any
): { next: SizeDetailRow[]; error?: string } {
  const parts = String(spec || "")
    .trim()
    .split("-")
    .map((x) => Number(x.trim()));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return { next: list, error: "Enter LESS-SIZE-INCREASE format (e.g. 20-32-50)." };
  }
  const [lessAmt, pivotSize, incAmt] = parts;
  const baseSale = Number(baseRowPricing.sellingprice || baseRowPricing.finalprice || 0);
  const next = list.map((row) => {
    const szNum = Number(row.sizename);
    if (!Number.isFinite(szNum)) return row;
    let delta = 0;
    if (szNum < pivotSize) delta = -Math.abs(lessAmt);
    else if (szNum > pivotSize) delta = Math.abs(incAmt);
    const newSale = Math.max(0, round2(baseSale + delta));
    return recomputeFn({ ...row, sellingprice: newSale, mrp: newSale }, "sale");
  });
  return { next };
}

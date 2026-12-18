// Official 15-character Indian GSTIN regex (aligned with original QUANTO and backend validation)
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function normalizeGstin(raw: any): string {
  if (raw === null || raw === undefined) return "";
  return String(raw).trim().toUpperCase();
}

export function isValidGstinFormat(raw: any): boolean {
  const gst = normalizeGstin(raw);
  if (gst.length !== 15) return false;
  if (gst.startsWith("00")) return false;
  return GSTIN_REGEX.test(gst);
}

export function extractPortalGstinsFromRecords(
  records: any[],
  companyId?: number | string | null,
): string[] {
  const specific: string[] = [];
  const allRegistered: string[] = [];
  for (const r of records || []) {
    const gst = normalizeGstin(r?.tinanddate ?? r?.gstno ?? r?.gstin ?? "");
    if (!gst || !isValidGstinFormat(gst)) continue;
    if (!allRegistered.includes(gst)) allRegistered.push(gst);
    if (companyId !== null && companyId !== undefined && Number(r?.id) === Number(companyId)) {
      if (!specific.includes(gst)) specific.push(gst);
    }
  }
  return specific.length > 0 ? specific : allRegistered;
}

export function validateGstinFormat(
  raw: any,
  required = false,
): { valid: boolean; normalized: string; error: string } {
  const normalized = normalizeGstin(raw);
  if (!normalized) {
    if (required) {
      return { valid: false, normalized: "", error: "Not Valid GST." };
    }
    return { valid: true, normalized: "", error: "" };
  }
  if (!isValidGstinFormat(normalized)) {
    return { valid: false, normalized, error: "Not Valid GST." };
  }
  return { valid: true, normalized, error: "" };
}

export function validateGstinWithPortal(
  raw: any,
  portalGstins: string[],
  required = true,
): { valid: boolean; normalized: string; error: string } {
  const fmt = validateGstinFormat(raw, required);
  if (!fmt.valid) return fmt;
  if (fmt.normalized && Array.isArray(portalGstins) && portalGstins.length > 0) {
    const normalizedPortal = portalGstins.map(normalizeGstin).filter(Boolean);
    if (normalizedPortal.length > 0 && !normalizedPortal.includes(fmt.normalized)) {
      return {
        valid: false,
        normalized: fmt.normalized,
        error: "GST Number does not match with the registered portal GST Number.",
      };
    }
  }
  return fmt;
}

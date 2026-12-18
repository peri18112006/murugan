export function formatIndianNumber(value: number | string | null | undefined, decimals = 2): string {
  const num = typeof value === "number" ? value : parseFloat(String(value ?? 0));
  if (Number.isNaN(num)) return (0).toFixed(decimals);
  const fixed = num.toFixed(decimals);
  const parts = fixed.split(".");
  const sign = parts[0].startsWith("-") ? "-" : "";
  const intAbs = sign ? parts[0].slice(1) : parts[0];
  const formattedInt = intAbs.replace(/(\d)(?=(\d\d)+\d$)/g, "$1,");
  return parts.length === 2 ? `${sign}${formattedInt}.${parts[1]}` : `${sign}${formattedInt}`;
}

export function formatCurrencyINR(value: number | string | null | undefined, decimals = 2): string {
  return `₹ ${formatIndianNumber(value, decimals)}`;
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? "");
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const csv = [headers.map(escapeCell).join(","), ...rows.map((r) => r.map(escapeCell).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}


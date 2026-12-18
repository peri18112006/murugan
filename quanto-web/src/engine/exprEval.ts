import { formatIndianNumber } from "../utils/format";

export type ScopeObj = Record<string, any>;

function parsePathParts(path: string): string[] {
  if (!path) return [];
  const normalized = path.replace(/\[([^\]]+)\]/g, ".$1");
  return normalized
    .split(".")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getPath(obj: any, path: string): any {
  if (!obj || !path) return undefined;
  const parts = parsePathParts(path);
  let cur = obj;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

export function setPath(obj: ScopeObj, path: string, value: any): ScopeObj {
  const parts = parsePathParts(path);
  if (parts.length === 0) return obj;
  const root = { ...obj };
  let cur: any = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const k = parts[i];
    const nextSeg = parts[i + 1];
    const nextIsArrayIdx = /^\d+$/.test(nextSeg);
    const next = cur[k];
    if (next && typeof next === "object") {
      if (Array.isArray(next)) {
        cur[k] = nextIsArrayIdx ? [...next] : { ...next };
      } else {
        cur[k] = { ...next };
      }
    } else {
      cur[k] = nextIsArrayIdx ? [] : {};
    }
    cur = cur[k];
  }
  cur[parts[parts.length - 1]] = value;
  return root;
}

interface Token {
  type: "num" | "str" | "ident" | "op" | "punc";
  val: string;
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const twoChar = new Set(["&&", "||", "==", "!=", ">=", "<=", "===", "!=="]);
  const threeChar = new Set(["===", "!=="]);
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === "'" || ch === '"') {
      const q = ch;
      i++;
      let s = "";
      while (i < expr.length && expr[i] !== q) {
        if (expr[i] === "\\" && i + 1 < expr.length) {
          s += expr[i + 1];
          i += 2;
        } else {
          s += expr[i++];
        }
      }
      i++;
      tokens.push({ type: "str", val: s });
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(expr[i + 1] || ""))) {
      let n = "";
      while (i < expr.length && /[0-9.]/.test(expr[i])) n += expr[i++];
      tokens.push({ type: "num", val: n });
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      let id = "";
      while (i < expr.length && /[A-Za-z0-9_$]/.test(expr[i])) id += expr[i++];
      tokens.push({ type: "ident", val: id });
      continue;
    }
    if (threeChar.has(expr.slice(i, i + 3))) {
      tokens.push({ type: "op", val: expr.slice(i, i + 3) });
      i += 3;
      continue;
    }
    if (twoChar.has(expr.slice(i, i + 2))) {
      tokens.push({ type: "op", val: expr.slice(i, i + 2) });
      i += 2;
      continue;
    }
    if ("+-*/%<>!?:".includes(ch)) {
      tokens.push({ type: "op", val: ch });
      i++;
      continue;
    }
    if ("()[].,{}".includes(ch)) {
      tokens.push({ type: "punc", val: ch });
      i++;
      continue;
    }
    i++;
  }
  return tokens;
}

export function evalAngularExpr(rawExpr: string | null | undefined, scope: ScopeObj): any {
  if (!rawExpr) return undefined;
  const expr = rawExpr.trim();
  if (!expr) return undefined;

  // Split pipe filters outside quotes
  const pipeParts: string[] = [];
  let cur = "";
  let inQ: string | null = null;
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (inQ) {
      cur += ch;
      if (ch === inQ && expr[i - 1] !== "\\") inQ = null;
    } else if (ch === "'" || ch === '"') {
      inQ = ch;
      cur += ch;
    } else if (ch === "|" && expr[i + 1] !== "|" && expr[i - 1] !== "|") {
      pipeParts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) pipeParts.push(cur.trim());

  const tokens = tokenize(pipeParts[0]);
  let pos = 0;

  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  function parseTernary(): any {
    const cond = parseOr();
    if (peek()?.val === "?") {
      consume();
      const tVal = parseTernary();
      if (peek()?.val === ":") consume();
      const fVal = parseTernary();
      return cond ? tVal : fVal;
    }
    return cond;
  }

  function parseOr(): any {
    let left = parseAnd();
    while (peek()?.val === "||") {
      consume();
      const right = parseAnd();
      left = left || right;
    }
    return left;
  }

  function parseAnd(): any {
    let left = parseEq();
    while (peek()?.val === "&&") {
      consume();
      const right = parseEq();
      left = left && right;
    }
    return left;
  }

  function parseEq(): any {
    let left = parseRel();
    while (["==", "!=", "===", "!=="].includes(peek()?.val || "")) {
      const op = consume().val;
      const right = parseRel();
      // eslint-disable-next-line eqeqeq
      if (op === "==") left = left == right;
      // eslint-disable-next-line eqeqeq
      else if (op === "!=") left = left != right;
      else if (op === "===") left = left === right;
      else left = left !== right;
    }
    return left;
  }

  function parseRel(): any {
    let left = parseAdd();
    while (["<", ">", "<=", ">="].includes(peek()?.val || "")) {
      const op = consume().val;
      const right = parseAdd();
      const l = Number(left ?? 0);
      const r = Number(right ?? 0);
      if (op === "<") left = l < r;
      else if (op === ">") left = l > r;
      else if (op === "<=") left = l <= r;
      else left = l >= r;
    }
    return left;
  }

  function parseAdd(): any {
    let left = parseMul();
    while (peek()?.val === "+" || peek()?.val === "-") {
      const op = consume().val;
      const right = parseMul();
      if (op === "+") {
        if (typeof left === "string" || typeof right === "string") {
          left = String(left ?? "") + String(right ?? "");
        } else {
          left = Number(left ?? 0) + Number(right ?? 0);
        }
      } else {
        left = Number(left ?? 0) - Number(right ?? 0);
      }
    }
    return left;
  }

  function parseMul(): any {
    let left = parseUnary();
    while (["*", "/", "%"].includes(peek()?.val || "")) {
      const op = consume().val;
      const right = parseUnary();
      const l = Number(left ?? 0);
      const r = Number(right ?? 0);
      if (op === "*") left = l * r;
      else if (op === "/") left = r === 0 ? 0 : l / r;
      else left = r === 0 ? 0 : l % r;
    }
    return left;
  }

  function parseUnary(): any {
    if (peek()?.val === "!") {
      consume();
      return !parseUnary();
    }
    if (peek()?.val === "-") {
      consume();
      return -Number(parseUnary() ?? 0);
    }
    if (peek()?.val === "+") {
      consume();
      return Number(parseUnary() ?? 0);
    }
    return parseMember();
  }

  function parseMember(): any {
    let obj = parsePrimary();
    let parentObj: any = scope;
    while (peek()) {
      if (peek()?.val === ".") {
        consume();
        const prop = consume()?.val;
        parentObj = obj;
        if (obj == null) {
          obj = undefined;
        } else {
          obj = obj[prop];
        }
      } else if (peek()?.val === "[") {
        consume();
        const idx = parseTernary();
        if (peek()?.val === "]") consume();
        parentObj = obj;
        obj = obj != null ? obj[idx] : undefined;
      } else if (peek()?.val === "(") {
        consume();
        const args: any[] = [];
        while (peek() && peek()?.val !== ")") {
          args.push(parseTernary());
          if (peek()?.val === ",") consume();
        }
        if (peek()?.val === ")") consume();
        if (typeof obj === "function") {
          try {
            obj = obj.apply(parentObj, args);
          } catch {
            obj = undefined;
          }
        } else {
          obj = undefined;
        }
      } else {
        break;
      }
    }
    return obj;
  }

  function parsePrimary(): any {
    const tk = peek();
    if (!tk) return undefined;
    if (tk.type === "num") {
      consume();
      return Number(tk.val);
    }
    if (tk.type === "str") {
      consume();
      return tk.val;
    }
    if (tk.val === "(") {
      consume();
      const v = parseTernary();
      if (peek()?.val === ")") consume();
      return v;
    }
    if (tk.val === "[") {
      consume();
      const arr: any[] = [];
      while (peek() && peek()?.val !== "]") {
        arr.push(parseTernary());
        if (peek()?.val === ",") consume();
      }
      if (peek()?.val === "]") consume();
      return arr;
    }
    if (tk.val === "{") {
      consume();
      const map: Record<string, any> = {};
      while (peek() && peek()?.val !== "}") {
        const key = consume()?.val;
        if (peek()?.val === ":") consume();
        map[key] = parseTernary();
        if (peek()?.val === ",") consume();
      }
      if (peek()?.val === "}") consume();
      return map;
    }
    if (tk.type === "ident") {
      consume();
      if (tk.val === "true") return true;
      if (tk.val === "false") return false;
      if (tk.val === "null") return null;
      if (tk.val === "undefined") return undefined;
      if (tk.val === "$scope") return scope;
      return scope[tk.val];
    }
    consume();
    return undefined;
  }

  let val = parseTernary();

  // Apply pipe filters
  for (let i = 1; i < pipeParts.length; i++) {
    const f = pipeParts[i];
    const [fnameRaw, ...fargs] = f.split(":");
    const fname = fnameRaw.trim();
    const arg0 = fargs.join(":").trim().replace(/^['"]|['"]$/g, "");
    if (fname === "IndianNumber" || fname === "number") {
      const dec = arg0 !== undefined && arg0 !== "" ? Number(arg0) : 2;
      val = fname === "IndianNumber" ? formatIndianNumber(Number(val || 0), dec) : Number(val || 0).toFixed(dec);
    } else if (fname === "amountOnly") {
      val = formatIndianNumber(Math.abs(Number(val || 0)), 2);
    } else if (fname === "drOnly") {
      const n = Number(val || 0);
      val = n < 0 ? formatIndianNumber(Math.abs(n), 2) : "";
    } else if (fname === "crOnly") {
      const n = Number(val || 0);
      val = n > 0 ? formatIndianNumber(n, 2) : "";
    } else if (fname === "currency") {
      val = `₹${formatIndianNumber(Number(val || 0), 2)}`;
    } else if (fname === "uppercase") {
      val = String(val ?? "").toUpperCase();
    } else if (fname === "lowercase") {
      val = String(val ?? "").toLowerCase();
    } else if (fname === "date") {
      if (!val) {
        val = "";
      } else {
        const d = new Date(val);
        if (!Number.isNaN(d.getTime()) && arg0) {
          const dd = String(d.getDate()).padStart(2, "0");
          const mm = String(d.getMonth() + 1).padStart(2, "0");
          const yyyy = String(d.getFullYear());
          const h24 = d.getHours();
          const h12 = h24 % 12 || 12;
          const hh = String(h12).padStart(2, "0");
          const min = String(d.getMinutes()).padStart(2, "0");
          const ampm = h24 >= 12 ? "PM" : "AM";
          if (arg0.includes("hh:mm") || arg0.includes("a")) {
            val = `${dd}-${mm}-${yyyy} ${hh}:${min} ${ampm}`;
          } else {
            val = `${dd}-${mm}-${yyyy}`;
          }
        } else {
          val = String(val).slice(0, 10);
        }
      }
    }
  }
  return val;
}

export function interpolateText(text: string, scope: ScopeObj): string {
  if (!text || !text.includes("{{")) return text;
  return text.replace(/\{\{([\s\S]*?)\}\}/g, (_, expr) => {
    const v = evalAngularExpr(expr, scope);
    return v === undefined || v === null ? "" : String(v);
  });
}

export interface ParsedSelectOption {
  value: any;
  label: string;
}

export function evalSelectOptions(optionsAttr: string, scope: ScopeObj): ParsedSelectOption[] {
  if (!optionsAttr) return [];
  // Formats:
  // "item.id as item.name for item in List track by item.id"
  // "item.name for item in List"
  // "item as item.name for item in List"
  const clean = optionsAttr.replace(/\s+track\s+by\s+.*$/i, "").trim();
  const forIdx = clean.search(/\s+for\s+/i);
  if (forIdx < 0) return [];

  const left = clean.slice(0, forIdx).trim();
  const right = clean.slice(forIdx + 5).trim();
  const inMatch = right.match(/^([A-Za-z0-9_$]+)\s+in\s+(.+)$/i);
  if (!inMatch) return [];

  const varName = inMatch[1];
  const listExpr = inMatch[2].trim();
  const listVal = evalAngularExpr(listExpr, scope);
  if (!Array.isArray(listVal)) return [];

  let valExpr = varName;
  let labelExpr = varName;
  const asMatch = left.match(/^([\s\S]+?)\s+as\s+([\s\S]+)$/i);
  if (asMatch) {
    valExpr = asMatch[1].trim();
    labelExpr = asMatch[2].trim();
  } else {
    labelExpr = left;
  }

  return listVal.map((item) => {
    const local = { ...scope, [varName]: item };
    const value = evalAngularExpr(valExpr, local);
    const label = evalAngularExpr(labelExpr, local);
    return { value, label: String(label ?? value ?? "") };
  });
}

export interface RepeatSpec {
  keyVar?: string;
  itemVar: string;
  listExpr: string;
  filterExpr?: string;
}

export function parseRepeatExpr(attr: string): RepeatSpec | null {
  if (!attr) return null;
  const clean = attr.replace(/\s+track\s+by\s+.*$/i, "").trim();
  const [lhsRaw, ...filters] = clean.split("|").map((s) => s.trim());
  const inMatch = lhsRaw.match(/^(?:\(\s*([A-Za-z0-9_$]+)\s*,\s*([A-Za-z0-9_$]+)\s*\)|([A-Za-z0-9_$]+))\s+in\s+(.+)$/i);
  if (!inMatch) return null;
  return {
    keyVar: inMatch[1] || undefined,
    itemVar: inMatch[2] || inMatch[3],
    listExpr: inMatch[4].trim(),
    filterExpr: filters.join(" | ") || undefined,
  };
}


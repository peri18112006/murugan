import { apiClient } from "../api/client";

export interface TransportStepMeta {
  step: number;
  key: string;
  route: string;
  label: string;
  completed: boolean;
  unlocked: boolean;
}

export interface TransportWorkflowState {
  active_lr_id: number | null;
  active_invoice_id: number | null;
  earliest_incomplete_step: number;
  earliest_incomplete_route: string;
  unlocked_max_step: number;
  allowed: boolean;
  redirect_route: string | null;
  reason: string | null;
  steps: Record<string, TransportStepMeta>;
  lr_summary: Record<string, any> | null;
  invoice_summary: Record<string, any> | null;
}

export const TRANSPORT_WORKFLOW_ROUTE_STEP: Record<string, number> = {
  "/lrentry": 1,
  "/invoice": 2,
  "/lrinvoiceitems": 3,
  "/barcode": 4,
};

export function getTransportWorkflowStepForRoute(route: string): number | null {
  const clean = String(route || "").split("?")[0].trim().toLowerCase();
  return TRANSPORT_WORKFLOW_ROUTE_STEP[clean] ?? null;
}

let cachedWorkflowState: TransportWorkflowState | null = null;
const listeners = new Set<(state: TransportWorkflowState | null) => void>();

export function getCachedTransportWorkflow(): TransportWorkflowState | null {
  return cachedWorkflowState;
}

export function publishTransportWorkflow(state: TransportWorkflowState | null): void {
  cachedWorkflowState = state;
  listeners.forEach((cb) => cb(state));
}

export function subscribeTransportWorkflow(cb: (state: TransportWorkflowState | null) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export async function refreshTransportWorkflow(
  step?: number,
  lrId?: number | null,
  invoiceId?: number | null
): Promise<TransportWorkflowState | null> {
  try {
    const res = (await apiClient.getTransportWorkflow({
      step,
      lrId,
      invoiceId,
    })) as TransportWorkflowState;
    publishTransportWorkflow(res);
    return res;
  } catch {
    return cachedWorkflowState;
  }
}

export async function resetTransportWorkflowState(): Promise<TransportWorkflowState | null> {
  try {
    const res = (await apiClient.resetTransportWorkflow()) as TransportWorkflowState;
    publishTransportWorkflow(res);
    return res;
  } catch {
    return cachedWorkflowState;
  }
}

export async function selectTransportWorkflowState(params: {
  lr_id?: number | null;
  invoice_id?: number | null;
}): Promise<TransportWorkflowState | null> {
  try {
    const res = (await apiClient.selectTransportWorkflow(params)) as TransportWorkflowState;
    publishTransportWorkflow(res);
    return res;
  } catch {
    return cachedWorkflowState;
  }
}

export function makeClientRequestId(prefix = "lrwf"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

import type { SaleDraft } from "@/lib/grozi-data";

export type OfflineOperation =
  | {
      id: string;
      businessId: string;
      kind: "stock_adjustment";
      payload: { productId: string; delta: number; reason: string; batchId?: string };
      createdAt: string;
      status: "pending" | "needs_review";
      attempts: number;
    }
  | {
      id: string;
      businessId: string;
      kind: "sale";
      payload: SaleDraft;
      createdAt: string;
      status: "pending" | "needs_review";
      attempts: number;
    };

const storageKey = "grozi-offline-operations-v1";

function canUseStorage() {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

export function listOfflineOperations(businessId?: string): OfflineOperation[] {
  if (!canUseStorage()) return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(storageKey) ?? "[]") as OfflineOperation[];
    return value.filter((operation) => !businessId || operation.businessId === businessId);
  } catch {
    return [];
  }
}

export function enqueueOfflineOperation(
  operation: Omit<OfflineOperation, "id" | "createdAt" | "status" | "attempts">,
): OfflineOperation {
  const queued: OfflineOperation = {
    ...operation,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    status: "pending",
    attempts: 0,
  } as OfflineOperation;
  const all = listOfflineOperations();
  if (!all.some((item) => item.id === queued.id)) {
    persist([...all, queued]);
  }
  return queued;
}

export function removeOfflineOperation(id: string) {
  persist(listOfflineOperations().filter((operation) => operation.id !== id));
}

export function markOfflineOperationForReview(id: string) {
  persist(
    listOfflineOperations().map((operation) =>
      operation.id === id
        ? { ...operation, status: "needs_review" as const, attempts: operation.attempts + 1 }
        : operation,
    ),
  );
}

/**
 * A queue item is removed only after the server operation resolves. Failures remain visible for a
 * merchant to review—this avoids silently retrying a request whose server outcome is uncertain.
 */
export async function flushOfflineOperations(
  businessId: string,
  execute: (operation: OfflineOperation) => Promise<void>,
): Promise<{ synced: number; needsReview: number }> {
  let synced = 0;
  let needsReview = 0;
  for (const operation of listOfflineOperations(businessId).filter(
    (item) => item.status === "pending",
  )) {
    try {
      await execute(operation);
      removeOfflineOperation(operation.id);
      synced += 1;
    } catch {
      markOfflineOperationForReview(operation.id);
      needsReview += 1;
    }
  }
  return { synced, needsReview };
}

function persist(operations: OfflineOperation[]) {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(operations));
  } catch {
    // Storage can be unavailable in private mode or at quota. The caller still owns the live UI state.
  }
}

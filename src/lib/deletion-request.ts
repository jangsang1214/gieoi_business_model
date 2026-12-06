export const OPEN_DELETION_STATUSES = ["pending", "processing"] as const;
export type OpenDeletionStatus = typeof OPEN_DELETION_STATUSES[number];
export function isOpenDeletionStatus(value: unknown): value is OpenDeletionStatus {
  return value === "pending" || value === "processing";
}

const MAX_BYTES = 1024;
type ConfirmationResult = { ok: true } | { ok: false; status: 400 | 413; error: string };

// Bound the actual stream, not just the client-provided Content-Length.
export async function readDeletionConfirmation(request: Request): Promise<ConfirmationResult> {
  const tooLarge = { ok: false, status: 413, error: "Invalid request" } as const;
  const invalid = { ok: false, status: 400, error: "Invalid JSON" } as const;
  if (Number(request.headers.get("content-length") || 0) > MAX_BYTES) return tooLarge;
  if (!request.body) return invalid;
  const reader = request.body.getReader();
  let size = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel().catch(() => undefined);
        return tooLarge;
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    const body: unknown = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body) ||
        !("confirmation" in body) || body.confirmation !== "REQUEST_DELETION") {
      return { ok: false, status: 400, error: "Confirmation required" };
    }
    return { ok: true };
  } catch {
    return invalid;
  } finally {
    reader.releaseLock();
  }
}

export type ErrorCode = "VALIDATION" | "SESSION_EXPIRED" | "FORBIDDEN" | "CONFLICT" | "IDEMPOTENCY_MISMATCH" | "SCHEMA_REPAIR_REQUIRED" | "DEPENDENCY_UNAVAILABLE" | "WRITE_OUTCOME_UNKNOWN" | "INTEGRATION_NOT_CONFIGURED";
const messages: Record<ErrorCode, string> = {
  VALIDATION: "Periksa kolom yang diisi.", SESSION_EXPIRED: "Sesi berakhir. Masuk lagi untuk melanjutkan.", FORBIDDEN: "Data tidak tersedia.", CONFLICT: "Ada perubahan dari perangkat lain. Tinjau sebelum menyimpan.", IDEMPOTENCY_MISMATCH: "Identitas operasi dipakai untuk perubahan yang berbeda.", SCHEMA_REPAIR_REQUIRED: "Struktur database berubah. Workspace dibuka untuk baca sementara.", DEPENDENCY_UNAVAILABLE: "Penyimpanan belum tersedia. Data belum disimpan.", WRITE_OUTCOME_UNKNOWN: "Hasil penyimpanan sedang diperiksa.", INTEGRATION_NOT_CONFIGURED: "Integrasi belum siap. Hubungi pengelola aplikasi.",
};
export function errorEnvelope(code: ErrorCode, requestId: string, operationId?: string) {
  return { code, message: messages[code], request_id: requestId, retryable: code === "DEPENDENCY_UNAVAILABLE", ...(operationId ? { operation_id: operationId } : {}) };
}

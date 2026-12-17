// Shared by the browser upload and /api/extract-bill.
// Vercel rejects request bodies over 4.5 MB before the function runs, and a PDF
// grows by a third when base64-encoded, so PDFs are capped at 3 MB.
export const MAX_PDF_BYTES = 3 * 1024 * 1024;
// About 100k tokens — keeps a CSV inside the extraction model's context window.
export const MAX_CSV_CHARS = 400_000;
export const MAX_EXTRACT_BODY_BYTES = 4_400_000;
export const BILL_ACCEPT = ".csv,.pdf";

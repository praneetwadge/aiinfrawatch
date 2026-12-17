"use client";

import { useCallback, useRef, useState } from "react";
import { readJson } from "@/lib/client/read-json";
import { MAX_CSV_CHARS, MAX_PDF_BYTES } from "@/lib/bill-limits";
import type { GpuFamily, Situation, WorkloadType } from "./compute";

export interface ExtractedBill {
  family: GpuFamily;
  gpuCount: number;
  hoursPerMonth: number;
  situation: Situation;
  workload: WorkloadType;
  monthlySpend: number;
  provider: string;
  confidence: "high" | "medium" | "low";
}

export type BillState =
  | { status: "idle" }
  | { status: "reading"; fileName: string }
  | { status: "done"; fileName: string; data: ExtractedBill; id: number }
  | { status: "error"; fileName: string; error: string };

const MESSAGES = {
  type: "Upload a PDF or CSV bill.",
  tooLarge: "This file is too large. Upload a PDF under 3 MB, or a CSV export of one month’s compute charges.",
  rateLimited: "Too many uploads in a short time. Try again in a few minutes.",
  noGpu: "No GPU charges found in this bill. Use “Describe your project or current setup” to tell us what you run.",
  unreadable: "We couldn’t read this file. Try again, or upload a CSV export from your provider’s billing console.",
  offline: "Couldn’t reach the server. Check your connection and try again.",
};

function readAsBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",", 2)[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function useBillExtraction() {
  const [bill, setBill] = useState<BillState>({ status: "idle" });
  const request = useRef<AbortController | null>(null);
  const sequence = useRef(0);

  const clear = useCallback(() => {
    request.current?.abort();
    request.current = null;
    setBill({ status: "idle" });
  }, []);

  const upload = useCallback(async (file: File) => {
    request.current?.abort();
    const fileName = file.name;
    const name = fileName.toLowerCase();
    const isPdf = file.type === "application/pdf" || name.endsWith(".pdf");
    const isCsv = file.type === "text/csv" || name.endsWith(".csv");
    if (!isPdf && !isCsv) return setBill({ status: "error", fileName, error: MESSAGES.type });
    if (isPdf && file.size > MAX_PDF_BYTES) return setBill({ status: "error", fileName, error: MESSAGES.tooLarge });

    const controller = new AbortController();
    request.current = controller;
    const id = ++sequence.current;
    setBill({ status: "reading", fileName });

    try {
      let body: Record<string, string>;
      if (isPdf) {
        body = { base64: await readAsBase64(file), mediaType: "application/pdf", fileName };
      } else {
        const text = await file.text();
        if (text.length > MAX_CSV_CHARS) return setBill({ status: "error", fileName, error: MESSAGES.tooLarge });
        body = { text, fileName };
      }
      const response = await fetch("/api/extract-bill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const json = await readJson<{ success?: boolean; data?: ExtractedBill; error?: string }>(response);
      if (id !== sequence.current) return;
      if (json?.success && json.data) return setBill({ status: "done", fileName, data: json.data, id });
      const error = response.status === 413 || json?.error === "too_large" ? MESSAGES.tooLarge
        : response.status === 429 ? MESSAGES.rateLimited
          : json?.error === "no_gpu_found" ? MESSAGES.noGpu
            : MESSAGES.unreadable;
      setBill({ status: "error", fileName, error });
    } catch (error) {
      if (controller.signal.aborted || id !== sequence.current) return;
      setBill({ status: "error", fileName, error: error instanceof TypeError ? MESSAGES.offline : MESSAGES.unreadable });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }, []);

  return { bill, upload, clear };
}

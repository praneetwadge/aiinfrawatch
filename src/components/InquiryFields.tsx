"use client";

import { createContext, useContext } from "react";
import { studioInquiryFormId, type InquiryOffering } from "@/lib/studio-inquiry";

/**
 * Planner panels stay mounted while hidden so their choices survive switching routes.
 * Only the visible panel may contribute fields to the inquiry form.
 */
export const InquiryPanelActive = createContext(true);

export interface InquiryDetails {
  offering?: InquiryOffering;
  recommendation?: string;
  choices?: string;
  budget?: string;
  estimate?: string;
}

export default function InquiryFields({ offering, recommendation, choices, budget, estimate }: InquiryDetails) {
  const active = useContext(InquiryPanelActive);
  if (!active) return null;
  const fields = { offering, recommendation, plannerChoices: choices, budget, estimate };
  return <>
    {Object.entries(fields).map(([name, value]) => value
      ? <input key={name} type="hidden" form={studioInquiryFormId} name={name} value={value} />
      : null)}
  </>;
}

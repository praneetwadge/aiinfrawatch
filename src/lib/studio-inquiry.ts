export const studioInquiryFormId = "studio-inquiry-form";
export const inquiryOfferings = ["Workstations", "Cloud", "Infrastructure", "AI Tools & Agents", "Still deciding"] as const;
export type InquiryOffering = (typeof inquiryOfferings)[number];

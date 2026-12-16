export const inquiryOfferings = ["Workstations", "Cloud", "Infrastructure", "Still deciding"] as const;
export type InquiryOffering = (typeof inquiryOfferings)[number];

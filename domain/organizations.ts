import { z } from "zod";

export const organizationSchema = z.object({
  name: z.string().trim().min(2).max(140),
  nameEn: z.string().trim().max(140).optional().default(""),
  disciplineId: z.string().min(1),
  organizationType: z.string().trim().min(2).max(100),
  sizeBand: z.enum(["1–10", "11–50", "51–200", "201–500", "501+"]),
  country: z.string().trim().min(2).max(80),
  city: z.string().trim().min(1).max(80),
  websiteUrl: z.string().url().max(500),
  emailDomain: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/),
  summary: z.string().trim().min(40).max(1500),
  mission: z.string().trim().min(20).max(1500),
  accessibilityStatement: z.string().trim().min(10).max(2000),
  isCulturalSector: z.enum(["1", "0"]).transform((value) => value === "1"),
});

export const verificationRequestSchema = z.object({
  organizationId: z.string().min(1),
  registrationInfo: z.string().trim().min(20).max(2000),
  declaration: z.literal("on"),
});

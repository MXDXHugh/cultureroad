import { z } from "zod";

export const seekerProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80),
  professionalTitle: z.string().trim().min(2).max(120),
  country: z.string().trim().min(2).max(80),
  city: z.string().trim().max(80),
  bio: z.string().trim().min(40).max(2000),
  skills: z.string().trim().max(1000),
  languages: z.string().trim().max(500),
  targetDisciplines: z.array(z.string().min(1).max(80)).max(18).default([]),
  targetFunctions: z.array(z.string().min(1).max(80)).max(18).default([]),
  workModes: z.array(z.enum(["onsite", "hybrid", "remote"])).max(3).default([]),
  employmentTypes: z
    .array(
      z.enum([
        "full_time",
        "part_time",
        "fixed_term",
        "contract",
        "temporary",
        "seasonal",
        "freelance",
        "paid_internship",
      ]),
    )
    .max(8)
    .default([]),
  workAuthorization: z.string().trim().max(500),
  availableFrom: z.string().optional().default(""),
  websiteUrl: z.string().url().max(500).optional().or(z.literal("")),
  visibility: z.enum(["private", "applications_only", "verified_recruiters"]),
});

export const applicationDraftSchema = z.object({
  jobId: z.string().min(1),
  resumeId: z.string().min(1),
  coverLetter: z.string().trim().min(40).max(5000),
});

export const applicationStageSchema = z.object({
  applicationId: z.string().min(1),
  stage: z.enum([
    "new",
    "reviewing",
    "shortlisted",
    "interview",
    "offer",
    "hired",
    "rejected",
    "withdrawn",
  ]),
  reason: z.string().trim().min(5).max(1000),
});

export const recruiterNoteSchema = z.object({
  applicationId: z.string().min(1),
  body: z.string().trim().min(2).max(3000),
});

export const portfolioItemSchema = z.object({
  title: z.string().trim().min(2).max(160),
  role: z.string().trim().max(120).optional().default(""),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
  description: z.string().trim().min(20).max(3000),
  skills: z.string().trim().max(800).optional().default(""),
  videoUrl: z.string().url().max(500).optional().or(z.literal("")),
  externalUrl: z.string().url().max(500).optional().or(z.literal("")),
  sortOrder: z.coerce.number().int().min(0).max(999).default(0),
});

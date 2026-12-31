import { z } from "zod";

export const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(24, "Username must be at most 24 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Only letters, numbers, and underscores are allowed"),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long")
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
  name: z.string().trim().min(1).max(60).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128)
    .regex(/[A-Za-z]/, "Password must contain at least one letter")
    .regex(/[0-9]/, "Password must contain at least one number"),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().max(60).optional().or(z.literal("")),
  bio: z.string().trim().max(500).optional().or(z.literal("")),
  githubUrl: z
    .string()
    .trim()
    .max(200)
    .optional()
    .or(z.literal(""))
    .refine(
      (v) => !v || /^https:\/\/(www\.)?github\.com\/[a-zA-Z0-9-]+\/?$/.test(v),
      "Must be a valid GitHub profile URL (https://github.com/username)"
    ),
  avatarUrl: z
    .string()
    .trim()
    .max(300)
    .optional()
    .or(z.literal(""))
    .refine((v) => !v || /^https:\/\/.+/.test(v), "Avatar URL must start with https://"),
});

export const languageEnum = z.enum(["C", "CPP", "JAVA", "PYTHON", "JAVASCRIPT"]);
export const difficultyEnum = z.enum(["EASY", "MEDIUM", "HARD"]);
export const problemStatusEnum = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const editorialAccessEnum = z.enum(["PUBLIC", "AFTER_SOLVE", "LOCKED"]);
export const testCaseTypeEnum = z.enum(["SAMPLE", "HIDDEN", "EDGE", "LARGE"]);

export const runCodeSchema = z.object({
  problemId: z.string().min(1),
  language: languageEnum,
  sourceCode: z.string().min(1, "Code cannot be empty").max(100_000, "Code is too large"),
  customInput: z.string().max(50_000).optional(),
  contestId: z.string().optional(),
});

export const submitCodeSchema = z.object({
  problemId: z.string().min(1),
  language: languageEnum,
  sourceCode: z.string().min(1, "Code cannot be empty").max(100_000, "Code is too large"),
  contestId: z.string().optional(),
});

export const problemInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(/^[a-z0-9-]+$/, "Slug must contain lowercase letters, numbers, and hyphens"),
  difficulty: difficultyEnum,
  status: problemStatusEnum.default("PUBLISHED"),
  description: z.string().min(10),
  inputFormat: z.string().min(1),
  outputFormat: z.string().min(1),
  constraints: z.string().min(1),
  hints: z.array(z.string().max(500)).default([]),
  editorial: z.string().optional().nullable(),
  editorialAccess: editorialAccessEnum.default("AFTER_SOLVE"),
  starterCode: z.object({
    C: z.string(),
    CPP: z.string(),
    JAVA: z.string(),
    PYTHON: z.string(),
    JAVASCRIPT: z.string(),
  }),
  topicIds: z.array(z.string()).default([]),
  companyTags: z.array(z.string().trim().max(40)).default([]),
  timeLimitMs: z.number().int().min(500).max(10000).default(2000),
  memoryLimitKb: z.number().int().min(65536).max(524288).default(262144),
  isFeatured: z.boolean().default(false),
});

export const testCaseInputSchema = z.object({
  type: testCaseTypeEnum.default("HIDDEN"),
  input: z.string().max(200_000),
  expectedOutput: z.string().max(200_000),
  explanation: z.string().max(2000).optional().nullable(),
  order: z.number().int().min(0).default(0),
  weight: z.number().int().min(1).max(100).default(1),
});

export const contestInputSchema = z.object({
  title: z.string().trim().min(3).max(120),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(/^[a-z0-9-]+$/),
  description: z.string().min(10),
  rules: z.string().min(5),
  startTime: z.string().datetime(),
  endTime: z.string().datetime(),
  isPublished: z.boolean().default(true),
  problems: z
    .array(
      z.object({
        problemId: z.string().min(1),
        label: z.string().trim().min(1).max(4),
        points: z.number().int().min(10).max(2000),
        order: z.number().int().min(0).default(0),
      })
    )
    .default([]),
});

export const discussionInputSchema = z.object({
  title: z.string().trim().min(5, "Title must be at least 5 characters").max(160),
  content: z.string().trim().min(10, "Content must be at least 10 characters").max(20_000),
  problemId: z.string().optional().nullable(),
  tags: z.array(z.string().trim().min(1).max(30)).max(5).default([]),
});

export const commentInputSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(5000),
  parentId: z.string().optional().nullable(),
});

export const reportInputSchema = z.object({
  targetType: z.enum(["DISCUSSION", "COMMENT"]),
  targetId: z.string().min(1),
  reason: z.enum(["SPAM", "HARASSMENT", "PLAGIARISM", "SPOILER", "OFF_TOPIC", "OTHER"]),
  details: z.string().trim().max(1000).optional(),
});

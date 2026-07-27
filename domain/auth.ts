import { z } from "zod";

export const registrationSchema = z
  .object({
    displayName: z.string().trim().min(2, "姓名至少需要 2 个字符").max(80),
    email: z.string().trim().toLowerCase().email("请输入有效邮箱").max(254),
    password: z
      .string()
      .min(12, "密码至少需要 12 个字符")
      .max(128)
      .regex(/[a-z]/, "密码需要包含小写字母")
      .regex(/[A-Z]/, "密码需要包含大写字母")
      .regex(/[0-9]/, "密码需要包含数字"),
    role: z.enum(["seeker", "recruiter"]),
    terms: z.literal("on", { message: "请阅读并同意服务条款与隐私政策" }),
    turnstileToken: z.string().optional(),
  })
  .strict();

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(128),
  returnTo: z.string().optional().default("/dashboard"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20).max(200),
    password: z
      .string()
      .min(12)
      .max(128)
      .regex(/[a-z]/)
      .regex(/[A-Z]/)
      .regex(/[0-9]/),
    confirmPassword: z.string(),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "两次密码输入不一致",
  });

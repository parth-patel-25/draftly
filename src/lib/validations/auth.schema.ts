import { z } from "zod"

export const demoLoginSchema = z.object({
  userId: z.string().trim().min(1, "Choose a demo account"),
})

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address")
    .email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
})

export type LoginInput = z.infer<typeof loginSchema>

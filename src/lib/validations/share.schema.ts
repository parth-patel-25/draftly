import { z } from "zod"

export const sharePermissionSchema = z.enum(["viewer", "editor"], {
  error: "Choose viewer or editor access",
})

export const shareDocumentSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter the email of the person you want to invite")
    .max(254, "Email is too long")
    .email("Enter a valid email address")
    .transform((value) => value.toLowerCase()),
  permission: sharePermissionSchema,
})

export type ShareDocumentInput = z.infer<typeof shareDocumentSchema>

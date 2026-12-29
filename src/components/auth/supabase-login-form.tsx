"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRightIcon, Loader2Icon } from "lucide-react"
import { useForm, type FieldErrors } from "react-hook-form"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { API_ROUTES } from "@/lib/api/routes"
import { ROUTES } from "@/lib/routes"
import { loginSchema, type LoginInput } from "@/lib/validations"

export function SupabaseLoginForm() {
  const [formError, setFormError] = useState<string | null>(null)
  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })
  const { errors, isSubmitting } = form.formState

  async function onSubmit(values: LoginInput) {
    setFormError(null)
    try {
      const response = await fetch(API_ROUTES.auth.login, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      })
      const payload = (await response.json().catch(() => null)) as {
        error?: { message?: string }
      } | null
      if (!response.ok) {
        throw new Error(payload?.error?.message ?? "Could not sign in")
      }
      window.location.assign(ROUTES.dashboard)
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not sign in"
      setFormError(message)
      toast.error(message)
    }
  }

  function onInvalid(fieldErrors: FieldErrors<LoginInput>) {
    const first = Object.values(fieldErrors)[0]
    toast.error(first?.message ?? "Please check the highlighted fields")
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} noValidate className="flex flex-col gap-5">
      <FieldGroup className="gap-5">
        <Field data-invalid={Boolean(errors.email)}>
          <FieldLabel htmlFor="login-email">Email address</FieldLabel>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            aria-invalid={Boolean(errors.email)}
            {...form.register("email")}
          />
          <FieldError errors={[errors.email]} />
        </Field>
        <Field data-invalid={Boolean(errors.password)}>
          <FieldLabel htmlFor="login-password">Password</FieldLabel>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            aria-invalid={Boolean(errors.password)}
            {...form.register("password")}
          />
          <FieldError errors={[errors.password]} />
        </Field>
      </FieldGroup>

      {formError && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}

      <Button type="submit" size="lg" disabled={isSubmitting} className="w-full">
        {isSubmitting ? (
          <Loader2Icon data-icon="inline-start" className="animate-spin" />
        ) : (
          <ArrowRightIcon data-icon="inline-end" />
        )}
        {isSubmitting ? "Signing in…" : "Sign in to Draftly"}
      </Button>
    </form>
  )
}

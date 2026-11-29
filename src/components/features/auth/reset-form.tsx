"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { PasswordInput } from "@/components/ui/password-input";
import { authErrorMessage } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase/client";
import { AuthCard, Notice } from "./auth-card";

const schema = z
  .object({
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/\d/, "Include at least one number."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match." });
type Values = z.infer<typeof schema>;

export function ResetForm() {
  const router = useRouter();
  const [session, setSession] = useState<"checking" | "ok" | "missing">("checking");
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  // The emailed link lands on /auth/callback, which creates a short-lived recovery session.
  useEffect(() => {
    getSupabase()
      .auth.getSession()
      .then(({ data }) => setSession(data.session ? "ok" : "missing"))
      .catch(() => setSession("missing"));
  }, []);

  const onSubmit = async ({ password }: Values) => {
    setError(null);
    try {
      const { error } = await getSupabase().auth.updateUser({ password });
      if (error) return setError(authErrorMessage(error));
      toast.success("Password updated.");
      router.replace("/dashboard");
    } catch (e) {
      setError(authErrorMessage(e as Error));
    }
  };

  if (session === "checking") return <Skeleton className="h-64" />;
  if (session === "missing") {
    return (
      <AuthCard title="Link expired" description="This reset link is invalid or has expired.">
        <Button asChild size="lg" className="w-full">
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="New password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters, with a letter and a number.">
          <PasswordInput id="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm" error={errors.confirm?.message}>
          <PasswordInput id="confirm" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register("confirm")} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}

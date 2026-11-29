"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { authErrorMessage, callbackUrl, safeNext } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase/client";
import { AuthCard, Notice } from "./auth-card";
import { GoogleButton, OrDivider } from "./google-button";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
type Values = z.infer<typeof schema>;

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState<{ message: string; unverified?: boolean } | null>(null);
  const [resending, setResending] = useState(false);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: Values) => {
    setError(null);
    try {
      const { error } = await getSupabase().auth.signInWithPassword(values);
      if (error) return setError({ message: authErrorMessage(error), unverified: error.code === "email_not_confirmed" });
      router.replace(next);
      router.refresh();
    } catch (e) {
      setError({ message: authErrorMessage(e as Error) });
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      const { error } = await getSupabase().auth.resend({ type: "signup", email: getValues("email"), options: { emailRedirectTo: callbackUrl("/onboarding") } });
      if (error) throw error;
      toast.success("Verification email sent.");
    } catch (e) {
      toast.error(authErrorMessage(e as Error));
    } finally {
      setResending(false);
    }
  };

  const reason = params.get("reason");
  return (
    <AuthCard
      title="Welcome back"
      description="Log in to see today's intake."
      footer={
        <>
          New here?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <div className="space-y-4">
        {reason === "expired" && <Notice tone="info">Your session expired. Please log in again.</Notice>}
        {params.get("error") === "callback" && <Notice tone="error">That link is invalid or has expired. Try again.</Notice>}
        <GoogleButton next={next} onError={(message) => setError({ message })} />
      </div>
      <OrDivider />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && (
          <Notice tone="error">
            {error.message}
            {error.unverified && (
              <button type="button" onClick={resend} disabled={resending} className="ml-1.5 font-medium underline">
                {resending ? "Sending..." : "Resend email"}
              </button>
            )}
          </Notice>
        )}
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} aria-describedby={errors.email ? "email-error" : undefined} {...register("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="current-password" aria-invalid={!!errors.password} aria-describedby={errors.password ? "password-error" : undefined} {...register("password")} />
        </Field>
        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm font-medium text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Log in
        </Button>
      </form>
    </AuthCard>
  );
}

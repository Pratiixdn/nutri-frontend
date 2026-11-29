"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { authErrorMessage, callbackUrl } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase/client";
import { AuthCard, Notice } from "./auth-card";
import { GoogleButton, OrDivider } from "./google-button";

const schema = z
  .object({
    fullName: z.string().trim().max(80).optional(),
    email: z.string().trim().email("Enter a valid email address."),
    password: z
      .string()
      .min(8, "Use at least 8 characters.")
      .regex(/[A-Za-z]/, "Include at least one letter.")
      .regex(/\d/, "Include at least one number."),
    confirm: z.string(),
    terms: z.boolean().refine((v) => v, "Accept the terms to continue."),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don't match." });
type Values = z.infer<typeof schema>;

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { terms: false } });

  const onSubmit = async (v: Values) => {
    setError(null);
    try {
      const { data, error } = await getSupabase().auth.signUp({
        email: v.email,
        password: v.password,
        options: { emailRedirectTo: callbackUrl("/onboarding"), data: v.fullName ? { full_name: v.fullName } : undefined },
      });
      if (error) return setError(authErrorMessage(error));
      if (data.session) return router.replace("/onboarding"); // email confirmation disabled in Supabase
      // No session: confirmation required. Same message whether or not the email already exists (no account enumeration).
      setSentTo(v.email);
    } catch (e) {
      setError(authErrorMessage(e as Error));
    }
  };

  const resend = async () => {
    try {
      const { error } = await getSupabase().auth.resend({ type: "signup", email: sentTo ?? "", options: { emailRedirectTo: callbackUrl("/onboarding") } });
      if (error) throw error;
      toast.success("Verification email sent again.");
    } catch (e) {
      toast.error(authErrorMessage(e as Error));
    }
  };

  if (sentTo) {
    return (
      <div className="animate-fade-up text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
          <MailCheck className="size-6" aria-hidden />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-2 text-muted-foreground">
          We sent a verification link to <span className="font-medium text-foreground">{sentTo}</span>. Open it to finish creating your account.
        </p>
        <Button variant="outline" className="mt-6" onClick={resend}>
          Resend email
        </Button>
        <p className="mt-6 text-sm text-muted-foreground">
          Wrong address?{" "}
          <button className="font-medium text-primary hover:underline" onClick={() => setSentTo(null)}>
            Go back
          </button>
        </p>
      </div>
    );
  }

  return (
    <AuthCard
      title="Create your account"
      description="Free to start. Takes about two minutes."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <GoogleButton next="/onboarding" onError={setError} />
      <OrDivider />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {error && <Notice tone="error">{error}</Notice>}
        <Field label="Name" htmlFor="fullName" optional error={errors.fullName?.message}>
          <Input id="fullName" autoComplete="name" {...register("fullName")} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters, with a letter and a number.">
          <PasswordInput id="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm?.message}>
          <PasswordInput id="confirm" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register("confirm")} />
        </Field>
        <div>
          <label className="flex items-start gap-2.5 text-sm">
            <input type="checkbox" className="mt-0.5 size-4 accent-[var(--primary)]" aria-invalid={!!errors.terms} {...register("terms")} />
            <span>
              I am 18 or older and agree to the{" "}
              <Link href="/terms" className="font-medium text-primary hover:underline" target="_blank">
                Terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="font-medium text-primary hover:underline" target="_blank">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {errors.terms && (
            <p role="alert" className="mt-1.5 text-sm text-destructive">
              {errors.terms.message}
            </p>
          )}
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}

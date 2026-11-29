"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { PageHeader } from "@/components/shared/page-header";
import { QueryBoundary } from "@/components/shared/states";
import { useAuth } from "@/providers/auth-provider";
import { useDeleteAccount, useProfile, useUpdateProfile } from "@/lib/api/hooks";
import type { Budget, Profile, ProfilePatch } from "@/lib/api/schemas";
import { authErrorMessage } from "@/lib/auth";
import { goalLabel } from "@/lib/nutrition";
import { detectTimeZone } from "@/lib/time";
import { formatHeight, formatWeight } from "@/lib/units";
import { getSupabase } from "@/lib/supabase/client";

const DIETS = ["Vegetarian", "Vegan", "Pescatarian", "Halal", "Kosher", "Gluten-free", "Dairy-free", "Low-carb"];

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

/** Saves a patch on change and toasts; the global handler reports failures. */
function useSave() {
  const update = useUpdateProfile();
  const save = (patch: ProfilePatch, message = "Saved.") => update.mutate(patch, { onSuccess: () => toast.success(message) });
  return { save, saving: update.isPending };
}

function TagEditor({ id, label, values, onChange, placeholder }: { id: string; label: string; values: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (v && !values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]);
    setDraft("");
  };
  return (
    <Field label={label} htmlFor={id}>
      <div className="flex gap-2">
        <Input
          id={id}
          value={draft}
          placeholder={placeholder}
          maxLength={40}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={add} disabled={!draft.trim()}>
          Add
        </Button>
      </div>
      {values.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {values.map((v) => (
            <li key={v}>
              <Badge className="gap-1 pr-1">
                {v}
                <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="rounded-full p-0.5 hover:bg-foreground/10">
                  <X className="size-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Field>
  );
}

function Preferences({ p }: { p: Profile }) {
  const { save } = useSave();
  return (
    <Section title="Food preferences" description="Meal plans and suggestions respect these.">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Dietary preferences</legend>
        <div className="flex flex-wrap gap-2">
          {DIETS.map((d) => {
            const on = p.dietaryPreferences.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => save({ dietaryPreferences: on ? p.dietaryPreferences.filter((x) => x !== d) : [...p.dietaryPreferences, d] })}
                className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${on ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted"}`}
              >
                {d}
              </button>
            );
          })}
        </div>
      </fieldset>
      <TagEditor id="allergies" label="Allergies and foods to avoid" values={p.allergies} onChange={(allergies) => save({ allergies })} placeholder="e.g. Peanuts" />
      <Field label="Food budget" htmlFor="budget" optional>
        <Select id="budget" value={p.budget ?? ""} onChange={(e) => save({ budget: (e.target.value || null) as Budget | null })}>
          <option value="">No preference</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
        </Select>
      </Field>
    </Section>
  );
}

function Region({ p }: { p: Profile }) {
  const { save } = useSave();
  const device = useMemo(() => detectTimeZone(), []);
  const zones = useMemo(() => {
    const list = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
    return list.includes(p.timezone) ? list : [p.timezone, ...list];
  }, [p.timezone]);
  return (
    <Section title="Units and time zone" description="Your daily totals reset at midnight in this time zone.">
      <div>
        <p className="mb-2 text-sm font-medium">Units</p>
        <Segmented
          legend="Units"
          value={p.units}
          onChange={(units) => save({ units })}
          options={[
            { value: "metric", label: "Metric (kg, cm)" },
            { value: "imperial", label: "Imperial (lb, ft)" },
          ]}
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium">Use my device time zone</p>
          <p className="text-sm text-muted-foreground">Currently {device}</p>
        </div>
        <Switch checked={p.timezoneAuto} onCheckedChange={(timezoneAuto) => save(timezoneAuto ? { timezoneAuto, timezone: device } : { timezoneAuto })} aria-label="Use device time zone" />
      </div>
      {!p.timezoneAuto && (
        <Field label="Time zone" htmlFor="tz">
          <Select id="tz" value={p.timezone} onChange={(e) => save({ timezone: e.target.value })}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replaceAll("_", " ")}
              </option>
            ))}
          </Select>
        </Field>
      )}
    </Section>
  );
}

function Notifications({ p }: { p: Profile }) {
  const { save } = useSave();
  const row = (key: "mealReminders" | "weeklySummary", title: string, desc: string) => (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{desc}</p>
      </div>
      <Switch checked={p.notifications[key]} onCheckedChange={(v) => save({ notifications: { ...p.notifications, [key]: v } })} aria-label={title} />
    </div>
  );
  return (
    <Section title="Notifications">
      {row("mealReminders", "Meal reminders", "A nudge to log your meals.")}
      {row("weeklySummary", "Weekly summary", "Your progress, once a week.")}
    </Section>
  );
}

function Security({ email }: { email: string | null }) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const tooShort = pw.length > 0 && pw.length < 8;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return;
    setBusy(true);
    const { error } = await getSupabase().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return void toast.error(authErrorMessage(error));
    setPw("");
    toast.success("Password updated.");
  };
  return (
    <Section title="Account security" description={email ?? undefined}>
      <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field label="New password" htmlFor="new-pw" error={tooShort ? "Use at least 8 characters." : undefined} hint="Accounts that sign in with Google have no password until you set one.">
          <PasswordInput id="new-pw" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Button type="submit" loading={busy} disabled={pw.length < 8}>
          Update password
        </Button>
      </form>
    </Section>
  );
}

function DeleteAccount() {
  const router = useRouter();
  const { signOut } = useAuth();
  const del = useDeleteAccount();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const run = async () => {
    try {
      await del.mutateAsync();
    } catch {
      return; // error toast already shown; nothing was deleted
    }
    await signOut();
    router.replace("/");
  };
  return (
    <Section title="Delete account" description="Permanently deletes your profile, food diary, plans and chat history. This can't be undone.">
      <Button variant="destructive" onClick={() => setOpen(true)}>
        <Trash2 /> Delete my account
      </Button>
      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setConfirm(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>All your data will be erased. Type DELETE to confirm.</DialogDescription>
          </DialogHeader>
          <Input aria-label="Type DELETE to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
          <Button variant="destructive" size="lg" className="w-full" loading={del.isPending} disabled={confirm !== "DELETE"} onClick={run}>
            Permanently delete
          </Button>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

function Appearance() {
  const { theme, setTheme } = useTheme();
  return (
    <Section title="Appearance">
      <Segmented
        legend="Theme"
        value={(theme as "light" | "dark" | "system") ?? "light"}
        onChange={setTheme}
        options={[
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
          { value: "system", label: "System" },
        ]}
      />
    </Section>
  );
}

export function SettingsView() {
  const profile = useProfile();
  const { user } = useAuth();
  return (
    <>
      <PageHeader title="Settings" />
      <QueryBoundary query={profile} skeleton={<div className="space-y-4" aria-busy><Skeleton className="h-40" /><Skeleton className="h-60" /></div>}>
        {(p) => (
          <div className="mx-auto max-w-2xl space-y-4">
            <Section title="Personal info and goal" description="Changing these recalculates your calorie and macro targets.">
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                {[
                  ["Goal", p.goal ? goalLabel[p.goal] : "–"],
                  ["Age", p.age !== null ? String(p.age) : "–"],
                  ["Height", p.heightCm !== null ? formatHeight(p.heightCm, p.units) : "–"],
                  ["Weight", p.currentWeightKg !== null ? formatWeight(p.currentWeightKg, p.units) : "–"],
                  ["Target weight", p.targetWeightKg !== null ? formatWeight(p.targetWeightKg, p.units) : "Not set"],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
              <Button asChild variant="outline">
                <Link href="/onboarding?edit=1">Edit personal info and goal</Link>
              </Button>
            </Section>
            <Preferences p={p} />
            <Region p={p} />
            <Notifications p={p} />
            <Appearance />
            <Security email={user?.email ?? p.email} />
            <DeleteAccount />
          </div>
        )}
      </QueryBoundary>
    </>
  );
}

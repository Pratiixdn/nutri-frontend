/** Only allow same-origin relative redirects (blocks open-redirect via ?next=https://evil.com). */
export const safeNext = (next: string | null | undefined, fallback = "/dashboard") =>
  next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;

export function authErrorMessage(e: { message: string; code?: string; status?: number }): string {
  switch (e.code) {
    case "invalid_credentials":
      return "Incorrect email or password.";
    case "email_not_confirmed":
      return "Please verify your email first. Check your inbox for the link.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Try logging in.";
    case "weak_password":
      return "That password is too weak. Use at least 8 characters with letters and numbers.";
    case "same_password":
      return "Choose a password different from your current one.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return "Too many attempts. Wait a minute and try again.";
  }
  if (e.status === 429) return "Too many attempts. Wait a minute and try again.";
  if (/invalid login credentials/i.test(e.message)) return "Incorrect email or password.";
  if (/fetch|network/i.test(e.message)) return "Can't reach the server. Check your connection and try again.";
  return e.message || "Something went wrong. Try again.";
}

/** Browser only. Where Supabase email links and OAuth send the user back to. */
export const callbackUrl = (next: string) =>
  `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Mail } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { FieldError, Hint, Input, Label } from "@/components/ui/Field";
import { PasswordField } from "@/components/ui/PasswordField";
import { requestResetCode, resetPassword } from "@/features/auth/api/passwordReset";
import { PASSWORD_RULE } from "@/features/auth/lib/passwordRules";
import {
  RESET_DONE_PARAM,
  cleanCode,
  codeSentMessage,
  emailProblem,
  resetProblems,
  type ResetFields,
} from "@/features/auth/lib/resetForm";

type Step = "email" | "code";

const SOMETHING_WRONG = "Something went wrong. Please try again.";

/**
 * 4.2 "Forgot password": the email gets a 6-digit code (step 1), then the code and a new
 * password set it (step 2), and the login page says it worked. Every device the person was
 * signed in on is signed out.
 */
export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [fields, setFields] = useState<ResetFields>({ code: "", password: "", confirm: "" });
  const [problems, setProblems] = useState<Partial<Record<"email" | keyof ResetFields, string>>>(
    {},
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // As on the login page: nothing submits until React has taken over the form.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  // Opened from the login page with the address already typed: carry it over.
  useEffect(() => {
    const given = new URLSearchParams(window.location.search).get("email");
    if (given) setEmail(given);
  }, []);

  async function sendCode(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    const problem = emailProblem(email);
    setProblems(problem ? { email: problem } : {});
    if (problem) return;
    setBusy(true);
    try {
      await requestResetCode(email);
      setNotice(codeSentMessage(email));
      setStep("code");
    } catch {
      setError(SOMETHING_WRONG);
    } finally {
      setBusy(false);
    }
  }

  async function setNewPassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const found = resetProblems(fields);
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    try {
      const outcome = await resetPassword({
        email,
        code: cleanCode(fields.code),
        newPassword: fields.password,
      });
      if (outcome.ok) {
        window.location.href = `/auth/login?${RESET_DONE_PARAM}=1`;
        return;
      }
      if (outcome.reason === "WEAK_PASSWORD") setProblems({ password: outcome.message });
      else setError(outcome.message);
    } catch {
      setError(SOMETHING_WRONG);
    } finally {
      setBusy(false);
    }
  }

  function edit(name: keyof ResetFields, value: string) {
    setFields((f) => ({ ...f, [name]: value }));
    setProblems((p) => ({ ...p, [name]: undefined }));
  }

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-panel px-4 py-10">
      <div className="w-full max-w-sm">
        <Link
          href="/auth/login"
          className="inline-flex items-center gap-1.5 text-sm text-quiet hover:text-body hover:underline"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to sign in
        </Link>

        <h1 className="mt-8 text-3xl font-bold tracking-tight text-primary">Forgot password</h1>
        <p className="mt-3 text-sm leading-6 text-soft">
          {step === "email"
            ? "Enter the email you sign in with. We will email you a 6-digit code to set a new password."
            : "Enter the code from the email and choose a new password."}
        </p>

        {notice && step === "code" && (
          <div
            role="status"
            className="mt-6 rounded-lg border border-working-edge bg-working-wash px-3.5 py-2.5 text-sm text-working-ink"
          >
            {notice}
          </div>
        )}
        {error && (
          <div
            role="alert"
            className="mt-6 rounded-lg border border-attention-edge bg-attention-wash px-3.5 py-2.5 text-sm text-attention"
          >
            {error}
          </div>
        )}

        {step === "email" ? (
          <form method="post" onSubmit={sendCode} noValidate className="mt-8 space-y-6">
            <div>
              <Label htmlFor="reset-email">Email</Label>
              <div className="relative mt-1.5">
                <Mail
                  aria-hidden
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-quiet"
                />
                <Input
                  id="reset-email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setProblems({});
                  }}
                  invalid={!!problems.email}
                  aria-describedby={problems.email ? "reset-email-error" : undefined}
                  className="pl-9"
                />
              </div>
              {problems.email && (
                <FieldError id="reset-email-error" role="alert">
                  {problems.email}
                </FieldError>
              )}
            </div>
            <Button type="submit" variant="primary" className="w-full" disabled={busy || !hydrated}>
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Sending…
                </>
              ) : (
                "Send code"
              )}
            </Button>
          </form>
        ) : (
          <form method="post" onSubmit={setNewPassword} noValidate className="mt-8 space-y-6">
            <div>
              <Label htmlFor="reset-code">Code</Label>
              <Input
                id="reset-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={12}
                placeholder="6-digit code"
                value={fields.code}
                onChange={(e) => edit("code", e.target.value)}
                invalid={!!problems.code}
                aria-describedby={problems.code ? "reset-code-error" : undefined}
                className="mt-1.5 tracking-[0.3em]"
              />
              {problems.code && (
                <FieldError id="reset-code-error" role="alert">
                  {problems.code}
                </FieldError>
              )}
            </div>
            <div>
              <Label htmlFor="reset-password">New password</Label>
              <PasswordField
                id="reset-password"
                autoComplete="new-password"
                value={fields.password}
                onChange={(e) => edit("password", e.target.value)}
                invalid={!!problems.password}
                aria-describedby="reset-password-hint"
              />
              <Hint id="reset-password-hint" error={problems.password}>
                {problems.password ?? PASSWORD_RULE}
              </Hint>
            </div>
            <div>
              <Label htmlFor="reset-confirm">New password again</Label>
              <PasswordField
                id="reset-confirm"
                autoComplete="new-password"
                value={fields.confirm}
                onChange={(e) => edit("confirm", e.target.value)}
                invalid={!!problems.confirm}
                aria-describedby={problems.confirm ? "reset-confirm-error" : undefined}
              />
              {problems.confirm && (
                <FieldError id="reset-confirm-error" role="alert">
                  {problems.confirm}
                </FieldError>
              )}
            </div>
            <p className="text-xs text-quiet">
              This signs you out on every device. Sign in again with the new password.
            </p>
            <Button type="submit" variant="primary" className="w-full" disabled={busy || !hydrated}>
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Saving…
                </>
              ) : (
                "Set new password"
              )}
            </Button>
            <div className="flex items-center justify-between text-sm">
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setFields({ code: "", password: "", confirm: "" });
                  void sendCode();
                }}
              >
                Send a new code
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setStep("email");
                  setNotice(null);
                  setError(null);
                  setProblems({});
                }}
              >
                Use another email
              </Button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

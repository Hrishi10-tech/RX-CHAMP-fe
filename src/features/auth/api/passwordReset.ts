import axios from "axios";

import { apiClient, type ApiResponse } from "@/lib/api";

/** Why a reset was refused, as the API says it (400 with these codes). */
export type ResetFailure =
  | "RESET_CODE_INVALID"
  | "RESET_TOO_MANY_TRIES"
  | "WEAK_PASSWORD"
  | "OTHER";

export type ResetOutcome = { ok: true } | { ok: false; reason: ResetFailure; message: string };

const FALLBACK = "Something went wrong. Please try again.";

/**
 * 4.2 "Forgot password", step 1: the API emails a 6-digit code. It answers the same
 * whether or not the email has an account, so this only fails on a network or server error.
 */
export async function requestResetCode(email: string): Promise<void> {
  const { data } = await apiClient.post<ApiResponse<{ sent: true }>>(
    "/api/v1/auth/forgot-password",
    { email: email.trim() },
  );
  if (!data.success) throw new Error(data.message ?? FALLBACK);
}

/**
 * Step 2: the code and a new password. Success signs the person out everywhere; they
 * then sign in with the new password. A refusal comes back as an outcome, not a throw,
 * with the API's own sentence.
 */
export async function resetPassword(input: {
  email: string;
  code: string;
  newPassword: string;
}): Promise<ResetOutcome> {
  try {
    const { data } = await apiClient.post<ApiResponse<{ reset: true }>>(
      "/api/v1/auth/reset-password",
      { email: input.email.trim(), code: input.code.trim(), newPassword: input.newPassword },
    );
    if (data.success) return { ok: true };
    return { ok: false, reason: "OTHER", message: data.message ?? FALLBACK };
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 400) {
      const body = err.response.data as
        | { message?: string; error?: { code?: string; message?: string } }
        | undefined;
      const code = body?.error?.code;
      const reason: ResetFailure =
        code === "RESET_CODE_INVALID" || code === "RESET_TOO_MANY_TRIES" || code === "WEAK_PASSWORD"
          ? code
          : "OTHER";
      return { ok: false, reason, message: body?.error?.message ?? body?.message ?? FALLBACK };
    }
    throw err;
  }
}

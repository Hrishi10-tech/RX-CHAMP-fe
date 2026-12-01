import { newPasswordProblem } from "./passwordRules";

/** 4.2: the login page shows "Password changed" when it is opened with this. */
export const RESET_DONE_PARAM = "reset";

/** What the login page says after a reset. */
export const RESET_DONE_MESSAGE = "Password changed. Sign in with your new password.";

/** What step 1 says once a code was asked for (the same whether or not the email has an account). */
export function codeSentMessage(email: string): string {
  return `If ${email.trim()} has an RX Vision account, we sent it a 6-digit code. It works for 15 minutes. Check spam if it is not there.`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailProblem(email: string): string | null {
  const value = email.trim();
  if (!value) return "Enter your email address.";
  if (!EMAIL.test(value)) return "Enter a valid email address.";
  return null;
}

/** The code as the API wants it: digits only, so "482 913" works. */
export function cleanCode(code: string): string {
  return code.replace(/\D+/g, "");
}

export function codeProblem(code: string): string | null {
  const digits = cleanCode(code);
  if (!digits) return "Enter the 6-digit code from the email.";
  if (digits.length !== 6) return "The code has 6 digits.";
  return null;
}

export interface ResetFields {
  code: string;
  password: string;
  confirm: string;
}

/** Each field's problem, or an empty object when the form can be sent. */
export function resetProblems(f: ResetFields): Partial<Record<keyof ResetFields, string>> {
  const out: Partial<Record<keyof ResetFields, string>> = {};
  const code = codeProblem(f.code);
  if (code) out.code = code;
  const password = newPasswordProblem(f.password);
  if (password) out.password = password;
  else if (f.confirm !== f.password) out.confirm = "The two passwords are not the same.";
  return out;
}

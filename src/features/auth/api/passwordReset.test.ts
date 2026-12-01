import { AxiosError, AxiosHeaders } from "axios";

import { requestResetCode, resetPassword } from "@/features/auth/api/passwordReset";
import {
  cleanCode,
  codeProblem,
  codeSentMessage,
  emailProblem,
  resetProblems,
} from "@/features/auth/lib/resetForm";
import { apiClient } from "@/lib/api/client";

jest.mock("@/lib/api/client", () => ({
  apiClient: { post: jest.fn() },
  refreshAccessToken: jest.fn(),
}));

const post = (apiClient as unknown as { post: jest.Mock }).post;

function failure(status: number, code: string, message: string): AxiosError {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError(message, String(status), config, null, {
    status,
    statusText: "",
    headers: {},
    config,
    data: { success: false, message, error: { code, message } },
  });
}

describe("forgot password API (4.2)", () => {
  beforeEach(() => post.mockReset());

  it("asks for a code with the trimmed email", async () => {
    post.mockResolvedValueOnce({ data: { success: true, data: { sent: true } } });
    await requestResetCode("  uma@acme.test ");
    expect(post).toHaveBeenCalledWith("/api/v1/auth/forgot-password", { email: "uma@acme.test" });
  });

  it("sends the code and new password, and says it worked", async () => {
    post.mockResolvedValueOnce({ data: { success: true, data: { reset: true } } });
    await expect(
      resetPassword({ email: "uma@acme.test", code: "482913", newPassword: "new-password" }),
    ).resolves.toEqual({ ok: true });
    expect(post).toHaveBeenCalledWith("/api/v1/auth/reset-password", {
      email: "uma@acme.test",
      code: "482913",
      newPassword: "new-password",
    });
  });

  it.each(["RESET_CODE_INVALID", "RESET_TOO_MANY_TRIES", "WEAK_PASSWORD"] as const)(
    "a %s refusal comes back with the API's sentence",
    async (code) => {
      post.mockRejectedValueOnce(failure(400, code, "Said by the API."));
      await expect(
        resetPassword({ email: "uma@acme.test", code: "000000", newPassword: "new-password" }),
      ).resolves.toEqual({ ok: false, reason: code, message: "Said by the API." });
    },
  );

  it("a server failure is thrown, not shown as a wrong code", async () => {
    post.mockRejectedValueOnce(failure(500, "INTERNAL", "Boom"));
    await expect(
      resetPassword({ email: "uma@acme.test", code: "000000", newPassword: "new-password" }),
    ).rejects.toBeInstanceOf(AxiosError);
  });
});

describe("forgot password form rules (4.2)", () => {
  it("checks the email", () => {
    expect(emailProblem("")).toBe("Enter your email address.");
    expect(emailProblem("uma")).toBe("Enter a valid email address.");
    expect(emailProblem(" uma@acme.test ")).toBeNull();
  });

  it("reads a code typed with spaces, and wants 6 digits", () => {
    expect(cleanCode(" 482 913 ")).toBe("482913");
    expect(codeProblem("")).toBe("Enter the 6-digit code from the email.");
    expect(codeProblem("4829")).toBe("The code has 6 digits.");
    expect(codeProblem("482 913")).toBeNull();
  });

  it("wants a long enough password, typed the same twice", () => {
    expect(resetProblems({ code: "482913", password: "short", confirm: "short" })).toEqual({
      password: "Use at least 8 characters.",
    });
    expect(
      resetProblems({ code: "482913", password: "new-password", confirm: "new-passw0rd" }),
    ).toEqual({ confirm: "The two passwords are not the same." });
    expect(
      resetProblems({ code: "482913", password: "new-password", confirm: "new-password" }),
    ).toEqual({});
  });

  it("never says whether the email has an account", () => {
    expect(codeSentMessage("uma@acme.test")).toMatch(/^If uma@acme.test has an RX Vision account/);
  });
});

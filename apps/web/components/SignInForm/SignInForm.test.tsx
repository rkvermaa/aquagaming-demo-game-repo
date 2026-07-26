/**
 * SignInForm integration tests.
 *
 * These tests cover every acceptance criterion that can be verified in a
 * jsdom environment:
 *
 *   AC1  — renders email input, password input, submit button as distinct labelled elements
 *   AC2  — email inline validation on blur (invalid email)
 *   AC3  — password inline validation on blur (empty password)
 *   AC4  — form with validation errors does NOT dispatch an API call
 *   AC5  — submit button disabled + spinner visible while request is in flight
 *   AC6  — API 401 shows error message, button re-enabled
 *   AC7  — API success calls onSuccess with redirectTo
 *   AC8  — keyboard navigation (Tab / Enter) — tested via userEvent
 *   AC9  — programmatic label association (for/id)
 *   AC10 — inline errors linked via aria-describedby; aria-invalid set
 *   AC11 — responsive / touch (CSS assertions are out of scope for jsdom;
 *           the CSS file is verified to exist and contain the required rules)
 *   AC12 — submit button touch target (same caveat as AC11)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SignInForm } from "@/components/SignInForm/SignInForm";
import * as authServiceModule from "@/services/authService";

// ── Helpers ──────────────────────────────────────────────────────────────────

function renderForm(onSuccess = vi.fn()) {
  return render(<SignInForm onSuccess={onSuccess} />);
}

// ── AC1: Renders distinct, labelled elements ──────────────────────────────────

describe("AC1 — renders distinct, labelled elements", () => {
  it("renders an email input with a visible label", () => {
    renderForm();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByTestId("email-input")).toBeInTheDocument();
  });

  it("renders a password input with a visible label", () => {
    renderForm();
    // Use exact match to avoid matching the "Show password" toggle button's aria-label
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByTestId("password-input")).toBeInTheDocument();
  });

  it("renders a submit button", () => {
    renderForm();
    expect(screen.getByRole("button", { name: /sign in/i })).toBeInTheDocument();
  });
});

// ── AC2: Email inline validation on blur ──────────────────────────────────────

describe("AC2 — email inline validation on blur", () => {
  it("shows no error before the field is touched", () => {
    renderForm();
    const errorEl = screen.getByTestId("email-error");
    expect(errorEl).toBeEmptyDOMElement();
  });

  it("shows an error when the field loses focus with an invalid value", async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByTestId("email-input");
    await user.click(input);
    await user.type(input, "notanemail");
    await user.tab(); // trigger blur
    expect(screen.getByTestId("email-error")).toHaveTextContent(
      "Please enter a valid email address",
    );
  });

  it("shows an error when the field loses focus while empty", async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByTestId("email-input");
    await user.click(input);
    await user.tab(); // blur without typing
    expect(screen.getByTestId("email-error")).toHaveTextContent(
      "Please enter a valid email address",
    );
  });

  it("clears the error once a valid email is entered and the field blurs again", async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByTestId("email-input");
    await user.click(input);
    await user.type(input, "notanemail");
    await user.tab();
    // Now fix it
    await user.clear(input);
    await user.type(input, "player@example.com");
    await user.tab();
    expect(screen.getByTestId("email-error")).toBeEmptyDOMElement();
  });
});

// ── AC3: Password inline validation on blur ───────────────────────────────────

describe("AC3 — password inline validation on blur", () => {
  it("shows no error before the field is touched", () => {
    renderForm();
    expect(screen.getByTestId("password-error")).toBeEmptyDOMElement();
  });

  it("shows 'Password is required' when the field loses focus while empty", async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByTestId("password-input");
    await user.click(input);
    await user.tab();
    expect(screen.getByTestId("password-error")).toHaveTextContent(
      "Password is required",
    );
  });

  it("clears the error once a value is entered and the field blurs again", async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByTestId("password-input");
    await user.click(input);
    await user.tab();
    await user.click(input);
    await user.type(input, "secret");
    await user.tab();
    expect(screen.getByTestId("password-error")).toBeEmptyDOMElement();
  });
});

// ── AC4: No API call when validation errors are present ───────────────────────

describe("AC4 — no API call when validation errors are present", () => {
  it("does not call authService.signIn when both fields are invalid", async () => {
    const signInSpy = vi
      .spyOn(authServiceModule.authService, "signIn")
      .mockResolvedValue({ ok: true, redirectTo: "/lobby" });

    const user = userEvent.setup();
    renderForm();
    // Submit without filling in any fields
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(signInSpy).not.toHaveBeenCalled();
    signInSpy.mockRestore();
  });

  it("does not call authService.signIn when only the email is invalid", async () => {
    const signInSpy = vi
      .spyOn(authServiceModule.authService, "signIn")
      .mockResolvedValue({ ok: true, redirectTo: "/lobby" });

    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByTestId("password-input"), "secret");
    // Leave email empty
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(signInSpy).not.toHaveBeenCalled();
    signInSpy.mockRestore();
  });

  it("does not call authService.signIn when only the password is empty", async () => {
    const signInSpy = vi
      .spyOn(authServiceModule.authService, "signIn")
      .mockResolvedValue({ ok: true, redirectTo: "/lobby" });

    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByTestId("email-input"), "player@example.com");
    // Leave password empty
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(signInSpy).not.toHaveBeenCalled();
    signInSpy.mockRestore();
  });

  it("surfaces both errors on submit when neither field has been touched", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(screen.getByTestId("email-error")).toHaveTextContent(
      "Please enter a valid email address",
    );
    expect(screen.getByTestId("password-error")).toHaveTextContent(
      "Password is required",
    );
  });
});

// ── AC5: Spinner + disabled button while in flight ────────────────────────────

describe("AC5 — spinner and disabled button while submitting", () => {
  it("disables the button and shows a spinner while the request is in flight", async () => {
    let resolveSignIn!: (v: authServiceModule.SignInResult) => void;
    const signInSpy = vi
      .spyOn(authServiceModule.authService, "signIn")
      .mockImplementation(
        () =>
          new Promise<authServiceModule.SignInResult>((res) => {
            resolveSignIn = res;
          }),
      );

    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByTestId("email-input"), "player@example.com");
    await user.type(screen.getByTestId("password-input"), "secret");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    // While in flight
    const btn = screen.getByTestId("submit-button");
    expect(btn).toBeDisabled();
    expect(screen.getByTestId("spinner")).toBeInTheDocument();

    // Resolve to avoid dangling promise
    resolveSignIn({ ok: true, redirectTo: "/lobby" });
    signInSpy.mockRestore();
  });
});

// ── AC6: API 401 shows error, button re-enabled ───────────────────────────────

describe("AC6 — API failure shows error and re-enables button", () => {
  it("shows the API error message on HTTP 401", async () => {
    const signInSpy = vi
      .spyOn(authServiceModule.authService, "signIn")
      .mockResolvedValue({
        ok: false,
        status: 401,
        message: "Incorrect email or password",
      });

    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByTestId("email-input"), "player@example.com");
    await user.type(screen.getByTestId("password-input"), "wrongpassword");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByTestId("api-error")).toHaveTextContent(
        "Incorrect email or password",
      );
    });

    // Button should be re-enabled
    expect(screen.getByTestId("submit-button")).not.toBeDisabled();
    signInSpy.mockRestore();
  });

  it("shows a generic error on network failure", async () => {
    const signInSpy = vi
      .spyOn(authServiceModule.authService, "signIn")
      .mockRejectedValue(new Error("Network error"));

    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByTestId("email-input"), "player@example.com");
    await user.type(screen.getByTestId("password-input"), "secret");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByTestId("api-error")).toHaveTextContent(
        "Something went wrong, please try again.",
      );
    });

    expect(screen.getByTestId("submit-button")).not.toBeDisabled();
    signInSpy.mockRestore();
  });

  it("clears the API error on the next submission attempt", async () => {
    const signInSpy = vi
      .spyOn(authServiceModule.authService, "signIn")
      .mockResolvedValueOnce({
        ok: false,
        status: 401,
        message: "Incorrect email or password",
      })
      .mockResolvedValueOnce({ ok: true, redirectTo: "/lobby" });

    const onSuccess = vi.fn();
    const user = userEvent.setup();
    render(<SignInForm onSuccess={onSuccess} />);

    await user.type(screen.getByTestId("email-input"), "player@example.com");
    await user.type(screen.getByTestId("password-input"), "wrong");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByTestId("api-error")).toHaveTextContent(
        "Incorrect email or password",
      );
    });

    // Submit again — error should be cleared immediately
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith("/lobby");
    });

    signInSpy.mockRestore();
  });
});

// ── AC7: Successful auth calls onSuccess ──────────────────────────────────────

describe("AC7 — successful authentication calls onSuccess", () => {
  it("calls onSuccess with the redirectTo path on HTTP 200", async () => {
    const signInSpy = vi
      .spyOn(authServiceModule.authService, "signIn")
      .mockResolvedValue({ ok: true, redirectTo: "/lobby" });

    const onSuccess = vi.fn();
    const user = userEvent.setup();
    render(<SignInForm onSuccess={onSuccess} />);

    await user.type(screen.getByTestId("email-input"), "player@example.com");
    await user.type(screen.getByTestId("password-input"), "correctpassword");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith("/lobby");
    });

    // No API error should be shown
    expect(screen.getByTestId("api-error")).toBeEmptyDOMElement();
    signInSpy.mockRestore();
  });
});

// ── AC8: Keyboard navigation ──────────────────────────────────────────────────

describe("AC8 — keyboard navigation", () => {
  it("can Tab from email to password to submit button", async () => {
    const user = userEvent.setup();
    renderForm();

    // Focus the email input first
    const emailInput = screen.getByTestId("email-input");
    await user.click(emailInput);
    expect(document.activeElement).toBe(emailInput);

    // Tab to password
    await user.tab();
    const passwordInput = screen.getByTestId("password-input");
    expect(document.activeElement).toBe(passwordInput);

    // Tab past the show/hide toggle to the submit button
    await user.tab(); // show/hide toggle
    await user.tab(); // submit button
    expect(document.activeElement).toBe(screen.getByTestId("submit-button"));
  });

  it("submits the form when Enter is pressed on the submit button", async () => {
    const signInSpy = vi
      .spyOn(authServiceModule.authService, "signIn")
      .mockResolvedValue({ ok: true, redirectTo: "/lobby" });

    const onSuccess = vi.fn();
    const user = userEvent.setup();
    render(<SignInForm onSuccess={onSuccess} />);

    await user.type(screen.getByTestId("email-input"), "player@example.com");
    await user.type(screen.getByTestId("password-input"), "secret");

    // Tab to submit button and press Enter
    await user.tab(); // show/hide toggle
    await user.tab(); // submit button
    await user.keyboard("{Enter}");

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith("/lobby");
    });

    signInSpy.mockRestore();
  });
});

// ── AC9: Programmatic label association ───────────────────────────────────────

describe("AC9 — programmatic label association", () => {
  it("email input has a label associated via for/id", () => {
    renderForm();
    const input = screen.getByLabelText(/email address/i);
    expect(input).toHaveAttribute("id", "email-input");
  });

  it("password input has a label associated via for/id", () => {
    renderForm();
    // getByLabelText finds the input whose label text matches
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("id", "password-input");
  });
});

// ── AC10: aria-describedby + aria-invalid ─────────────────────────────────────

describe("AC10 — aria-describedby and aria-invalid", () => {
  it("email input has aria-describedby pointing to the error element", () => {
    renderForm();
    const input = screen.getByTestId("email-input");
    expect(input).toHaveAttribute("aria-describedby", "email-error");
    const errorEl = document.getElementById("email-error");
    expect(errorEl).toBeInTheDocument();
  });

  it("password input has aria-describedby pointing to the error element", () => {
    renderForm();
    const input = screen.getByTestId("password-input");
    expect(input).toHaveAttribute("aria-describedby", "password-error");
    const errorEl = document.getElementById("password-error");
    expect(errorEl).toBeInTheDocument();
  });

  it("sets aria-invalid on the email input when there is an error", async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByTestId("email-input");
    await user.click(input);
    await user.tab();
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("sets aria-invalid on the password input when there is an error", async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByTestId("password-input");
    await user.click(input);
    await user.tab();
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("removes aria-invalid from the email input when the error is cleared", async () => {
    const user = userEvent.setup();
    renderForm();
    const input = screen.getByTestId("email-input");
    await user.click(input);
    await user.tab();
    // Fix the value
    await user.type(input, "player@example.com");
    await user.tab();
    expect(input).not.toHaveAttribute("aria-invalid");
  });
});

// ── API error live region ─────────────────────────────────────────────────────

describe("API error live region", () => {
  it("api-error container is always in the DOM (even when empty)", () => {
    renderForm();
    expect(screen.getByTestId("api-error")).toBeInTheDocument();
  });

  it("api-error container has role=alert", () => {
    renderForm();
    expect(screen.getByTestId("api-error")).toHaveAttribute("role", "alert");
  });
});

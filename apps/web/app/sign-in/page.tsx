"use client";

/**
 * SignInPage — route-level container for the sign-in screen.
 *
 * Responsibilities:
 *   - Renders the SignInForm inside a centred card.
 *   - On successful authentication, validates the redirectTo path (same-origin
 *     guard, R1 in the risk register) and navigates the player to it.
 *   - Falls back to /lobby if redirectTo is absent or fails the same-origin check.
 */

import { useRouter } from "next/navigation";
import { SignInForm } from "@/components/SignInForm/SignInForm";
import { isSameOriginPath } from "@/utils/validation";

const DEFAULT_POST_LOGIN = "/lobby";

export default function SignInPage() {
  const router = useRouter();

  const handleSuccess = (redirectTo: string) => {
    const destination =
      redirectTo && isSameOriginPath(redirectTo)
        ? redirectTo
        : DEFAULT_POST_LOGIN;
    router.replace(destination);
  };

  return (
    <div className="signin-page">
      <div className="signin-card">
        <SignInForm onSuccess={handleSuccess} />
      </div>
    </div>
  );
}

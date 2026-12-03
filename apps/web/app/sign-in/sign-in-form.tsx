"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface SessionResponse {
  memberships?: Array<{ slug: string }>;
}

export function SignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        setError("Check your sign-in details.");
        return;
      }
      const data = (await response.json()) as SessionResponse;
      const org = data.memberships?.[0]?.slug;
      router.push(org ? `/o/${org}/batches` : "/");
      router.refresh();
    } catch {
      setError("Check your sign-in details.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <form
        className="auth-panel"
        onSubmit={submit}
        aria-describedby={error ? "sign-in-error" : undefined}
      >
        <p className="eyebrow">Cashout Close</p>
        <h1>Sign in</h1>
        <label>
          Email
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            type="email"
            autoComplete="email"
            required
          />
        </label>
        <label>
          Password
          <input
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error ? (
          <p className="form-error" id="sign-in-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}

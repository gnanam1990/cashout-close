"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

interface SessionData {
  user?: { display_name: string; email: string };
  memberships?: Array<{ slug: string; name: string; role: string }>;
}

function readCookie(name: string) {
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`))
    ?.split("=")[1];
}

export function OrgShell({ org }: { org: string }) {
  const router = useRouter();
  const [data, setData] = useState<SessionData | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unauthenticated">("loading");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/session", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          if (!cancelled) setState("unauthenticated");
          return;
        }
        const json = (await response.json()) as SessionData;
        if (!cancelled) {
          setData(json);
          setState("ready");
        }
      })
      .catch(() => {
        if (!cancelled) setState("unauthenticated");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function signOut() {
    await fetch("/api/v1/session", {
      method: "DELETE",
      headers: {
        "x-csrf-token": readCookie("cashout_csrf") ?? "",
        "idempotency-key": crypto.randomUUID(),
      },
    });
    router.push("/sign-in");
    router.refresh();
  }

  if (state === "loading") {
    return (
      <main className="app-shell">
        <div className="shell-card" aria-busy="true">
          <p className="eyebrow">Loading workspace</p>
          <div className="skeleton-line" />
          <div className="skeleton-line short" />
        </div>
      </main>
    );
  }

  if (state === "unauthenticated") {
    return (
      <main className="app-shell">
        <div className="shell-card">
          <p className="eyebrow">Sign in required</p>
          <h1>Open your finance workspace</h1>
          <p>Use an authorized operator or reviewer account.</p>
          <Link className="button-link" href="/sign-in">
            Sign in
          </Link>
        </div>
      </main>
    );
  }

  const membership = data?.memberships?.find((item) => item.slug === org);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Cashout Close</p>
          <h1>Payout batches</h1>
        </div>
        <nav aria-label="Organization">
          <span>Batches</span>
          <span className="muted-nav">Exceptions</span>
          <span className="muted-nav">Exports</span>
        </nav>
        <div className="user-box">
          <span>{data?.user?.display_name}</span>
          <button type="button" className="secondary-button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>
      <section className="shell-card">
        {membership ? (
          <>
            <p className="eyebrow">{membership.name}</p>
            <h2>Identity and tenancy are active</h2>
            <p>
              Role <strong>{membership.role}</strong>. Batch import, evidence intake and
              reconciliation arrive in the next modules.
            </p>
          </>
        ) : (
          <>
            <p className="eyebrow">Not authorized</p>
            <h2>Workspace unavailable</h2>
            <p>This account does not have a membership for the requested organization.</p>
          </>
        )}
      </section>
    </main>
  );
}

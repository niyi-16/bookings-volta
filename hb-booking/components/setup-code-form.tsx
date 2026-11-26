"use client";

import { useActionState } from "react";
import { makeSetupCode } from "@/app/s/actions";
import type { SetupCodeState } from "@/lib/forms";

/** Shows a new setup code once, on this screen only. It is never put in a URL or stored readable. */
export function SetupCodeForm({ memberId, name }: { memberId: number; name: string }) {
  const [state, action, pending] = useActionState<SetupCodeState, FormData>(makeSetupCode, {});
  return (
    <form action={action} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <input type="hidden" name="memberId" value={memberId} />
      {state.error && <p className="toast toast--warn" role="alert">{state.error}</p>}
      {state.code && (
        <div className="notice notice-ok" role="status" style={{ display: "block" }}>
          <span style={{ display: "block", fontSize: 30, fontWeight: 700, letterSpacing: "0.2em", fontVariantNumeric: "tabular-nums" }}>
            {state.code}
          </span>
          <span style={{ display: "block", marginTop: 6 }}>
            Give this to {state.name} with member number {state.memberNo}. They go to &ldquo;First time here? Set up
            your PIN&rdquo; on the sign-in page. It works once, for 7 days, and replaces any old PIN when used.
          </span>
        </div>
      )}
      <button type="submit" className="btn btn-secondary" disabled={pending}>
        {pending ? "Making a code…" : state.code ? `Make a new code for ${name}` : `Make a setup code for ${name}`}
      </button>
    </form>
  );
}

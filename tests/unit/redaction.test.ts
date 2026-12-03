import { describe, expect, it } from "vitest";
import { redactSensitive } from "../../scripts/lib/redact";

describe("T-004 probe redaction", () => {
  it("redacts credentials, auth headers and raw evidence recursively", () => {
    const input = {
      headers: {
        authorization: "Bearer secret-token",
        "X-CMC_PRO_API_KEY": "cmc-secret",
        cookie: "session=secret",
      },
      config: { password: "pw", nested: [{ token: "tok" }] },
      raw_provider_response: { rows: [{ beneficiary: "do-not-log" }] },
      safe: "visible",
    };

    const output = redactSensitive(input) as Record<string, unknown>;
    expect(JSON.stringify(output)).not.toContain("secret-token");
    expect(JSON.stringify(output)).not.toContain("cmc-secret");
    expect(JSON.stringify(output)).not.toContain("do-not-log");
    expect(output.safe).toBe("visible");
  });
});

const SECRET_KEY =
  /authorization|api[-_]?key|token|secret|password|cookie|credential|raw_.*(response|evidence|payload)|beneficiary/i;

export function redactSensitive<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item)) as T;
  }
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      output[key] = SECRET_KEY.test(key) ? "[redacted]" : redactSensitive(nested);
    }
    return output as T;
  }
  return value;
}

export function safeProbeLog(event: Record<string, unknown>) {
  return redactSensitive(event);
}

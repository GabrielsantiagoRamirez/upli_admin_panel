const SENSITIVE_KEY = /(token|secret|password|pin|authorization|credential)/i;

export function redactSensitiveData(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSensitiveData);

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, nestedValue]) => [
        key,
        SENSITIVE_KEY.test(key) ? '[REDACTADO]' : redactSensitiveData(nestedValue),
      ])
    );
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        return redactSensitiveData(JSON.parse(trimmed));
      } catch {
        return value;
      }
    }
  }

  return value;
}

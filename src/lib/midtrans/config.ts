type MidtransConfigResult =
  | {
      ok: true;
      isProduction: boolean;
      serverKey: string;
      clientKey: string;
    }
  | {
      ok: false;
      reason: "invalid_mode" | "missing_credentials" | "key_mode_mismatch";
    };

export function getMidtransConfig(): MidtransConfigResult {
  const mode = process.env.MIDTRANS_IS_PRODUCTION ?? "false";
  if (mode !== "true" && mode !== "false") {
    return { ok: false, reason: "invalid_mode" };
  }

  const isProduction = mode === "true";
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  const clientKey = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;
  if (!serverKey || !clientKey) {
    return { ok: false, reason: "missing_credentials" };
  }

  const expectedServerPrefix = isProduction
    ? "Mid-server-"
    : "SB-Mid-server-";
  const expectedClientPrefix = isProduction
    ? "Mid-client-"
    : "SB-Mid-client-";
  if (
    !serverKey.startsWith(expectedServerPrefix) ||
    !clientKey.startsWith(expectedClientPrefix)
  ) {
    return { ok: false, reason: "key_mode_mismatch" };
  }

  return { ok: true, isProduction, serverKey, clientKey };
}

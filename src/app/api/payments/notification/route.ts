import { createHash, timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getMidtransConfig } from "@/lib/midtrans/config";

export const runtime = "nodejs";

type MidtransNotification = {
  order_id?: unknown;
  status_code?: unknown;
  gross_amount?: unknown;
  signature_key?: unknown;
  transaction_status?: unknown;
  fraud_status?: unknown;
};

function invalidNotification(status = 400) {
  return NextResponse.json({ error: "Notifikasi pembayaran tidak valid." }, { status });
}

export async function POST(request: NextRequest) {
  const midtransConfig = getMidtransConfig();
  if (!midtransConfig.ok) {
    console.error(
      "Midtrans configuration is invalid for notifications:",
      midtransConfig.reason,
    );
    return NextResponse.json(
      { error: "Notifikasi pembayaran belum dikonfigurasi." },
      { status: 500 },
    );
  }

  let notification: MidtransNotification;
  try {
    notification = (await request.json()) as MidtransNotification;
  } catch {
    return invalidNotification();
  }

  const {
    order_id: orderId,
    status_code: statusCode,
    gross_amount: grossAmount,
    signature_key: signature,
    transaction_status: transactionStatus,
    fraud_status: fraudStatus,
  } = notification;

  if (
    typeof orderId !== "string" ||
    (typeof statusCode !== "string" && typeof statusCode !== "number") ||
    (typeof grossAmount !== "string" && typeof grossAmount !== "number") ||
    typeof signature !== "string" ||
    typeof transactionStatus !== "string"
  ) {
    return invalidNotification();
  }

  const signedStatusCode = String(statusCode);
  const signedGrossAmount = String(grossAmount);
  const expectedSignature = createHash("sha512")
    .update(
      `${orderId}${signedStatusCode}${signedGrossAmount}${midtransConfig.serverKey}`,
    )
    .digest();
  const receivedSignature = Buffer.from(signature, "hex");
  if (
    receivedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(receivedSignature, expectedSignature)
  ) {
    return invalidNotification(401);
  }

  const amount = Number(signedGrossAmount);
  if (!Number.isSafeInteger(amount) || amount !== 29_000) {
    return invalidNotification();
  }

  const knownStatuses = new Set([
    "capture",
    "settlement",
    "pending",
    "deny",
    "cancel",
    "expire",
    "failure",
    "refund",
    "partial_refund",
    "chargeback",
    "partial_chargeback",
  ]);
  if (!knownStatuses.has(transactionStatus)) {
    return invalidNotification();
  }

  const shouldActivate =
    transactionStatus === "settlement" ||
    (transactionStatus === "capture" && fraudStatus === "accept");
  const storedStatus =
    transactionStatus === "capture" && fraudStatus === "challenge"
      ? "challenge"
      : transactionStatus;

  const admin = createAdminClient();
  const { data: processed, error } = await admin.rpc(
    "process_midtrans_notification",
    {
      p_order_id: orderId,
      p_status: storedStatus,
      p_gross_amount: amount,
      p_activate_premium: shouldActivate,
    },
  );

  if (error) {
    console.error("Unable to process Midtrans notification:", error.message);
    return NextResponse.json(
      { error: "Unable to process payment notification." },
      { status: 500 },
    );
  }
  if (!processed) {
    console.error("Midtrans notification does not match a known order.", {
      orderId,
      amount,
    });
    return invalidNotification(404);
  }

  return NextResponse.json({ received: true });
}

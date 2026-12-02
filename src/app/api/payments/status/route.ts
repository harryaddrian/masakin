import { NextResponse, type NextRequest } from "next/server";
import { Snap } from "midtrans-client";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getMidtransConfig } from "@/lib/midtrans/config";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get("order_id");
  if (!orderId || orderId.length > 100) {
    return NextResponse.json({ error: "ID transaksi tidak valid." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    if (authError.name === "AuthSessionMissingError") {
      return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
    }
    console.error("Unable to validate payment status user:", authError.message);
    return NextResponse.json({ error: "Tidak dapat memverifikasi akun." }, { status: 500 });
  }
  if (!user) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { data: transaction, error: transactionError } = await supabase
    .from("transactions")
    .select("status, gross_amount")
    .eq("id", orderId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (transactionError) {
    console.error("Unable to load payment transaction:", transactionError.message);
    return NextResponse.json({ error: "Tidak dapat memuat status pembayaran." }, { status: 500 });
  }
  if (!transaction) {
    return NextResponse.json({ error: "Transaksi tidak ditemukan." }, { status: 404 });
  }

  let transactionStatus = transaction.status;
  if (transaction.status === "pending" || transaction.status === "challenge") {
    const midtransConfig = getMidtransConfig();
    if (!midtransConfig.ok) {
      console.error(
        "Midtrans configuration is invalid for status reconciliation:",
        midtransConfig.reason,
      );
      return NextResponse.json(
        { error: "Verifikasi pembayaran belum dikonfigurasi." },
        { status: 500 },
      );
    }

    try {
      const snap = new Snap({
        isProduction: midtransConfig.isProduction,
        serverKey: midtransConfig.serverKey,
        clientKey: midtransConfig.clientKey,
      });
      const midtransStatus = await snap.transaction.status(orderId);
      const verifiedAmount = Number(midtransStatus.gross_amount);

      if (
        midtransStatus.order_id !== orderId ||
        !Number.isSafeInteger(verifiedAmount) ||
        verifiedAmount !== transaction.gross_amount ||
        midtransStatus.currency !== "IDR"
      ) {
        console.error("Midtrans status response does not match the stored order.", {
          orderId,
        });
        return NextResponse.json(
          { error: "Data transaksi tidak cocok dengan Midtrans." },
          { status: 502 },
        );
      }

      const canActivate =
        midtransStatus.transaction_status === "settlement" ||
        (midtransStatus.transaction_status === "capture" &&
          midtransStatus.fraud_status === "accept");
      const storedStatus =
        midtransStatus.transaction_status === "capture" &&
        midtransStatus.fraud_status === "challenge"
          ? "challenge"
          : midtransStatus.transaction_status;

      const { data: processed, error: processError } = await createAdminClient().rpc(
        "process_midtrans_notification",
        {
          p_order_id: orderId,
          p_status: storedStatus,
          p_gross_amount: verifiedAmount,
          p_activate_premium: canActivate,
        },
      );

      if (processError) {
        console.error(
          "Unable to reconcile Midtrans transaction:",
          processError.message,
        );
        return NextResponse.json(
          { error: "Tidak dapat memperbarui status pembayaran." },
          { status: 500 },
        );
      }
      if (!processed) {
        return NextResponse.json(
          { error: "Transaksi tidak ditemukan saat memperbarui status." },
          { status: 404 },
        );
      }
      transactionStatus = storedStatus;
    } catch (error) {
      console.error("Midtrans status reconciliation failed:", {
        orderId,
        message: error instanceof Error ? error.message : "Unknown error",
      });
      return NextResponse.json(
        { error: "Belum dapat memverifikasi pembayaran ke Midtrans." },
        { status: 503 },
      );
    }
  }

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("tier, premium_until")
    .eq("id", user.id)
    .single();

  if (profileError) {
    console.error("Unable to load subscription status:", profileError.message);
    return NextResponse.json({ error: "Tidak dapat memuat status Premium." }, { status: 500 });
  }

  const premiumUntil = profile.premium_until as string | null;
  const isPremium =
    profile.tier === "premium" &&
    premiumUntil !== null &&
    new Date(premiumUntil).getTime() > Date.now();

  return NextResponse.json({
    transactionStatus,
    isPremium,
    premiumUntil,
  });
}

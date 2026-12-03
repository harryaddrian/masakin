import { randomUUID } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { Snap } from "midtrans-client";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getMidtransConfig } from "@/lib/midtrans/config";

export const runtime = "nodejs";

const PREMIUM_PRICE_IDR = 29_000;

function paymentError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

function getMidtransErrorMessage(error: unknown) {
  if (!error || typeof error !== "object") return null;

  const response =
    "ApiResponse" in error &&
    error.ApiResponse &&
    typeof error.ApiResponse === "object"
      ? error.ApiResponse
      : null;
  const statusMessage =
    response &&
    "status_message" in response &&
    typeof response.status_message === "string"
      ? response.status_message
      : null;
  const statusCode =
    error &&
    "httpStatusCode" in error &&
    typeof error.httpStatusCode === "number"
      ? error.httpStatusCode
      : null;

  if (statusCode === 401 || statusCode === 403) {
    return "Midtrans menolak kredensial. Pastikan server key dan client key sesuai dengan mode Midtrans.";
  }
  if (statusCode === 400 && statusMessage) {
    return `Midtrans menolak data transaksi: ${statusMessage}`;
  }
  if (statusCode !== null && statusCode >= 500) {
    return "Layanan Midtrans sedang bermasalah. Coba lagi beberapa saat.";
  }

  return statusMessage;
}

function isMidtransOrderNotFound(error: unknown) {
  if (!error || typeof error !== "object") return false;

  const statusCode =
    "httpStatusCode" in error && typeof error.httpStatusCode === "number"
      ? error.httpStatusCode
      : null;
  const response =
    "ApiResponse" in error &&
    error.ApiResponse &&
    typeof error.ApiResponse === "object"
      ? error.ApiResponse
      : null;
  const responseStatus =
    response &&
    "status_code" in response &&
    (typeof response.status_code === "string" ||
      typeof response.status_code === "number")
      ? Number(response.status_code)
      : null;
  const responseMessage =
    response &&
    "status_message" in response &&
    typeof response.status_message === "string"
      ? response.status_message.toLowerCase()
      : "";

  return (
    statusCode === 404 ||
    responseStatus === 404 ||
    responseMessage.includes("transaction doesn't exist") ||
    responseMessage.includes("transaction not found")
  );
}

export async function POST(request: NextRequest) {
  if (process.env.PREMIUM_SALES_OPEN !== "true") {
    return paymentError("Proses Premium sedang tutup.", 503);
  }

  const midtransConfig = getMidtransConfig();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? request.nextUrl.origin;

  if (!midtransConfig.ok) {
    console.error("Midtrans configuration is invalid:", midtransConfig.reason);
    const message =
      midtransConfig.reason === "key_mode_mismatch"
        ? "Mode Midtrans tidak cocok dengan server key dan client key. Periksa MIDTRANS_IS_PRODUCTION serta kedua key di Vercel."
        : midtransConfig.reason === "invalid_mode"
          ? "MIDTRANS_IS_PRODUCTION harus diisi true atau false."
          : "Pembayaran belum dikonfigurasi.";
    return paymentError(message, 500);
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(siteUrl);
  } catch {
    console.error("NEXT_PUBLIC_SITE_URL must be a valid absolute URL.");
    return paymentError("URL aplikasi tidak valid untuk pembayaran.", 500);
  }

  if (baseUrl.protocol !== "https:" && baseUrl.hostname !== "localhost") {
    return paymentError("URL aplikasi pembayaran harus menggunakan HTTPS.", 500);
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    if (authError.name === "AuthSessionMissingError") {
      return paymentError("Masuk dengan Google untuk upgrade ke Premium.", 401);
    }
    console.error("Unable to validate user for payment:", authError.message);
    return paymentError("Tidak dapat memverifikasi akun.", 500);
  }
  if (!user) return paymentError("Masuk dengan Google untuk upgrade ke Premium.", 401);

  const admin = createAdminClient();
  const snap = new Snap({
    isProduction: midtransConfig.isProduction,
    serverKey: midtransConfig.serverKey,
    clientKey: midtransConfig.clientKey,
  });
  const { data: pendingTransaction, error: pendingError } = await admin
    .from("transactions")
    .select("id, gross_amount, snap_token")
    .eq("user_id", user.id)
    .eq("gross_amount", PREMIUM_PRICE_IDR)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (pendingError) {
    console.error("Unable to load pending payment:", pendingError.message);
    return paymentError("Tidak dapat memeriksa pembayaran sebelumnya.", 500);
  }

  if (pendingTransaction) {
    try {
      const currentStatus = await snap.transaction.status(pendingTransaction.id);
      const amount = Number(currentStatus.gross_amount);
      if (
        currentStatus.order_id !== pendingTransaction.id ||
        !Number.isSafeInteger(amount) ||
        amount !== pendingTransaction.gross_amount ||
        currentStatus.currency !== "IDR"
      ) {
        console.error("Existing Midtrans order does not match its stored transaction.", {
          orderId: pendingTransaction.id,
        });
        return paymentError("Data transaksi sebelumnya tidak cocok dengan Midtrans.", 502);
      }

      if (currentStatus.transaction_status === "pending") {
        if (!pendingTransaction.snap_token) {
          const canceledStatus = await snap.transaction.cancel(
            pendingTransaction.id,
          );
          if (
            canceledStatus.order_id !== pendingTransaction.id ||
            Number(canceledStatus.gross_amount) !== amount ||
            canceledStatus.currency !== "IDR" ||
            canceledStatus.transaction_status !== "cancel"
          ) {
            return paymentError(
              "Sesi pembayaran lama tidak dapat ditutup dengan aman. Coba lagi beberapa saat.",
              409,
            );
          }

          const { data: canceled, error: cancelError } = await admin.rpc(
            "process_midtrans_notification",
            {
              p_order_id: pendingTransaction.id,
              p_status: "cancel",
              p_gross_amount: amount,
              p_activate_premium: false,
            },
          );
          if (cancelError || !canceled) {
            console.error(
              "Unable to update canceled legacy transaction:",
              cancelError?.message ?? "Transaction was not found.",
            );
            return paymentError(
              "Sesi pembayaran lama sudah ditutup, tetapi statusnya gagal diperbarui.",
              500,
            );
          }
        } else {
          return NextResponse.json({
            token: pendingTransaction.snap_token,
            orderId: pendingTransaction.id,
            reused: true,
          });
        }
      } else {
        const canActivate =
          currentStatus.transaction_status === "settlement" ||
          (currentStatus.transaction_status === "capture" &&
            currentStatus.fraud_status === "accept");
        const storedStatus =
          currentStatus.transaction_status === "capture" &&
          currentStatus.fraud_status === "challenge"
            ? "challenge"
            : currentStatus.transaction_status;
        const { data: processed, error: processError } = await admin.rpc(
          "process_midtrans_notification",
          {
            p_order_id: pendingTransaction.id,
            p_status: storedStatus,
            p_gross_amount: amount,
            p_activate_premium: canActivate,
          },
        );

        if (processError || !processed) {
          console.error(
            "Unable to update existing Midtrans transaction:",
            processError?.message ?? "Transaction was not found.",
          );
          return paymentError("Tidak dapat memperbarui status pembayaran sebelumnya.", 500);
        }

        if (canActivate) {
          return NextResponse.json({
            orderId: pendingTransaction.id,
            alreadyPaid: true,
          });
        }
        if (storedStatus === "challenge") {
          return paymentError(
            "Pembayaran sebelumnya sedang diverifikasi Midtrans. Tunggu hingga proses selesai.",
            409,
          );
        }
      }
    } catch (error) {
      if (isMidtransOrderNotFound(error)) {
        const { error: updateError } = await admin
          .from("transactions")
          .update({ status: "failed" })
          .eq("id", pendingTransaction.id)
          .eq("user_id", user.id)
          .eq("status", "pending");

        if (updateError) {
          console.error(
            "Unable to close missing Midtrans transaction:",
            updateError.message,
          );
          return paymentError(
            "Transaksi lama tidak ditemukan, tetapi statusnya gagal diperbarui.",
            500,
          );
        }

        console.warn("Closed a pending transaction missing from Midtrans.", {
          orderId: pendingTransaction.id,
        });
      } else {
        const midtransMessage = getMidtransErrorMessage(error);
        console.error("Unable to verify pending Midtrans transaction:", {
          orderId: pendingTransaction.id,
          status:
            error &&
            typeof error === "object" &&
            "httpStatusCode" in error
              ? error.httpStatusCode
              : undefined,
          message:
            midtransMessage ??
            (error instanceof Error ? error.message : "Unknown error"),
        });
        return paymentError(
          midtransMessage ??
            "Status pembayaran sebelumnya belum dapat diverifikasi. Coba lagi beberapa saat.",
          503,
        );
      }
    }
  }

  const orderId = `masakin-${user.id.slice(0, 8)}-${randomUUID().replaceAll("-", "")}`;
  const { error: insertError } = await admin.from("transactions").insert({
    id: orderId,
    user_id: user.id,
    gross_amount: PREMIUM_PRICE_IDR,
    status: "pending",
  });

  if (insertError) {
    console.error("Unable to create payment record:", insertError.message);
    return paymentError("Tidak dapat menyiapkan transaksi pembayaran.", 500);
  }

  try {
    const finishUrl = new URL("/?upgrade=1&payment=finish", baseUrl);
    finishUrl.searchParams.set("order_id", orderId);
    const cancelUrl = new URL("/?upgrade=1&payment=cancel", baseUrl);
    cancelUrl.searchParams.set("order_id", orderId);
    const errorUrl = new URL("/?upgrade=1&payment=error", baseUrl);
    errorUrl.searchParams.set("order_id", orderId);

    const transaction = await snap.createTransaction({
      transaction_details: {
        order_id: orderId,
        gross_amount: PREMIUM_PRICE_IDR,
      },
      item_details: [
        {
          id: "masakin-premium-30d",
          price: PREMIUM_PRICE_IDR,
          quantity: 1,
          name: "Masak.in Premium - 30 hari",
        },
      ],
      customer_details: {
        email: user.email ?? "",
      },
      callbacks: {
        finish: finishUrl.toString(),
        unfinish: cancelUrl.toString(),
        error: errorUrl.toString(),
      },
    });

    if (!transaction.token) {
      throw new Error("Midtrans did not return a checkout token.");
    }

    const { error: tokenError } = await admin
      .from("transactions")
      .update({ snap_token: transaction.token })
      .eq("id", orderId)
      .eq("user_id", user.id)
      .eq("status", "pending");

    if (tokenError) {
      console.error("Unable to store Midtrans Snap token:", tokenError.message);
      return paymentError(
        "Transaksi sudah disiapkan, tetapi sesi pembayaran tidak dapat disimpan. Coba lagi nanti.",
        500,
      );
    }

    return NextResponse.json({ token: transaction.token, orderId, reused: false });
  } catch (error) {
    const { error: updateError } = await admin
      .from("transactions")
      .update({ status: "failed" })
      .eq("id", orderId)
      .eq("status", "pending");

    if (updateError) {
      console.error("Unable to mark failed payment record:", updateError.message);
    }
    const midtransMessage = getMidtransErrorMessage(error);
    console.error("Midtrans Snap transaction creation failed:", {
      status:
        error &&
        typeof error === "object" &&
        "httpStatusCode" in error &&
        typeof error.httpStatusCode === "number"
          ? error.httpStatusCode
          : undefined,
      message: midtransMessage ?? (error instanceof Error ? error.message : "Unknown error"),
    });
    return paymentError(
      midtransMessage ??
        "Tidak dapat memulai pembayaran Midtrans. Periksa terminal npm run dev untuk detail.",
      502,
    );
  }
}

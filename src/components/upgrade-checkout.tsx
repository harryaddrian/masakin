"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type UpgradeCheckoutProps = {
  clientKey: string;
  isProduction: boolean;
  isPremiumSalesOpen: boolean;
  isPremium: boolean;
  premiumUntil: string | null;
  paymentState: string | null;
  orderId: string | null;
  onClose: () => void;
};

function isPaymentStartResult(
  value: unknown,
): value is
  | { token: string; orderId: string; alreadyPaid?: false }
  | { orderId: string; alreadyPaid: true } {
  return (
    value !== null &&
    typeof value === "object" &&
    "orderId" in value &&
    typeof value.orderId === "string" &&
    (("alreadyPaid" in value && value.alreadyPaid === true) ||
      ("token" in value && typeof value.token === "string"))
  );
}

export default function UpgradeCheckout({
  clientKey,
  isProduction,
  isPremiumSalesOpen,
  isPremium,
  premiumUntil,
  paymentState,
  orderId,
  onClose,
}: UpgradeCheckoutProps) {
  const router = useRouter();
  const [isSnapReady, setIsSnapReady] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const [isOrderPaid, setIsOrderPaid] = useState(false);
  const hasConfirmedPayment = useRef(false);

  useEffect(() => {
    if (!clientKey) {
      setIsError(true);
      setMessage("Pembayaran belum dikonfigurasi.");
    }
  }, [clientKey]);

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const verifyPayment = useCallback(async (paymentOrderId: string) => {
    for (let attempt = 0; attempt < 15; attempt += 1) {
      try {
        const response = await fetch(
          `/api/payments/status?order_id=${encodeURIComponent(paymentOrderId)}`,
          { cache: "no-store" },
        );
        const result: unknown = await response.json();

        if (!response.ok) {
          if (
            result &&
            typeof result === "object" &&
            "error" in result &&
            typeof result.error === "string"
          ) {
            throw new Error(result.error);
          }
          throw new Error("Status pembayaran tidak dapat diperiksa.");
        }

        if (
          result &&
          typeof result === "object" &&
          "isPremium" in result &&
          result.isPremium === true
        ) {
          const transactionSettled =
            "transactionStatus" in result &&
            (result.transactionStatus === "settlement" ||
              result.transactionStatus === "capture");
          if (transactionSettled) {
            hasConfirmedPayment.current = true;
            setIsOrderPaid(true);
            setIsError(false);
            setMessage("Pembayaran berhasil. Premium aktif selama 30 hari.");
            router.refresh();
            return;
          }
        }
      } catch (error) {
        setIsError(true);
        setMessage(
          error instanceof Error
            ? error.message
            : "Tidak dapat memeriksa pembayaran.",
        );
        return;
      }

      if (attempt < 14) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }

    setMessage(
      "Pembayaran sedang diverifikasi Midtrans. Tunggu sebentar lalu periksa kembali.",
    );
  }, [router]);

  useEffect(() => {
    if (paymentState === "cancel") {
      setMessage("Pembayaran dibatalkan. Paket Premium belum diaktifkan.");
      return;
    }
    if (paymentState === "error") {
      setMessage("Pembayaran tidak berhasil. Silakan coba kembali.");
      setIsError(true);
      return;
    }
    if (paymentState === "finish" && orderId) {
      void verifyPayment(orderId);
    }
  }, [orderId, paymentState, verifyPayment]);

  async function startCheckout() {
    setIsLoading(true);
    setMessage(null);
    setIsError(false);

    try {
      const response = await fetch("/api/payments/create", {
        method: "POST",
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const errorMessage =
          result &&
          typeof result === "object" &&
          "error" in result &&
          typeof result.error === "string"
            ? result.error
            : "Tidak dapat memulai pembayaran.";
        throw new Error(errorMessage);
      }

      if (!isPaymentStartResult(result)) {
        throw new Error("Data pembayaran dari Midtrans tidak valid.");
      }
      if (result.alreadyPaid) {
        setIsLoading(false);
        setMessage("Pembayaran sebelumnya berhasil. Memeriksa status Premium...");
        void verifyPayment(result.orderId);
        return;
      }
      if (!window.snap) {
        throw new Error("Form pembayaran belum siap. Silakan coba lagi.");
      }

      setIsLoading(false);
      window.snap.pay(result.token, {
        onSuccess: () => {
          setMessage("Pembayaran diterima. Memverifikasi status...");
          void verifyPayment(result.orderId);
        },
        onPending: () => {
          setMessage("Pembayaran menunggu konfirmasi. Memeriksa status...");
          void verifyPayment(result.orderId);
        },
        onError: () => {
          setIsError(true);
          setMessage("Pembayaran tidak berhasil. Silakan coba kembali.");
        },
        onClose: () => {
          if (!hasConfirmedPayment.current) {
            setMessage("Jendela pembayaran ditutup. Transaksi dapat dilanjutkan.");
          }
        },
      });
    } catch (error) {
      setIsError(true);
      setMessage(
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan saat memulai pembayaran.",
      );
      setIsLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 px-4 py-8 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {isPremiumSalesOpen && clientKey && (
        <Script
          src={`https://app${isProduction ? "" : ".sandbox"}.midtrans.com/snap/snap.js`}
          data-client-key={clientKey}
          strategy="afterInteractive"
          onReady={() => setIsSnapReady(true)}
          onError={() => {
            setIsError(true);
            setMessage("Form pembayaran Midtrans tidak dapat dimuat.");
          }}
        />
      )}
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-modal-title"
        className="my-auto w-full max-w-lg rounded-[2rem] bg-[#fff9f0] p-6 shadow-clay-card sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">
              Masak.in Premium
            </p>
            <h2
              id="upgrade-modal-title"
              className="mt-2 text-2xl font-black text-slate-800"
            >
              Lebih banyak ide, lebih pas untukmu.
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-xl font-bold text-slate-600 shadow-clay hover:bg-orange-100"
          >
            ×
          </button>
        </div>

        <ul className="mt-6 space-y-3 text-sm font-medium text-slate-700">
          {[
            "Hingga 5 bahan untuk setiap generasi",
            "Generate resep tanpa batas",
            "5 pilihan resep untuk satu kali klik",
            "Rincian protein, karbohidrat, dan lemak",
            "Filter gaya masakan dari berbagai negara",
            "Menyimpan resep yang sudah dibuat",
          ].map((feature) => (
            <li key={feature} className="flex items-start gap-3">
              <span
                className="grid size-6 shrink-0 place-items-center rounded-full bg-green-100 font-bold text-green-800 shadow-clay"
                aria-hidden="true"
              >
                ✓
              </span>
              {feature}
            </li>
          ))}
        </ul>

        <div className="my-6 rounded-[1.5rem] bg-orange-100 p-5 text-center shadow-clay">
          <p className="text-3xl font-black text-slate-800">Rp29.000</p>
          <p className="mt-1 text-sm font-semibold text-slate-600">
            untuk 30 hari · tanpa perpanjangan otomatis
          </p>
        </div>

        {message && (
          <p
            role={isError ? "alert" : "status"}
            className={`mb-4 rounded-2xl px-4 py-3 text-sm font-medium ${
              isError
                ? "bg-rose-100 text-rose-800"
                : "bg-green-100 text-green-900"
            }`}
          >
            {message}
          </p>
        )}

        {isPremium && premiumUntil && (
          <div className="mb-4 rounded-2xl bg-green-100 px-5 py-4 text-sm text-green-900 shadow-clay">
            <p className="font-extrabold">Premium aktif</p>
            <p className="mt-1">
              Berlaku sampai{" "}
              {new Intl.DateTimeFormat("id-ID", {
                dateStyle: "long",
                timeZone: "Asia/Jakarta",
              }).format(new Date(premiumUntil))}
              .
            </p>
          </div>
        )}

        {isPremium || isOrderPaid ? (
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl bg-red-500 px-6 py-4 font-extrabold text-white shadow-clay transition hover:bg-green-800"
          >
            Tutup
          </button>
        ) : !isPremiumSalesOpen ? (
          <div
            role="status"
            className="w-full rounded-2xl border-2 border-orange-200 bg-orange-50 px-6 py-4 text-center font-extrabold text-orange-900 shadow-clay"
          >
            Maaf, saat ini proses Premium sedang tutup.
          </div>
        ) : (
          <button
            type="button"
            onClick={startCheckout}
            disabled={isLoading || !isSnapReady || !clientKey}
            className="w-full rounded-2xl bg-orange-500 px-6 py-4 font-extrabold text-white shadow-[0_7px_0_#c65a24] transition hover:-translate-y-0.5 hover:bg-orange-600 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-70"
          >
            {isLoading
              ? "Menyiapkan pembayaran..."
              : !isSnapReady
                ? "Memuat metode pembayaran..."
                : "Pilih metode pembayaran — Rp29.000"}
          </button>
        )}

        <p className="mt-4 text-center text-xs leading-5 text-slate-500">
          {isPremiumSalesOpen
            ? "Pembayaran aman melalui Midtrans. Premium aktif setelah pembayaran terverifikasi dan tidak diperpanjang otomatis."
            : "Silakan kembali lagi nanti saat proses Premium sudah dibuka."}
        </p>
      </section>
    </div>
  );
}

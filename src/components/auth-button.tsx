
"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import UpgradeCheckout from "@/components/upgrade-checkout";

type AuthButtonProps = {
  email: string | null;
  avatarUrl: string | null;
  tier: "free" | "premium" | null;
  premiumUntil: string | null;
  clientKey: string;
  isProduction: boolean;
  isPremiumSalesOpen: boolean;
  openUpgrade: boolean;
  upgradeAfterSignIn: boolean;
  paymentState: string | null;
  orderId: string | null;
};

export default function AuthButton({
  email,
  avatarUrl,
  tier,
  premiumUntil,
  clientKey,
  isProduction,
  isPremiumSalesOpen,
  openUpgrade,
  upgradeAfterSignIn,
  paymentState,
  orderId,
}: AuthButtonProps) {
  const router = useRouter();
  const menuRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSignedOut, setIsSignedOut] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isUpgradeOpen, setIsUpgradeOpen] = useState(openUpgrade);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (openUpgrade) setIsUpgradeOpen(true);
  }, [openUpgrade]);

  useEffect(() => {
    if (!isMenuOpen) return;

    function closeMenuOnOutsideClick(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target)
      ) {
        setIsMenuOpen(false);
      }
    }

    function closeMenuOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setIsMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeMenuOnOutsideClick);
    document.addEventListener("keydown", closeMenuOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeMenuOnOutsideClick);
      document.removeEventListener("keydown", closeMenuOnEscape);
    };
  }, [isMenuOpen]);

  async function handleSignIn() {
    setIsLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        scopes: "openid email profile",
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
          upgradeAfterSignIn ? "/?upgrade=1" : "/",
        )}`,
      },
    });

    if (error) {
      setIsLoading(false);
      setErrorMessage(`Tidak dapat memulai proses masuk: ${error.message}`);
    }
  }

  async function handleSignOut() {
    setIsLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut({ scope: "local" });

      if (error && error.status !== 401) {
        setErrorMessage(`Tidak dapat keluar: ${error.message}`);
        return;
      }

      setIsSignedOut(true);
      setStatusMessage("Berhasil keluar dari akun.");
      router.replace("/");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? `Tidak dapat keluar: ${error.message}`
          : "Tidak dapat keluar. Silakan coba lagi.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      {email && !isSignedOut ? (
        <>
          <div className="flex items-center gap-2">
            {tier && (
              <span
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold shadow-clay ${
                  tier === "premium"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-100 text-slate-700"
                }`}
              >
                {tier === "premium" ? "Premium" : "Free"}
              </span>
            )}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
                aria-label="Buka menu akun"
                aria-haspopup="menu"
                aria-expanded={isMenuOpen}
                className="grid size-12 place-items-center overflow-hidden rounded-full bg-orange-100 text-lg font-extrabold uppercase text-orange-800 shadow-clay transition hover:-translate-y-0.5 hover:shadow-clay-card"
              >
                {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                  <Image
                    src={`/api/avatar?url=${encodeURIComponent(avatarUrl)}`}
                    alt=""
                    width={48}
                    height={48}
                    unoptimized
                    onError={() => setFailedAvatarUrl(avatarUrl)}
                    className="size-full object-cover"
                  />
                ) : (
                  email.charAt(0)
                )}
              </button>
              {isMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-30 mt-3 w-64 rounded-3xl bg-[#fff9f0] p-3 shadow-clay-card"
                >
                  <p className="truncate px-3 py-2 text-sm font-semibold text-slate-500">
                    {email}
                  </p>
                  {tier === "premium" ? (
                    <Link
                      href="/recipes"
                      role="menuitem"
                      onClick={() => setIsMenuOpen(false)}
                      className="block rounded-2xl px-3 py-3 text-sm font-bold text-slate-700 transition hover:bg-orange-100"
                    >
                      Resep tersimpan
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMenuOpen(false);
                        setIsUpgradeOpen(true);
                      }}
                      className="w-full rounded-2xl px-3 py-3 text-left text-sm font-bold text-orange-800 transition hover:bg-orange-100"
                    >
                      Upgrade Premium
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    disabled={isLoading}
                    className="w-full rounded-2xl px-3 py-3 text-left text-sm font-bold text-rose-700 transition hover:bg-rose-100 disabled:cursor-wait disabled:opacity-60"
                  >
                    {isLoading ? "Memproses..." : "Keluar"}
                  </button>
                </div>
              )}
            </div>
          </div>
          {isUpgradeOpen && (
            <UpgradeCheckout
              clientKey={clientKey}
              isProduction={isProduction}
              isPremiumSalesOpen={isPremiumSalesOpen}
              isPremium={tier === "premium"}
              premiumUntil={premiumUntil}
              paymentState={paymentState}
              orderId={orderId}
              onClose={() => setIsUpgradeOpen(false)}
            />
          )}
        </>
      ) : (
        <button
          type="button"
          onClick={handleSignIn}
          disabled={isLoading}
          className="rounded-2xl bg-white px-5 py-3 text-sm font-bold text-slate-700 shadow-clay transition hover:-translate-y-0.5 hover:bg-orange-50 disabled:cursor-wait disabled:opacity-60"
        >
          {isLoading ? "Menghubungkan..." : "Masuk"}
        </button>
      )}
      {errorMessage && (
        <p role="alert" className="max-w-xs text-right text-xs text-rose-700">
          {errorMessage}
        </p>
      )}
      {statusMessage && (
        <p
          role="status"
          className="max-w-xs text-right text-xs font-medium text-green-700"
        >
          {statusMessage}
        </p>
      )}
    </div>
  );
}

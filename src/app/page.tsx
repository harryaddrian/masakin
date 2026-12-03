import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import AuthButton from "@/components/auth-button";
import RecipeGenerator from "@/components/recipe-generator";

type HomeProps = {
  searchParams: Promise<{
    auth_error?: string;
    upgrade?: string;
    payment?: string;
    order_id?: string;
  }>;
};

function getAvatarUrl(user: {
  user_metadata?: Record<string, unknown>;
  identities?: Array<{ identity_data?: Record<string, unknown> | null }> | null;
} | null) {
  if (!user) return null;

  const profileSources = [
    user.user_metadata,
    ...(user.identities ?? []).map((identity) => identity.identity_data),
  ];

  for (const profile of profileSources) {
    if (!profile) continue;

    for (const key of ["avatar_url", "picture"]) {
      const value = profile[key];
      if (typeof value === "string" && value.trim()) return value;
    }
  }

  return null;
}

export default async function Home({
  searchParams: searchParamsPromise,
}: HomeProps) {
  const searchParams = await searchParamsPromise;
  const supabase = await createClient();
  const {
    data,
    error,
  } = await supabase.auth.getUser();
  const user =
    error?.code === "refresh_token_already_used" ? null : data.user;

  if (error?.code === "refresh_token_already_used") {
    console.warn(
      "Supabase session refresh token was already used; treating the user as signed out.",
    );
  } else if (error && error.name !== "AuthSessionMissingError") {
    throw new Error(`Unable to load the current user: ${error.message}`);
  }

  let isPremium = false;
  let premiumUntil: string | null = null;
  let remainingGenerations: number | null = user ? 3 : null;
  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from("users")
      .select("tier, generation_count, last_generated_date, premium_until")
      .eq("id", user.id)
      .single();

    if (profileError) {
      throw new Error(`Unable to load the user tier: ${profileError.message}`);
    }
    premiumUntil = profile.premium_until;
    isPremium =
      profile.tier === "premium" &&
      premiumUntil !== null &&
      new Date(premiumUntil).getTime() > Date.now();
    if (!isPremium && profile.last_generated_date) {
      const generatedDate = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(profile.last_generated_date));
      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Jakarta",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());
      if (generatedDate === today) {
        remainingGenerations = Math.max(0, 3 - profile.generation_count);
      }
    }
  }

  const authError =
    searchParams.auth_error === "callback_failed"
      ? "Gagal menyelesaikan proses masuk. Silakan coba lagi."
      : searchParams.auth_error === "provider_failed"
        ? "Google menolak proses masuk. Periksa Client ID, Client Secret, dan URL callback di Google Cloud serta Supabase."
        : searchParams.upgrade === "login"
          ? "Kuota gratis hari ini sudah habis. Masuk dengan Google untuk melanjutkan ke Premium."
      : undefined;
  const avatarUrl = getAvatarUrl(user);

  return (
    <main className="home-page min-h-screen overflow-hidden px-5 py-6 sm:px-10 lg:px-16">
      <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-7xl flex-col">
        <header className="flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3" aria-label="Masak.in home">
            <Image
              src="/logo-masakin.png"
              alt=""
              width={48}
              height={48}
              className="size-12"
            />
            <span className="text-xl font-extrabold tracking-tight text-slate-800">
              Masak<span className="text-orange-500">.</span>in
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <AuthButton
              email={user?.email ?? null}
              avatarUrl={avatarUrl}
              tier={user ? (isPremium ? "premium" : "free") : null}
              premiumUntil={premiumUntil}
              clientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY ?? ""}
              isProduction={process.env.MIDTRANS_IS_PRODUCTION === "true"}
              isPremiumSalesOpen={process.env.PREMIUM_SALES_OPEN === "true"}
              openUpgrade={
                searchParams.upgrade === "1" ||
                searchParams.payment === "finish" ||
                searchParams.payment === "cancel" ||
                searchParams.payment === "error"
              }
              upgradeAfterSignIn={searchParams.upgrade === "login"}
              paymentState={searchParams.payment ?? null}
              orderId={searchParams.order_id ?? null}
            />
          </div>
        </header>

        <section className="home-hero grid flex-1 items-center gap-12 px-4 py-12 sm:px-8 sm:py-16 lg:grid-cols-[1.05fr_0.95fr] lg:px-10 lg:py-20">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-orange-200 bg-white/90 px-4 py-2 text-sm font-extrabold text-orange-800 shadow-clay">
              <span aria-hidden="true">✨</span>
              Teman kreatif di dapurmu
            </span>
            <h1 className="mt-7 text-5xl font-black leading-[1.08] tracking-tight text-slate-900 sm:text-6xl lg:text-7xl">
              Bahan sisa,
              <br />
              jadi <span className="text-orange-600">luar biasa.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg font-medium leading-8 text-slate-700">
              Masukkan bahan yang ada di kulkas. Masak.in membantu menemukan ide
              resep lezat, praktis, dan pas untuk kebutuhanmu.
            </p>
            {authError && (
              <p
                role="alert"
                className="mt-6 rounded-2xl bg-rose-100 px-5 py-3 text-sm font-medium text-rose-800 shadow-clay"
              >
                {authError}
              </p>
            )}

            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a
                href="#generator"
                className="rounded-2xl border-2 border-orange-700 bg-orange-600 px-7 py-4 font-extrabold text-white shadow-[0_7px_0_#a83f15,0_12px_24px_rgb(168_63_21_/_0.2)] transition hover:-translate-y-0.5 hover:bg-orange-700 hover:shadow-[0_9px_0_#a83f15,0_14px_26px_rgb(168_63_21_/_0.24)] active:translate-y-1 active:shadow-[0_3px_0_#a83f15]"
              >
                Mulai cari resep
                <span className="ml-2" aria-hidden="true">
                  →
                </span>
              </a>
              <p className="text-sm font-semibold text-slate-700">
                Gratis, tanpa perlu daftar
              </p>
            </div>

            <div className="mt-12 flex flex-wrap gap-3 text-sm font-bold text-slate-800">
              <span className="rounded-full border-2 border-orange-200 bg-white/90 px-4 py-2 shadow-clay">
                🥕 Pakai bahan yang tersedia
              </span>
              <span className="rounded-full border-2 border-orange-200 bg-white/90 px-4 py-2 shadow-clay">
                ⏱️ Resep praktis
              </span>
            </div>
          </div>

          <div
            id="generator"
            className="relative mx-auto w-full max-w-lg rounded-[2.5rem] border-4 border-orange-400 bg-[#ffc982] p-4 shadow-[0_10px_0_#df782f,0_20px_40px_rgb(133_74_31_/_0.2)] sm:p-6"
          >
            <div className="rounded-[2rem] border-2 border-white/90 bg-[#fffaf4]/95 p-5 shadow-[inset_0_2px_8px_rgb(255_255_255_/_0.9),0_5px_0_rgb(199_112_48_/_0.15)] sm:p-8">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-600">
                    {isPremium ? "Akun Premium" : "Inspirasi hari ini"}
                  </p>
                  <h2 className="mt-1 text-2xl font-black text-slate-900">
                    Isi kulkasmu?
                  </h2>
                </div>
                <Image
              src="/logo-masakin.png"
              alt=""
              width={48}
              height={48}
            />
              </div>
              <RecipeGenerator
                isPremium={isPremium}
                isSignedIn={Boolean(user)}
                initialRemaining={remainingGenerations}
              />
            </div>
            <p className="px-2 pt-5 text-center text-sm font-bold text-orange-950">
              Resep baru dari bahan sederhana 💛
            </p>
          </div>
        </section>

        <footer className="flex flex-col justify-between gap-2 py-5 text-sm font-semibold text-slate-600 sm:flex-row">
          <span>Masak.in — ide baik untuk isi kulkasmu.</span>
          <span>Mulai gratis · Upgrade kapan saja</span>
        </footer>
      </div>
    </main>
  );
}

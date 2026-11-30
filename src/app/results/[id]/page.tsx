import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import RecipeCarousel from "@/components/recipe-carousel";
import { createClient } from "@/lib/supabase/server";
import { isRecipeArray } from "@/lib/recipes/validation";

type PremiumResultsPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function PremiumResultsPage({
  params,
}: PremiumResultsPageProps) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (!user && authError?.name === "AuthSessionMissingError") {
    redirect("/");
  }
  if (authError) {
    throw new Error(`Unable to validate the current user: ${authError.message}`);
  }
  if (!user) redirect("/");

  const { data: savedRecipe, error } = await supabase
    .from("saved_recipes")
    .select("recipe_data")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (error) {
    if (error.code === "PGRST116") notFound();
    console.error("Unable to load saved recipes:", error.message);
    throw new Error(`Unable to load saved recipes: ${error.message}`);
  }

  if (!isRecipeArray(savedRecipe.recipe_data, 5, true)) {
    console.error("Saved premium recipe set has an invalid shape.");
    notFound();
  }

  return (
    <main className="min-h-screen px-5 py-6 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-3"
            aria-label="Kembali ke Masak.in"
          >
            <Image
              src="/logo-masakin.png"
              alt=""
              width={48}
              height={48}
              className="size-12 rounded-2xl object-cover shadow-clay"
            />
            <span className="text-xl font-extrabold tracking-tight text-slate-800">
              Masak<span className="text-orange-500">.</span>in
            </span>
          </Link>
          <Link
            href="/recipes"
            className="rounded-2xl bg-orange-100 px-4 py-3 text-sm font-bold text-orange-800 shadow-clay transition hover:bg-orange-200"
          >
            Semua resep
          </Link>
          <Link
            href="/#generator"
            className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-clay transition hover:bg-orange-50"
          >
            Resep baru
          </Link>
        </header>

        <section className="mt-12">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">
            Koleksi Premium
          </p>
          <h1 className="mt-2 text-3xl font-black text-slate-800 sm:text-4xl">
            Lima ide untuk bahanmu
          </h1>
          <p className="mt-3 text-slate-600">
            Resep ini tersimpan di akunmu. Geser kartu untuk menjelajahinya.
          </p>
          <div className="mt-8">
            <RecipeCarousel recipes={savedRecipe.recipe_data} isPremium />
          </div>
        </section>
      </div>
    </main>
  );
}

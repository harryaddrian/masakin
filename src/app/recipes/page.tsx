import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isRecipeArray } from "@/lib/recipes/validation";

export default async function SavedRecipesPage() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (!user && authError?.name === "AuthSessionMissingError") redirect("/");
  if (authError) {
    throw new Error(`Unable to validate the current user: ${authError.message}`);
  }
  if (!user) redirect("/");

  const { data: savedRecipes, error } = await supabase
    .from("saved_recipes")
    .select("id, recipe_data, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Unable to load saved recipes:", error.message);
    throw new Error(`Unable to load saved recipes: ${error.message}`);
  }

  const recipes = savedRecipes.map((savedRecipe) => {
    if (!isRecipeArray(savedRecipe.recipe_data, 5, true)) {
      console.error(`Saved recipe ${savedRecipe.id} has an invalid shape.`);
      throw new Error("Data resep tersimpan tidak valid.");
    }

    return {
      id: savedRecipe.id,
      createdAt: savedRecipe.created_at,
      recipes: savedRecipe.recipe_data,
    };
  });

  return (
    <main className="min-h-screen px-5 py-6 sm:px-10 lg:px-16">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between gap-4">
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
              masak<span className="text-orange-500">.</span>in
            </span>
          </Link>
          <Link
            href="/#generator"
            className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-clay transition hover:bg-orange-50"
          >
            Buat resep baru
          </Link>
        </header>

        <section className="mt-12">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">
            Koleksi Premium
          </p>
          <h1 className="mt-2 text-3xl font-black text-slate-800 sm:text-4xl">
            Resep tersimpan
          </h1>
          <p className="mt-3 text-slate-600">
            Semua kumpulan resep yang pernah kamu buat dengan akun ini.
          </p>

          {recipes.length ? (
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {recipes.map((savedRecipe) => (
                <Link
                  key={savedRecipe.id}
                  href={`/results/${encodeURIComponent(savedRecipe.id)}`}
                  className="rounded-[2rem] bg-[#fff9f0] p-6 shadow-clay transition hover:-translate-y-1 hover:shadow-clay-card"
                >
                  <p className="text-xs font-bold uppercase tracking-wide text-orange-700">
                    {new Intl.DateTimeFormat("id-ID", {
                      dateStyle: "long",
                      timeStyle: "short",
                      timeZone: "Asia/Jakarta",
                    }).format(new Date(savedRecipe.createdAt))}
                  </p>
                  <h2 className="mt-2 text-xl font-extrabold text-slate-800">
                    {savedRecipe.recipes[0].name}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    {savedRecipe.recipes.length} ide resep
                    {savedRecipe.recipes.length > 1 ? " · " : ""}
                    {savedRecipe.recipes.slice(1, 3).map((recipe) => recipe.name).join(" · ")}
                  </p>
                  <span className="mt-5 inline-flex rounded-xl bg-orange-100 px-4 py-2 text-sm font-bold text-orange-800">
                    Lihat resep →
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="mt-8 rounded-[2rem] bg-[#fff9f0] px-6 py-12 text-center shadow-clay">
              <p className="text-4xl" aria-hidden="true">
                🥣
              </p>
              <h2 className="mt-4 text-xl font-extrabold text-slate-800">
                Belum ada resep tersimpan
              </h2>
              <p className="mt-2 text-slate-600">
                Resep Premium yang kamu buat akan muncul di sini.
              </p>
              <Link
                href="/#generator"
                className="mt-6 inline-flex rounded-2xl bg-orange-500 px-5 py-3 font-bold text-white shadow-clay"
              >
                Mulai buat resep
              </Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

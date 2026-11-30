"use client";

import { useRef, useState } from "react";
import type { Recipe } from "@/lib/recipes/types";

type RecipeCarouselProps = {
  recipes: Recipe[];
  isPremium: boolean;
};

export default function RecipeCarousel({
  recipes,
  isPremium,
}: RecipeCarouselProps) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  function updateActiveIndex() {
    const carousel = carouselRef.current;
    if (!carousel) return;

    setActiveIndex(
      Math.min(
        recipes.length - 1,
        Math.round(carousel.scrollLeft / carousel.clientWidth),
      ),
    );
  }

  function moveCarousel(direction: -1 | 1) {
    const carousel = carouselRef.current;
    if (!carousel) return;

    carousel.scrollBy({
      left: direction * carousel.clientWidth,
      behavior: "smooth",
    });
  }

  return (
    <section className="w-full" aria-label="Pilihan resep">
      <div className="mb-5 flex items-center justify-between gap-4">
        <p className="text-sm font-bold text-slate-600">
          Resep {activeIndex + 1} dari {recipes.length}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => moveCarousel(-1)}
            disabled={activeIndex === 0}
            aria-label="Resep sebelumnya"
            className="grid size-11 place-items-center rounded-2xl bg-white text-lg font-bold text-slate-700 shadow-clay transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => moveCarousel(1)}
            disabled={activeIndex === recipes.length - 1}
            aria-label="Resep berikutnya"
            className="grid size-11 place-items-center rounded-2xl bg-white text-lg font-bold text-slate-700 shadow-clay transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            →
          </button>
        </div>
      </div>

      <div
        ref={carouselRef}
        onScroll={updateActiveIndex}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-[2rem] scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {recipes.map((recipe, index) => (
          <article
            key={`${recipe.name}-${index}`}
            aria-label={`Resep ${index + 1}: ${recipe.name}`}
            className="w-full shrink-0 snap-center rounded-[2rem] bg-[#e7f1df] p-5 shadow-clay-card sm:p-8"
          >
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-green-700">
              Ide resep {index + 1}
            </p>
            <h2 className="mt-2 flex items-center gap-3 text-2xl font-extrabold text-slate-800 sm:text-3xl">
              <span aria-hidden="true" className="text-3xl sm:text-4xl">
                {recipe.emoji || "🍽️"}
              </span>
              {recipe.name}
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {recipe.description}
            </p>
            <a
              href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                recipe.youtube_query || `cara membuat ${recipe.name}`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex rounded-2xl bg-red-100 px-4 py-3 text-sm font-bold text-red-800 shadow-clay transition hover:bg-red-200"
            >
              ▶ Tonton Video Tutorial
            </a>

            <div className="mt-5 flex flex-wrap gap-2 text-xs font-bold text-green-900">
              <span className="rounded-full bg-white/80 px-3 py-2">
                ⏱ {recipe.prepTimeMinutes} menit
              </span>
              <span className="rounded-full bg-white/80 px-3 py-2">
                🔥 {recipe.totalCalories} kalori
              </span>
              <span className="rounded-full bg-white/80 px-3 py-2">
                🍽 {recipe.servings} porsi
              </span>
            </div>

            {isPremium && recipe.macros && (
              <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs">
                {[
                  ["Protein", recipe.macros.proteinGrams],
                  ["Karbo", recipe.macros.carbohydratesGrams],
                  ["Lemak", recipe.macros.fatGrams],
                ].map(([label, amount]) => (
                  <div
                    key={label}
                    className="rounded-2xl bg-white/80 px-2 py-3 shadow-clay"
                  >
                    <p className="font-bold text-slate-500">{label}</p>
                    <p className="mt-1 font-extrabold text-slate-800">
                      {amount} g
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="font-extrabold text-slate-800">Bahan</h3>
                <ul className="mt-3 space-y-2 text-sm leading-5 text-slate-700">
                  {recipe.ingredients.map((ingredient, ingredientIndex) => (
                    <li key={`${ingredient.name}-${ingredientIndex}`}>
                      <span className="font-semibold">{ingredient.name}</span>
                      {" — "}
                      {ingredient.quantity}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-extrabold text-slate-800">
                  Langkah memasak
                </h3>
                <ol className="mt-3 space-y-3 text-sm leading-5 text-slate-700">
                  {recipe.steps.map((step, stepIndex) => (
                    <li key={stepIndex} className="flex gap-3">
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white text-xs font-extrabold text-green-800 shadow-clay">
                        {stepIndex + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-5 flex justify-center gap-2" aria-hidden="true">
        {recipes.map((recipe, index) => (
          <span
            key={`${recipe.name}-dot`}
            className={`h-2.5 rounded-full transition-all ${
              index === activeIndex ? "w-7 bg-orange-500" : "w-2.5 bg-orange-200"
            }`}
          />
        ))}
      </div>
      <p className="mt-3 text-center text-xs font-medium text-slate-500">
        Geser kartu untuk melihat resep lainnya
      </p>
    </section>
  );
}

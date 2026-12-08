"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import RecipeCarousel from "@/components/recipe-carousel";
import type { Recipe } from "@/lib/recipes/types";
import {
  FREE_RESULTS_KEY,
  GENERATION_ERROR_EVENT,
  GENERATION_ERROR_KEY,
  PENDING_RECIPE_REQUEST_KEY,
  type RecipeGenerationRequest,
} from "@/lib/recipes/workflow";
import { isRecipeArray } from "@/lib/recipes/validation";

const ANONYMOUS_USAGE_KEY = "masakin:anonymous-generations";
const kitchenScenes = [
  { emoji: "🥕", title: "Siapkan talenan", detail: "Bahan-bahan mulai berkumpul..." },
  { emoji: "🧂", title: "Pilih bumbu favorit", detail: "Sedikit bumbu, banyak kemungkinan." },
  { emoji: "🍳", title: "Aduk ide resep", detail: "Kreasi lezat sedang dibayangkan." },
  { emoji: "🍽️", title: "Siap disajikan", detail: "Sebentar lagi, ide masakanmu muncul." },
];

export default function FreeResultsPage() {
  const router = useRouter();
  const hasStartedGeneration = useRef(false);
  const [recipes, setRecipes] = useState<Recipe[] | null>(null);
  const [isGenerating, setIsGenerating] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [retryAttempt, setRetryAttempt] = useState(0);
  const [kitchenSceneIndex, setKitchenSceneIndex] = useState(0);

  useEffect(() => {
    if (!isGenerating) return;

    const intervalId = window.setInterval(() => {
      setKitchenSceneIndex((index) => (index + 1) % kitchenScenes.length);
    }, 3200);

    return () => window.clearInterval(intervalId);
  }, [isGenerating]);

  useEffect(() => {
    if (hasStartedGeneration.current) return;
    hasStartedGeneration.current = true;

    async function loadOrGenerateRecipes() {
      try {
        const pendingRequest = window.sessionStorage.getItem(
          PENDING_RECIPE_REQUEST_KEY,
        );
        if (pendingRequest) {
          const parsedRequest: unknown = JSON.parse(pendingRequest);
          if (!isGenerationRequest(parsedRequest)) {
            throw new Error("Data permintaan resep tidak valid. Silakan coba lagi.");
          }

          setIsGenerating(true);
          const response = await fetch("/api/recipes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(parsedRequest),
          });
          const result: unknown = await response.json();

          if (!response.ok) {
            if (
              response.status === 429 &&
              result &&
              typeof result === "object" &&
              "upgrade" in result &&
              (result.upgrade === "login" || result.upgrade === "premium")
            ) {
              window.sessionStorage.removeItem(PENDING_RECIPE_REQUEST_KEY);
              router.replace(
                result.upgrade === "login" ? "/?upgrade=login" : "/?upgrade=1",
              );
              return;
            }

            const message =
              result &&
              typeof result === "object" &&
              "error" in result &&
              typeof result.error === "string"
                ? result.error
                : "Permintaan resep gagal.";
            if (response.status >= 500) {
              setCanRetry(true);
              setErrorMessage(message);
              return;
            }
            throw new Error(message);
          }

          if (!result || typeof result !== "object" || !("recipes" in result)) {
            throw new Error("Respons tidak berisi tepat dua resep yang valid.");
          }

          if ("tier" in result && result.tier === "premium") {
            if (
              !isRecipeArray(result.recipes, 5, true) ||
              !("savedRecipeId" in result) ||
              typeof result.savedRecipeId !== "string"
            ) {
              throw new Error(
                "Respons Premium tidak berisi tepat lima resep valid.",
              );
            }

            window.sessionStorage.removeItem(PENDING_RECIPE_REQUEST_KEY);
            router.replace(`/results/${encodeURIComponent(result.savedRecipeId)}`);
            return;
          }

          if (!isRecipeArray(result.recipes, 2, false)) {
            throw new Error("Respons tidak berisi tepat dua resep yang valid.");
          }

          window.sessionStorage.setItem(
            FREE_RESULTS_KEY,
            JSON.stringify(result.recipes),
          );
          window.sessionStorage.removeItem(PENDING_RECIPE_REQUEST_KEY);

          if ("anonymous" in result && result.anonymous === true) {
            const currentDate = getJakartaDate();
            const storedUsage = window.localStorage.getItem(ANONYMOUS_USAGE_KEY);
            const parsedUsage: unknown = storedUsage
              ? JSON.parse(storedUsage)
              : null;
            const currentCount =
              parsedUsage &&
              typeof parsedUsage === "object" &&
              "date" in parsedUsage &&
              "count" in parsedUsage &&
              parsedUsage.date === currentDate &&
              typeof parsedUsage.count === "number"
                ? parsedUsage.count
                : 0;
            window.localStorage.setItem(
              ANONYMOUS_USAGE_KEY,
              JSON.stringify({ date: currentDate, count: currentCount + 1 }),
            );
          }

          setRecipes(result.recipes);
          return;
        }

        const storedRecipes = window.sessionStorage.getItem(FREE_RESULTS_KEY);
        if (!storedRecipes) {
          setIsGenerating(false);
          setErrorMessage("Hasil resep tidak ditemukan. Silakan buat resep baru.");
          return;
        }

        const parsedRecipes: unknown = JSON.parse(storedRecipes);
        if (!isRecipeArray(parsedRecipes, 2, false)) {
          setIsGenerating(false);
          setErrorMessage("Data hasil resep tidak valid. Silakan buat resep baru.");
          return;
        }
        setIsGenerating(false);
        setRecipes(parsedRecipes);
      } catch (error) {
        if (error instanceof TypeError) {
          setCanRetry(true);
          setErrorMessage(
            "Koneksi terputus sebelum hasil resep diterima. Permintaan tetap tersimpan; coba lagi.",
          );
          return;
        }

        const message =
          error instanceof Error
            ? error.message
            : "Terjadi kesalahan saat membuat resep.";
        window.sessionStorage.removeItem(PENDING_RECIPE_REQUEST_KEY);
        window.sessionStorage.setItem(GENERATION_ERROR_KEY, message);
        window.dispatchEvent(new Event(GENERATION_ERROR_EVENT));
        router.back();
      } finally {
        setIsGenerating(false);
      }
    }

    void loadOrGenerateRecipes();
  }, [retryAttempt, router]);

  function retryGeneration() {
    hasStartedGeneration.current = false;
    setCanRetry(false);
    setErrorMessage(null);
    setIsGenerating(true);
    setRetryAttempt((attempt) => attempt + 1);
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
            href="/#generator"
            replace
            onClick={() => {
              window.sessionStorage.removeItem(FREE_RESULTS_KEY);
              window.sessionStorage.removeItem(PENDING_RECIPE_REQUEST_KEY);
            }}
            className="rounded-2xl bg-white px-4 py-3 text-sm font-bold text-slate-700 shadow-clay transition hover:bg-orange-50"
          >
            Resep baru
          </Link>
        </header>

        <section className="mt-12">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-orange-700">
            Hasil racikanmu
          </p>
          <h1 className="mt-2 text-3xl font-black text-slate-800 sm:text-4xl">
            Dua ide lezat untuk dicoba
          </h1>
          <p className="mt-3 text-slate-600">
            Pilih resep favoritmu, lalu geser untuk melihat pilihan berikutnya.
          </p>

          {isGenerating ? (
            <div
              role="status"
              aria-live="polite"
              className="mt-8 rounded-[2rem] bg-[#fff9f0] p-8 text-center shadow-clay-card"
            >
              <div className="mx-auto grid size-24 place-items-center rounded-[2rem] bg-orange-100 shadow-clay">
                <span
                  key={kitchenSceneIndex}
                  className="animate-bounce text-5xl"
                  aria-hidden="true"
                >
                  {kitchenScenes[kitchenSceneIndex].emoji}
                </span>
              </div>
              <h2 className="mt-6 text-xl font-extrabold text-slate-800">
                {kitchenScenes[kitchenSceneIndex].title}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {kitchenScenes[kitchenSceneIndex].detail}
              </p>
              <p className="mt-3 text-xs text-slate-400">
                Animasi suasana dapur—bukan indikator progres sebenarnya.
              </p>
              <div className="mx-auto mt-7 max-w-md space-y-3" aria-hidden="true">
                <div className="h-4 animate-pulse rounded-full bg-orange-100 shadow-clay" />
                <div className="h-4 w-4/5 animate-pulse rounded-full bg-green-100 shadow-clay" />
                <div className="h-4 w-3/5 animate-pulse rounded-full bg-yellow-100 shadow-clay" />
              </div>
            </div>
          ) : recipes ? (
            <div className="mt-8">
              <RecipeCarousel recipes={recipes} isPremium={false} />
            </div>
          ) : errorMessage ? (
            <div
              role="alert"
              className="mt-8 rounded-[2rem] bg-rose-100 p-6 text-rose-900 shadow-clay"
            >
              <p className="font-semibold">{errorMessage}</p>
              {canRetry ? (
                <button
                  type="button"
                  onClick={retryGeneration}
                  className="mt-4 inline-flex rounded-xl bg-white px-4 py-2.5 text-sm font-bold shadow-clay"
                >
                  Coba lagi
                </button>
              ) : (
                <Link
                  href="/#generator"
                  className="mt-4 inline-flex rounded-xl bg-white px-4 py-2.5 text-sm font-bold shadow-clay"
                >
                  Kembali ke generator
                </Link>
              )}
            </div>
          ) : (
            <div
              role="status"
              className="mt-8 rounded-[2rem] bg-white p-8 text-center font-semibold text-slate-600 shadow-clay"
            >
              Membuka hasil resep...
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function isGenerationRequest(value: unknown): value is RecipeGenerationRequest {
  if (!value || typeof value !== "object") return false;
  const request = value as Record<string, unknown>;

  return (
    Array.isArray(request.ingredients) &&
    request.ingredients.length > 0 &&
    request.ingredients.every(
      (ingredient) => typeof ingredient === "string",
    ) &&
    typeof request.equipment === "string" &&
    Array.isArray(request.dietaryRestrictions) &&
    request.dietaryRestrictions.every(
      (restriction) => typeof restriction === "string",
    ) &&
    typeof request.cuisine === "string"
  );
}

function getJakartaDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

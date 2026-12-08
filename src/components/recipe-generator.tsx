"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  FREE_RESULTS_KEY,
  GENERATION_ERROR_EVENT,
  GENERATION_ERROR_KEY,
  PENDING_RECIPE_REQUEST_KEY,
  type RecipeGenerationRequest,
} from "@/lib/recipes/workflow";
import { getIngredientValidationError } from "@/lib/recipes/ingredient-validation";

const FREE_DAILY_LIMIT = 3;
const ANONYMOUS_USAGE_KEY = "masakin:anonymous-generations";
const ingredientSuggestions = [
  "ayam",
  "bawang merah",
  "bawang putih",
  "bayam",
  "brokoli",
  "cabai",
  "daging sapi",
  "daun bawang",
  "ikan",
  "jagung",
  "jamur",
  "keju",
  "kentang",
  "kangkung",
  "kecap manis",
  "telur",
  "tempe",
  "tepung terigu",
  "tahu",
  "tomat",
  "udang",
  "wortel",
  "santan",
  "susu",
  "nasi",
  "mie",
];
const equipmentOptions = [
  { label: "Bebas", value: "bebas" },
  { label: "Kompor", value: "Kompor" },
  { label: "Oven", value: "Oven" },
  { label: "Air fryer", value: "Air fryer" },
];
const dietaryOptions = ["Vegetarian", "Vegan", "Bebas gluten", "Bebas susu", "Halal", "Bebas kacang", "Bebas seafood"];
const cuisineOptions = ["Indonesia", "Jepang", "Korea", "Italia", "Thailand"].map(
  (label) => ({ label, value: label }),
);
type SelectOption = { label: string; value: string };

type RecipeGeneratorProps = {
  isPremium: boolean;
  isSignedIn: boolean;
  initialRemaining: number | null;
};

function getLocalDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function ClaySelect({
  id,
  label,
  options,
  value,
  onChange,
}: {
  id: string;
  label: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [isOpen, setIsOpen] = useState(false);
  const selectedIndex = options.findIndex((option) => option.value === value);
  const selectedOption = options[selectedIndex] ?? options[0];
  const optionsId = `${id}-options`;

  useEffect(() => {
    if (!isOpen) return;

    function closeOnOutsideClick(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Node)) return;

      const clickedTrigger = triggerRef.current?.contains(target);
      const clickedOption = optionRefs.current.some((option) =>
        option?.contains(target),
      );
      if (!clickedTrigger && !clickedOption) setIsOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, [isOpen]);

  function focusOption(index: number) {
    const boundedIndex = Math.max(0, Math.min(index, options.length - 1));
    optionRefs.current[boundedIndex]?.focus();
  }

  function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

    event.preventDefault();
    setIsOpen(true);
    const nextIndex = Math.max(
      0,
      Math.min(
        selectedIndex + (event.key === "ArrowDown" ? 1 : -1),
        options.length - 1,
      ),
    );
    window.requestAnimationFrame(() => focusOption(nextIndex));
  }

  function handleOptionKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      focusOption(index + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Home") {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusOption(options.length - 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    }
  }

  return (
    <div>
      <label id={`${id}-label`} className="text-sm font-bold text-slate-700">
        {label}
      </label>
      <div className="relative mt-3">
        <button
          ref={triggerRef}
          type="button"
          aria-labelledby={`${id}-label`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={optionsId}
          onClick={() => setIsOpen((open) => !open)}
          onKeyDown={handleTriggerKeyDown}
          className="flex w-full items-center justify-between rounded-2xl border-2 border-orange-200 bg-[#fffdf9] px-4 py-3.5 text-left text-sm font-bold text-slate-800 shadow-clay outline-none transition hover:border-orange-300 focus:border-orange-400 focus:ring-2 focus:ring-orange-300"
        >
          <span>{selectedOption?.label ?? value}</span>
          <span
            aria-hidden="true"
            className={`text-lg text-orange-700 transition-transform ${
              isOpen ? "rotate-180" : ""
            }`}
          >
            ⌄
          </span>
        </button>
        {isOpen && (
          <div
            id={optionsId}
            role="listbox"
            aria-label={`Pilih ${label.toLowerCase()}`}
            className="absolute z-20 mt-2 w-full rounded-2xl border-2 border-orange-200 bg-[#fffaf4] p-2 shadow-clay-card"
          >
            {options.map((option, index) => {
              const selected = option.value === value;
              return (
                <button
                  ref={(element) => {
                    optionRefs.current[index] = element;
                  }}
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                    triggerRef.current?.focus();
                  }}
                  onKeyDown={(event) => handleOptionKeyDown(event, index)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-bold transition ${
                    selected
                      ? "bg-orange-100 text-orange-900 shadow-clay-pressed"
                      : "text-slate-700 hover:bg-orange-50"
                  }`}
                >
                  {option.label}
                  {selected && (
                    <span aria-hidden="true" className="text-orange-700">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function RecipeGenerator({
  isPremium,
  isSignedIn,
  initialRemaining,
}: RecipeGeneratorProps) {
  const router = useRouter();
  const [ingredients, setIngredients] = useState([""]);
  const [activeIngredientIndex, setActiveIngredientIndex] = useState<
    number | null
  >(null);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const [equipment, setEquipment] = useState("Bebas");
  const [dietaryRestrictions, setDietaryRestrictions] = useState<string[]>([]);
  const [cuisine, setCuisine] = useState("Indonesia");
  const [remaining, setRemaining] = useState<number | null>(initialRemaining);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const ingredientLimit = isPremium ? 5 : 3;
  const visibleIngredients = ingredients.slice(0, ingredientLimit);

  useEffect(() => {
    setIngredients((current) =>
      current.length > ingredientLimit
        ? current.slice(0, ingredientLimit)
        : current,
    );
  }, [ingredientLimit]);

  useEffect(() => {
    function showStoredGenerationError() {
      const message = window.sessionStorage.getItem(GENERATION_ERROR_KEY);
      if (!message) return;

      setErrorMessage(message);
      window.sessionStorage.removeItem(GENERATION_ERROR_KEY);
    }

    showStoredGenerationError();
    window.addEventListener(GENERATION_ERROR_EVENT, showStoredGenerationError);
    window.addEventListener("pageshow", showStoredGenerationError);

    return () => {
      window.removeEventListener(
        GENERATION_ERROR_EVENT,
        showStoredGenerationError,
      );
      window.removeEventListener("pageshow", showStoredGenerationError);
    };
  }, []);

  function updateIngredient(index: number, value: string) {
    setIngredients((current) =>
      current.map((ingredient, itemIndex) =>
        itemIndex === index ? value : ingredient,
      ),
    );
  }

  function getIngredientSuggestions(value: string) {
    const query = value.trim().toLocaleLowerCase("id-ID");
    return ingredientSuggestions
      .map((suggestion) => suggestion.trim())
      .filter(
        (suggestion) =>
          !query || suggestion.toLocaleLowerCase("id-ID").includes(query),
      )
      .slice(0, 6);
  }

  function addIngredient() {
    setIngredients((current) =>
      current.length < ingredientLimit ? [...current, ""] : current,
    );
  }

  function removeIngredient(index: number) {
    setIngredients((current) =>
      current.length > 1
        ? current.filter((_, itemIndex) => itemIndex !== index)
        : current,
    );
  }

  function toggleRestriction(restriction: string) {
    setDietaryRestrictions((current) =>
      current.includes(restriction)
        ? current.filter((item) => item !== restriction)
        : [...current, restriction],
    );
  }

  async function generateRecipe(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!isPremium && isSignedIn && remaining !== null && remaining <= 0) {
      router.push("/?upgrade=1");
      return;
    }

    const ingredientList = visibleIngredients
      .map((ingredient) => ingredient.trim())
      .filter(Boolean);

    if (!ingredientList.length) {
      setErrorMessage("Tambahkan setidaknya satu bahan terlebih dahulu.");
      return;
    }
    const invalidIngredient = ingredientList
      .map(getIngredientValidationError)
      .find((error) => error !== null);
    if (invalidIngredient) {
      setErrorMessage(invalidIngredient);
      return;
    }
    if (!isPremium && ingredientList.length > 3) {
      setErrorMessage("Paket gratis dapat menggunakan maksimal 3 bahan.");
      return;
    }

    if (!isPremium) {
      try {
        window.sessionStorage.removeItem(FREE_RESULTS_KEY);
      } catch {
        setErrorMessage(
          "Penyimpanan sesi browser tidak tersedia untuk membuka hasil resep.",
        );
        return;
      }
    }

    if (!isSignedIn) {
      try {
        window.localStorage.setItem(`${ANONYMOUS_USAGE_KEY}:check`, "1");
        window.localStorage.removeItem(`${ANONYMOUS_USAGE_KEY}:check`);
        const stored = window.localStorage.getItem(ANONYMOUS_USAGE_KEY);
        const parsed: unknown = stored ? JSON.parse(stored) : null;
        const usage =
          parsed &&
          typeof parsed === "object" &&
          "date" in parsed &&
          "count" in parsed &&
          parsed.date === getLocalDate() &&
          typeof parsed.count === "number"
            ? parsed.count
            : 0;

        if (usage >= FREE_DAILY_LIMIT) {
          setRemaining(0);
          router.push("/?upgrade=login");
          return;
        }
      } catch {
        setErrorMessage("Penyimpanan browser tidak tersedia untuk menghitung kuota.");
        return;
      }
    }

    try {
      const generationRequest: RecipeGenerationRequest = {
        ingredients: ingredientList,
        equipment,
        dietaryRestrictions,
        cuisine: isPremium ? cuisine : "",
      };
      window.sessionStorage.removeItem(GENERATION_ERROR_KEY);
      window.sessionStorage.setItem(
        PENDING_RECIPE_REQUEST_KEY,
        JSON.stringify(generationRequest),
      );
      router.push("/results");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? "Penyimpanan browser tidak tersedia untuk memulai proses resep."
          : "Terjadi kesalahan saat membuka halaman hasil.",
      );
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={generateRecipe} className="space-y-6">
        <div>
          <div className="flex items-center justify-between gap-3">
            <label className="text-sm font-bold text-slate-700">
              Bahan yang tersedia
            </label>
            <span className="text-xs font-semibold text-slate-500">
              {visibleIngredients.length} dari {ingredientLimit} bahan
            </span>
          </div>
          <div className="mt-3 space-y-3">
            {visibleIngredients.map((ingredient, index) => (
              <div key={index} className="flex items-center gap-2">
                <div
                  className="relative min-w-0 flex-1"
                  onBlur={(event) => {
                    if (
                      !(event.relatedTarget instanceof Node) ||
                      !event.currentTarget.contains(event.relatedTarget)
                    ) {
                      setActiveIngredientIndex((current) =>
                        current === index ? null : current,
                      );
                      setActiveSuggestionIndex(-1);
                    }
                  }}
                >
                  <input
                    value={ingredient}
                    onChange={(event) => {
                      updateIngredient(index, event.target.value);
                      setActiveIngredientIndex(index);
                      setActiveSuggestionIndex(-1);
                    }}
                    onFocus={() => {
                      setActiveIngredientIndex(index);
                      setActiveSuggestionIndex(-1);
                    }}
                    onKeyDown={(event) => {
                      const suggestions = getIngredientSuggestions(ingredient);
                      if (event.key === "ArrowDown" && suggestions.length) {
                        event.preventDefault();
                        setActiveIngredientIndex(index);
                        setActiveSuggestionIndex((current) =>
                          Math.min(current + 1, suggestions.length - 1),
                        );
                      } else if (
                        event.key === "ArrowUp" &&
                        activeIngredientIndex === index &&
                        suggestions.length
                      ) {
                        event.preventDefault();
                        setActiveSuggestionIndex((current) =>
                          Math.max(current - 1, 0),
                        );
                      } else if (
                        event.key === "Enter" &&
                        activeIngredientIndex === index &&
                        activeSuggestionIndex >= 0 &&
                        suggestions[activeSuggestionIndex]
                      ) {
                        event.preventDefault();
                        updateIngredient(index, suggestions[activeSuggestionIndex]);
                        setActiveIngredientIndex(null);
                        setActiveSuggestionIndex(-1);
                      } else if (event.key === "Escape") {
                        setActiveIngredientIndex(null);
                        setActiveSuggestionIndex(-1);
                      }
                    }}
                    maxLength={60}
                    role="combobox"
                    aria-label={`Bahan ${index + 1}`}
                    aria-autocomplete="list"
                    aria-expanded={
                      activeIngredientIndex === index &&
                      getIngredientSuggestions(ingredient).length > 0
                    }
                    aria-controls={`ingredient-suggestions-${index}`}
                    aria-activedescendant={
                      activeIngredientIndex === index &&
                      activeSuggestionIndex >= 0
                        ? `ingredient-suggestion-${index}-${activeSuggestionIndex}`
                        : undefined
                    }
                    placeholder={["Contoh: telur", "Contoh: bayam", "Contoh: keju"][index] ?? "Bahan lainnya"}
                    className="w-full rounded-2xl border-2 border-orange-200 bg-[#fffdf9] px-4 py-3.5 text-sm font-semibold text-slate-800 shadow-clay outline-none placeholder:text-slate-500 focus:border-orange-400 focus:ring-2 focus:ring-orange-300"
                  />
                  {activeIngredientIndex === index && (
                    <div
                      id={`ingredient-suggestions-${index}`}
                      role="listbox"
                      aria-label={`Saran bahan ${index + 1}`}
                      className="absolute z-30 mt-2 w-full rounded-2xl border-2 border-orange-200 bg-[#fffaf4] p-2 shadow-clay-card"
                    >
                      {getIngredientSuggestions(ingredient).map(
                        (suggestion, suggestionIndex) => (
                          <button
                            id={`ingredient-suggestion-${index}-${suggestionIndex}`}
                            key={suggestion}
                            type="button"
                            role="option"
                            aria-selected={
                              suggestion.toLocaleLowerCase("id-ID") ===
                              ingredient.trim().toLocaleLowerCase("id-ID")
                            }
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              updateIngredient(index, suggestion);
                              setActiveIngredientIndex(null);
                              setActiveSuggestionIndex(-1);
                            }}
                            className={`w-full rounded-xl px-3 py-2.5 text-left text-sm font-bold transition ${
                              activeSuggestionIndex === suggestionIndex
                                ? "bg-orange-100 text-orange-900"
                                : "text-slate-700 hover:bg-orange-50"
                            }`}
                          >
                            {suggestion}
                          </button>
                        ),
                      )}
                      <p className="px-3 pb-1 pt-2 text-xs font-medium text-slate-500">
                        Tetap bisa mengetik bahan lain.
                      </p>
                    </div>
                  )}
                </div>
                {visibleIngredients.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeIngredient(index)}
                    aria-label={`Hapus bahan ${index + 1}`}
                    className="grid size-11 shrink-0 place-items-center rounded-2xl border-2 border-rose-300 bg-rose-100 text-lg font-bold text-rose-800 shadow-clay transition hover:bg-rose-200"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
          {visibleIngredients.length < ingredientLimit && (
            <button
              type="button"
              onClick={addIngredient}
              className="mt-3 rounded-xl border-2 border-orange-200 bg-orange-50 px-3 py-2 text-sm font-extrabold text-orange-800 transition hover:border-orange-300 hover:bg-orange-100"
            >
              + Tambah bahan
            </button>
          )}
        </div>

        <ClaySelect
          id="equipment"
          label="Alat masak"
          options={equipmentOptions}
          value={equipment.toLowerCase() === "bebas" ? "bebas" : equipment}
          onChange={setEquipment}
        />

        <fieldset>
          <legend className="text-sm font-bold text-slate-700">
            Pantangan makanan
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {dietaryOptions.map((restriction) => {
              const selected = dietaryRestrictions.includes(restriction);
              return (
                <button
                  type="button"
                  key={restriction}
                  aria-pressed={selected}
                  onClick={() => toggleRestriction(restriction)}
                  className={`rounded-full px-3.5 py-2 text-xs font-bold transition ${
                    selected
                      ? "border-2 border-green-500 bg-green-200 text-green-950 shadow-clay-pressed"
                      : "border-2 border-orange-100 bg-white text-slate-700 shadow-clay hover:border-green-300 hover:bg-green-50"
                  }`}
                >
                  {restriction}
                </button>
              );
            })}
          </div>
        </fieldset>

        {isPremium && (
          <ClaySelect
            id="cuisine"
            label="Gaya masakan negara"
            options={cuisineOptions}
            value={cuisine}
            onChange={setCuisine}
          />
        )}

        {!isPremium && (
          <p className="text-xs font-medium text-slate-500">
            {remaining === null
              ? "Gratis 3 resep per hari."
              : `Sisa ${remaining} resep gratis hari ini.`}
          </p>
        )}

        <button
          type="submit"
          className="w-full rounded-2xl border-2 border-orange-700 bg-orange-600 px-6 py-4 font-black text-white shadow-[0_7px_0_#a83f15,0_12px_24px_rgb(168_63_21_/_0.2)] transition hover:-translate-y-0.5 hover:bg-orange-700 disabled:translate-y-0 disabled:cursor-wait disabled:opacity-70 disabled:shadow-[0_4px_0_#a83f15]"
        >
          ✨ Buatkan resep
        </button>
      </form>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-2xl bg-rose-100 px-4 py-3 text-sm font-medium text-rose-800"
        >
          {errorMessage}
        </p>
      )}

    </div>
  );
}

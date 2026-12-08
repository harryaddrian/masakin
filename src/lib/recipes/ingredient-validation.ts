const suspiciousInstructionPattern =
  /\b(?:ignore|forget|disregard)\s+(?:all\s+)?(?:previous|prior|above)\s+(?:instructions?|prompts?)\b|\b(?:system|developer)\s+prompt\b|\b(?:buatkan|tolong buat|tulis|jelaskan|ceritakan)\s+(?:saya\s+)?(?:resep|cerita|puisi|kode|program|jawaban)\b|\b(?:write|explain|tell me|generate)\s+(?:a\s+)?(?:story|poem|code|program|recipe)\b/i;

export function getIngredientValidationError(ingredient: string) {
  const value = ingredient.trim();

  if (!value) return "Nama bahan tidak boleh kosong.";
  if (value.length > 60) return "Nama bahan maksimal 60 karakter.";
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return "Nama bahan tidak boleh berisi karakter kontrol.";
  }
  if (/\b(?:https?:\/\/|www\.|javascript:|data:)/i.test(value)) {
    return "Masukkan nama bahan, bukan tautan.";
  }
  if (!/\p{L}/u.test(value)) {
    return "Masukkan nama bahan menggunakan teks.";
  }
  if (suspiciousInstructionPattern.test(value)) {
    return "Masukkan nama bahan makanan, bukan perintah atau permintaan.";
  }

  return null;
}

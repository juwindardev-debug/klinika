import { describe, expect, it } from "vitest";
import { slugify } from "@/lib/utils/slug";

describe("slugify", () => {
  it("lowercases and hyphenates", () => {
    expect(slugify("Klinik Sehat Bersama")).toBe("klinik-sehat-bersama");
  });

  it("strips diacritics", () => {
    expect(slugify("Café Déjà Vu")).toBe("cafe-deja-vu");
  });

  it("collapses non-alphanumerics and trims hyphens", () => {
    expect(slugify("  DentalCare++ 2026!! ")).toBe("dentalcare-2026");
  });

  it("caps length at 40 chars", () => {
    const out = slugify("a".repeat(100));
    expect(out.length).toBeLessThanOrEqual(40);
  });
});

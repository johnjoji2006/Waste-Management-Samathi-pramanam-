import { describe, expect, it } from "vitest";
import { buildShopSearchOrFilters, tokenizeSearchQuery } from "@/lib/domain/search";

describe("tokenizeSearchQuery", () => {
  it("normalizes punctuation, slashes, and extra spaces", () => {
    expect(tokenizeSearchQuery("  uj   chicken  ")).toEqual(["uj", "chicken"]);
    expect(tokenizeSearchQuery("HWMS-WCN4, (test)")).toEqual(["HWMS", "WCN4", "test"]);
    expect(tokenizeSearchQuery("12/35B")).toEqual(["12", "35B"]);
  });

  it("returns empty array for blank or punctuation-only input", () => {
    expect(tokenizeSearchQuery("   ")).toEqual([]);
    expect(tokenizeSearchQuery("%,*()")).toEqual([]);
  });
});

describe("buildShopSearchOrFilters", () => {
  it("handles space-insensitive 2-char prefixes like 'uj' without distant false positives", () => {
    const filters = buildShopSearchOrFilters("uj chicken");
    expect(filters).toHaveLength(2);
    expect(filters[0]).toContain("shop_name.ilike.%uj%");
    expect(filters[0]).toContain("shop_name.ilike.%u_j%");
    expect(filters[1]).toContain("shop_name.ilike.%c%h%i%c%k%e%n%");
  });

  it("handles joined words like 'ujchicken' across multiple fields", () => {
    const filters = buildShopSearchOrFilters("ujchicken");
    expect(filters).toHaveLength(1);
    expect(filters[0]).toContain("shop_name.ilike.%u%j%c%h%i%c%k%e%n%");
    expect(filters[0]).toContain("owner_name.ilike.%u%j%c%h%i%c%k%e%n%");
    expect(filters[0]).toContain("ward.ilike.%u%j%c%h%i%c%k%e%n%");
    expect(filters[0]).toContain("created_by.ilike.%u%j%c%h%i%c%k%e%n%");
  });
});

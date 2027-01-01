import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { breedPhoto, dogPhoto } from "../src/shared/breeds";
import { buildSeed } from "../src/worker/seed";

describe("breed photos", () => {
  it("matches common spellings", () => {
    expect(breedPhoto("Siberian Husky")).toContain("husky");
    expect(breedPhoto("yorkie")).toContain("yorkshire");
    expect(breedPhoto("English Springer Spaniel")).toContain("springer");
    expect(breedPhoto("Frenchie")).toContain("french-bulldog");
    expect(breedPhoto("Toy Poodle")).toContain("poodle");
    expect(breedPhoto("Cavapoo")).toContain("cavapoo");
    expect(breedPhoto("Great Dane")).toBeUndefined();
  });

  it("prefers the dog's own photo", () => {
    expect(dogPhoto({ photoUrl: "/mine.jpg", breed: "Pomeranian" })).toBe("/mine.jpg");
  });

  it("has a real file for every seeded dog's breed", () => {
    for (const d of buildSeed().dogs) {
      const url = dogPhoto(d);
      expect(url, d.breed).toBeTruthy();
      expect(existsSync(`public${url}`), url).toBe(true);
    }
  });
});

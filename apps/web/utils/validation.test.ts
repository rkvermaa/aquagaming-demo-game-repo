import { describe, it, expect } from "vitest";
import { isValidEmail, isNonEmpty, isSameOriginPath } from "@/utils/validation";

describe("isValidEmail", () => {
  it("accepts a well-formed email address", () => {
    expect(isValidEmail("player@example.com")).toBe(true);
  });

  it("accepts an email with a subdomain", () => {
    expect(isValidEmail("player@mail.example.co.uk")).toBe(true);
  });

  it("accepts an email with plus addressing", () => {
    expect(isValidEmail("player+tag@example.com")).toBe(true);
  });

  it("rejects an empty string", () => {
    expect(isValidEmail("")).toBe(false);
  });

  it("rejects a string with no @", () => {
    expect(isValidEmail("notanemail")).toBe(false);
  });

  it("rejects a string with @ but no domain", () => {
    expect(isValidEmail("player@")).toBe(false);
  });

  it("rejects a string with @ but no TLD", () => {
    expect(isValidEmail("player@example")).toBe(false);
  });

  it("rejects a string with no local part", () => {
    expect(isValidEmail("@example.com")).toBe(false);
  });

  it("rejects a string with spaces", () => {
    expect(isValidEmail("pla yer@example.com")).toBe(false);
  });

  it("trims surrounding whitespace before checking", () => {
    expect(isValidEmail("  player@example.com  ")).toBe(true);
  });
});

describe("isNonEmpty", () => {
  it("returns true for a non-empty string", () => {
    expect(isNonEmpty("secret")).toBe(true);
  });

  it("returns false for an empty string", () => {
    expect(isNonEmpty("")).toBe(false);
  });

  it("returns false for a whitespace-only string", () => {
    expect(isNonEmpty("   ")).toBe(false);
  });

  it("returns true for a single character", () => {
    expect(isNonEmpty("x")).toBe(true);
  });
});

describe("isSameOriginPath", () => {
  it("accepts a root-relative path", () => {
    expect(isSameOriginPath("/lobby")).toBe(true);
  });

  it("accepts a nested root-relative path", () => {
    expect(isSameOriginPath("/games/aztec-riches")).toBe(true);
  });

  it("rejects an absolute http URL", () => {
    expect(isSameOriginPath("http://evil.com/steal")).toBe(false);
  });

  it("rejects an absolute https URL", () => {
    expect(isSameOriginPath("https://evil.com/steal")).toBe(false);
  });

  it("rejects a protocol-relative URL", () => {
    expect(isSameOriginPath("//evil.com/steal")).toBe(false);
  });

  it("rejects an empty string", () => {
    expect(isSameOriginPath("")).toBe(false);
  });

  it("rejects a relative path without leading slash", () => {
    expect(isSameOriginPath("lobby")).toBe(false);
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
  type SessionUser,
} from "../auth";

describe("password hashing (scrypt)", () => {
  it("verifies a correct password against its generated hash", () => {
    const hash = hashPassword("Snpmb2026!Aman");
    expect(hash).toContain(":");
    expect(verifyPassword("Snpmb2026!Aman", hash)).toBe(true);
  });

  it("rejects an incorrect password", () => {
    const hash = hashPassword("Snpmb2026!Aman");
    expect(verifyPassword("WrongPassword", hash)).toBe(false);
    expect(verifyPassword("", hash)).toBe(false);
  });

  it("generates distinct hashes with unique random salts for the same password", () => {
    const hash1 = hashPassword("SamePassword123");
    const hash2 = hashPassword("SamePassword123");

    expect(hash1).not.toBe(hash2);
    expect(hash1.split(":")[0]).not.toBe(hash2.split(":")[0]);
    expect(verifyPassword("SamePassword123", hash1)).toBe(true);
    expect(verifyPassword("SamePassword123", hash2)).toBe(true);
  });

  it("returns false for malformed stored hashes", () => {
    expect(verifyPassword("secret", "")).toBe(false);
    expect(verifyPassword("secret", "no-colon-separator")).toBe(false);
    expect(verifyPassword("secret", "onlysalt:")).toBe(false);
    expect(verifyPassword("secret", ":onlyhash")).toBe(false);
    expect(verifyPassword("secret", "a:b:c")).toBe(false);
    expect(verifyPassword("secret", "deadbeef:short")).toBe(false);
  });
});

describe("session tokens (HMAC-SHA256)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("creates and verifies a valid token decoding to the exact SessionUser", () => {
    const adminUser: SessionUser = {
      id: "usr-admin-1",
      username: "admin",
      name: "Admin Kurikulum",
      role: "ADMIN",
      studentId: null,
    };
    const siswaUser: SessionUser = {
      id: "usr-siswa-1",
      username: "0081234561",
      name: "Raka Pradipta",
      role: "SISWA",
      studentId: "stu-001",
    };

    const adminToken = createSessionToken(adminUser);
    const siswaToken = createSessionToken(siswaUser);

    expect(verifySessionToken(adminToken)).toEqual(adminUser);
    expect(verifySessionToken(siswaToken)).toEqual(siswaUser);
  });

  it("returns null when the payload is tampered with", () => {
    const user: SessionUser = {
      id: "usr-siswa-1",
      username: "0081234561",
      name: "Raka Pradipta",
      role: "SISWA",
      studentId: "stu-001",
    };
    const token = createSessionToken(user);
    const [, signature] = token.split(".");

    const tamperedPayload = Buffer.from(
      JSON.stringify({
        ...user,
        role: "ADMIN",
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
      "utf8"
    ).toString("base64url");

    expect(verifySessionToken(`${tamperedPayload}.${signature}`)).toBeNull();
  });

  it("returns null when the signature is tampered with", () => {
    const user: SessionUser = {
      id: "usr-panitia-1",
      username: "panitia",
      name: "Panitia SNBP",
      role: "PANITIA",
      studentId: null,
    };
    const token = createSessionToken(user);
    const [payload, signature] = token.split(".");

    const flippedChar = signature[0] === "A" ? "B" : "A";
    const tamperedSig = flippedChar + signature.slice(1);

    expect(verifySessionToken(`${payload}.${tamperedSig}`)).toBeNull();
  });

  it("returns null for malformed tokens", () => {
    expect(verifySessionToken("")).toBeNull();
    expect(verifySessionToken("not-a-valid-token")).toBeNull();
    expect(verifySessionToken("a.b.c")).toBeNull();
    expect(verifySessionToken(".signatureOnly")).toBeNull();
    expect(verifySessionToken("payloadOnly.")).toBeNull();
  });

  it("returns null when the token has expired", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    const user: SessionUser = {
      id: "usr-admin-1",
      username: "admin",
      name: "Admin Kurikulum",
      role: "ADMIN",
      studentId: null,
    };
    const token = createSessionToken(user);
    expect(verifySessionToken(token)).toEqual(user);

    // Advance past 7-day TTL
    vi.advanceTimersByTime(1000 * 60 * 60 * 24 * 7 + 2000);
    expect(verifySessionToken(token)).toBeNull();
  });
});

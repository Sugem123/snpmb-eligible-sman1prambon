import { describe, expect, it } from "vitest";
import { decryptVaultSecret, encryptVaultSecret } from "../vault-crypto";

describe("vault-crypto (AES-256-GCM)", () => {
  it("encrypts and decrypts SNPMB password round-trip", () => {
    const secret = "Smapra#2026!Aman";
    const enc = encryptVaultSecret(secret);
    expect(enc).not.toContain(secret);
    expect(enc.startsWith("v1:")).toBe(true);
    expect(decryptVaultSecret(enc)).toBe(secret);
  });

  it("produces unique ciphertexts for identical plaintexts (random IV)", () => {
    const a = encryptVaultSecret("PasswordSama123");
    const b = encryptVaultSecret("PasswordSama123");
    expect(a).not.toBe(b);
    expect(decryptVaultSecret(a)).toBe("PasswordSama123");
    expect(decryptVaultSecret(b)).toBe("PasswordSama123");
  });

  it("returns null on tampered or malformed ciphertext", () => {
    expect(decryptVaultSecret(null)).toBeNull();
    expect(decryptVaultSecret("invalid")).toBeNull();
    const enc = encryptVaultSecret("Secret123");
    const tampered = `${enc.slice(0, -2)}ff`;
    expect(decryptVaultSecret(tampered)).toBeNull();
  });
});

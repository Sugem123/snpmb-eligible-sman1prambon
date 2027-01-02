import crypto from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const PREFIX = "v1";

function getVaultKey(): Buffer {
  const secret =
    process.env.SNPMB_VAULT_KEY ||
    process.env.AUTH_SECRET ||
    "snpmb-eligible-local-secret-key-2026";
  return crypto
    .createHash("sha256")
    .update(`snpmb-vault::${secret}`)
    .digest();
}

/**
 * Mengenkripsi password/rahasia akun SNPMB menggunakan AES-256-GCM dengan IV acak.
 * Format hasil: `v1:<ivHex>:<authTagHex>:<cipherHex>`
 */
export function encryptVaultSecret(plaintext: string): string {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return `${PREFIX}:${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Mendekripsi ciphertext AES-256-GCM dari database. Mengembalikan null jika kosong/tidak valid.
 */
export function decryptVaultSecret(
  ciphertext: string | null | undefined
): string | null {
  if (!ciphertext) return null;
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== PREFIX) return null;
  const [, ivHex, tagHex, dataHex] = parts;
  if (!ivHex || !tagHex || !dataHex) return null;

  try {
    const key = getVaultKey();
    const iv = Buffer.from(ivHex, "hex");
    const authTag = Buffer.from(tagHex, "hex");
    const encrypted = Buffer.from(dataHex, "hex");
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

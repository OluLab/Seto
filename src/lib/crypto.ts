import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

export class MissingKey extends Error {}

function key() {
  const value = Buffer.from(process.env.CALENDAR_ENCRYPTION_KEY ?? "", "base64");
  if (value.length !== 32) throw new MissingKey("CALENDAR_ENCRYPTION_KEY is missing or isn't 32 bytes of base64.");
  return value;
}

// AES-256-GCM hides the text and also detects tampering. `owner` is mixed into the
// check, so one user's encrypted value can't be copied onto another's row.
export function encrypt(text: string, owner: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv).setAAD(Buffer.from(owner));
  const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", iv, cipher.getAuthTag(), data]
    .map((part) => (typeof part === "string" ? part : part.toString("base64url")))
    .join(".");
}

export function decrypt(value: string, owner: string) {
  const [version, iv, tag, data] = value.split(".");
  if (version !== "v1") throw new Error("Unknown encryption version");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"), { authTagLength: 16 })
    .setAAD(Buffer.from(owner))
    .setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

export const newToken = () => randomBytes(32).toString("base64url");
/** Must match feed_items() in the database. */
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const decode = (value) => Uint8Array.from(value.match(/../g), (pair) => parseInt(pair, 16));
const text = new TextEncoder();
const keyPattern = /^[a-f0-9]{64}$/;
const idPattern = /^[a-f0-9]{64}$/;
const domain = "jussco-editorial:v2:";

function normalize(email) {
  if (typeof email !== "string") throw Error("invalid_address");
  const value = email.trim().toLowerCase();
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw Error("invalid_address");
  }
  return value;
}

export function privacyConfigured({ identityKey, encryptionKey } = {}) {
  return (
    typeof identityKey === "string" &&
    typeof encryptionKey === "string" &&
    keyPattern.test(identityKey) &&
    keyPattern.test(encryptionKey) &&
    identityKey !== encryptionKey
  );
}

export function createSubscriberPrivacy(keys) {
  if (!privacyConfigured(keys)) throw Error("subscriber_privacy_unavailable");
  const identityKey = crypto.subtle.importKey(
    "raw",
    decode(keys.identityKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const encryptionKey = crypto.subtle.importKey(
    "raw",
    decode(keys.encryptionKey),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  const identity = async (email) =>
    hex(
      new Uint8Array(
        await crypto.subtle.sign("HMAC", await identityKey, text.encode(domain + normalize(email))),
      ),
    );
  const aad = (id) => text.encode(domain + "email:" + id);
  return {
    identity,
    async seal(email) {
      const normalized = normalize(email);
      const id = await identity(normalized);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv, additionalData: aad(id) },
        await encryptionKey,
        text.encode(normalized),
      );
      return { id, ciphertext: "v2:" + hex(iv) + ":" + hex(new Uint8Array(encrypted)) };
    },
    async open({ id, ciphertext }) {
      if (typeof id !== "string" || !idPattern.test(id) || typeof ciphertext !== "string") {
        throw Error("invalid_subscriber_record");
      }
      const match = /^v2:([a-f0-9]{24}):([a-f0-9]{32,2064})$/.exec(ciphertext);
      if (!match || match[2].length % 2 !== 0) throw Error("invalid_subscriber_record");
      const decrypted = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: decode(match[1]), additionalData: aad(id) },
        await encryptionKey,
        decode(match[2]),
      );
      const email = normalize(new TextDecoder("utf-8", { fatal: true }).decode(decrypted));
      if ((await identity(email)) !== id) throw Error("identity_mismatch");
      return email;
    },
  };
}

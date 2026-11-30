// Remembers users who have logged in on this device so they can sign in
// when the server is asleep or offline. Only a salted PBKDF2 hash of the PIN is kept.
const KEY = "swaad.knownUsers";

const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (hex) => Uint8Array.from(hex.match(/../g).map((h) => parseInt(h, 16)));

async function hashPin(pin, saltHex) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  return { salt: toHex(salt), hash: toHex(bits) };
}

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
const save = (known) => localStorage.setItem(KEY, JSON.stringify(known));

export async function rememberUser(user, pin, token) {
  const { salt, hash } = await hashPin(pin);
  save({ ...load(), [user.username]: { ...user, salt, hash, token } });
}

export function updateToken(user, token) {
  const known = load();
  if (known[user.username]) save({ ...known, [user.username]: { ...known[user.username], ...user, token } });
}

export function forgetToken(username) {
  const known = load();
  if (known[username]) save({ ...known, [username]: { ...known[username], token: "" } });
}

// Returns the cached account when the PIN matches and a token is still stored.
export async function checkLocal(username, pin) {
  const k = load()[username];
  if (!k || !k.token) return null;
  const { hash } = await hashPin(pin, k.salt);
  return hash === k.hash ? k : null;
}

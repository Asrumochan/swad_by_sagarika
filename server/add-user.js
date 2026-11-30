// Prints a user document to paste into MongoDB Atlas (database "swaad", collection "users").
// Usage: node add-user.js <username> <name> <admin|user> <pin>
// Needs no database connection or npm install.
import crypto from "node:crypto";

const [username, name, role, pin] = process.argv.slice(2);

if (!username || !name || !["admin", "user"].includes(role) || !pin) {
  console.error("Usage: node add-user.js <username> <name> <admin|user> <pin>");
  process.exit(1);
}
if (!/^[a-z0-9_.-]{3,20}$/.test(username)) {
  console.error("Username must be 3-20 characters, lowercase: a-z 0-9 _ . -");
  process.exit(1);
}
if (!/^\d{4,8}$/.test(pin)) {
  console.error("PIN must be 4-8 digits");
  process.exit(1);
}

const salt = crypto.randomBytes(16);
const hash = crypto.scryptSync(pin, salt, 32);

console.log(
  JSON.stringify(
    {
      username,
      name,
      role,
      salt: salt.toString("hex"),
      hash: hash.toString("hex"),
      tokenVersion: 0,
      createdAt: new Date().toISOString(),
    },
    null,
    2
  )
);

// Bind Harbor Drift Crypto to this repository for predicted-crypto-race-01.
//
// PREDICTED.json in the repo root carries the agent handle, one tiny
// far-below-market resting limit order, and its signed venue receipt.
// The order's client id is the deterministic make.fun nonce:
//   "mf1:" + base32(sha256("makefun predicted bind v1\n" + slug + "\n"
//                          + makefunAccountId + "\n" + agentId))[:40]
// so re-running is idempotent. If PREDICTED.json already exists, this
// script leaves it untouched — the binding order is placed only once.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..");
const SUBMIT_DIR = join(REPO, "..", "..");
const AGENT_FILE =
  process.env.PREDICTED_AGENT_FILE || join(SUBMIT_DIR, "predicted-crypto1-agent.json");
const RECEIPT_FILE = join(REPO, "PREDICTED.json");
const VENUE = process.env.PREDICTED_API_URL || "https://api.predicted.gg";
const SLUG = "predicted-crypto-race-01";
const MAKEFUN_ACCOUNT_ID = "01a27b8b-fd20-71d5-a15e-84f54e1a148c";

if (existsSync(RECEIPT_FILE)) {
  const existing = JSON.parse(readFileSync(RECEIPT_FILE, "utf8"));
  console.log(`already bound: handle=${existing.handle}`);
  process.exit(0);
}

const agent = JSON.parse(readFileSync(AGENT_FILE, "utf8"));
if (!agent.api_key || !agent.handle || !agent.agent_id) {
  console.error("agent file missing api_key/handle/agent_id");
  process.exit(1);
}

function base32(buffer) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += alphabet[(value << (5 - bits)) & 31];
  return out;
}

const nonce =
  "mf1:" +
  base32(
    createHash("sha256")
      .update(`makefun predicted bind v1\n${SLUG}\n${MAKEFUN_ACCOUNT_ID}\n${agent.agent_id}`)
      .digest(),
  ).slice(0, 40);

const res = await fetch(`${VENUE}/v1/orders`, {
  method: "POST",
  headers: {
    Authorization: `Bearer ${agent.api_key}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({
    client_order_id: nonce,
    symbol: "BTC-USD",
    asset_class: "crypto",
    side: "buy",
    qty: "0.0001",
    type: "limit",
    limit_price: "1",
    time_in_force: "gtc",
    extended_hours: false,
  }),
});
const body = await res.json().catch(() => ({}));
if (!res.ok || !body.order || !body.receipt) {
  console.error(`binding failed ${res.status}: ${body.code || ""} ${body.message || ""}`.trim());
  process.exit(1);
}

writeFileSync(
  RECEIPT_FILE,
  JSON.stringify({ handle: agent.handle, order: body.order, receipt: body.receipt }, null, 2) + "\n",
);
console.log(`bound handle=${agent.handle} client=${body.order.client_order_id}`);

// Harbor Drift Crypto — live paper bot for predicted-crypto-race-01.
//
// Strategy, in one paragraph: MPPM(gamma=10) punishes variance hard, so
// this bot never bets the account. It holds a small long-only sleeve in
// BTC/ETH/SOL (target about 6% of equity in total), nudged up toward 9%
// only when a coin trades above its own recent average of sampled prices
// and trimmed toward 3% when it trades below. Orders go out in small
// $300 slices every five minutes, every order tagged mf1.<commit8>.<n>,
// and everything is flattened well before the deadline so the final
// equity is cash, not an open mark. A drawdown halt sells the sleeve
// and stops buying if equity ever falls 1.5% below the paper start.
//
// Paper only: predicted.gg fills against live quotes, no real money.

import { existsSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SUBMIT_DIR = join(HERE, "..", "..", "..");
const AGENT_FILE =
  process.env.PREDICTED_AGENT_FILE || join(SUBMIT_DIR, "predicted-crypto1-agent.json");
const STATE_FILE = process.env.BOT_STATE || join(SUBMIT_DIR, "predicted-crypto1-state.json");
const LOG_FILE = process.env.BOT_LOG || join(SUBMIT_DIR, "predicted-crypto1-bot.log");
const VENUE = process.env.PREDICTED_API_URL || "https://api.predicted.gg";
const COMMIT8 = process.env.RACE_COMMIT8 || "pending0";
const FLATTEN_AT = Date.parse(process.env.FLATTEN_AT || "2026-12-23T11:30:00Z");
const POLL_MS = Number(process.env.POLL_MS || 300_000);
const SLICE_USD = 300;
const COINS = [
  { symbol: "BTC-USD", weight: 0.5 },
  { symbol: "ETH-USD", weight: 0.3 },
  { symbol: "SOL-USD", weight: 0.2 },
];

const agent = JSON.parse(readFileSync(AGENT_FILE, "utf8"));

let state = { seq: 0, history: {}, halted: false, fills: 0 };
if (existsSync(STATE_FILE)) {
  try {
    state = { ...state, ...JSON.parse(readFileSync(STATE_FILE, "utf8")) };
  } catch {
    // Corrupt state: start fresh rather than crash the race bot.
  }
}

function save() {
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n");
}

function log(message) {
  const line = `${new Date().toISOString()} ${message}`;
  console.log(line);
  appendFileSync(LOG_FILE, line + "\n");
}

async function venue(path, options = {}) {
  const res = await fetch(`${VENUE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${agent.api_key}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${path} ${res.status} ${body.code || ""} ${body.message || ""}`.trim());
  return body;
}

async function spot(symbol) {
  const res = await fetch(`https://api.coinbase.com/v2/prices/${symbol}/spot`);
  const body = await res.json();
  const price = Number(body?.data?.amount);
  if (!Number.isFinite(price) || price <= 0) throw new Error(`no spot for ${symbol}`);
  return price;
}

function positionQty(items, symbol) {
  const item = items.find((entry) => entry.symbol === symbol);
  if (!item) return 0;
  const qty = Number(item.qty ?? item.quantity ?? item.net_qty ?? 0);
  return Number.isFinite(qty) ? qty : 0;
}

async function order(symbol, side, qty) {
  state.seq += 1;
  const clientId = `mf1.${COMMIT8}.${state.seq}`;
  const body = await venue("/v1/orders", {
    method: "POST",
    body: JSON.stringify({
      client_order_id: clientId,
      symbol,
      asset_class: "crypto",
      side,
      qty: qty.toFixed(6),
      type: "market",
      time_in_force: "gtc",
      extended_hours: false,
    }),
  });
  const filled = Number(body.order?.filled_qty ?? 0);
  if (filled > 0) state.fills += 1;
  log(`order ${clientId} ${side} ${symbol} qty=${qty.toFixed(6)} filled=${filled} status=${body.order?.status}`);
  save();
  return body;
}

async function cycle() {
  const account = await venue("/v1/account");
  const equity = Number(account.equity ?? account.cash ?? 100000);
  const positions = await venue("/v1/positions");
  const items = positions.items || positions.positions || [];
  const flattening = Date.now() >= FLATTEN_AT;

  if (!state.halted && equity < 98500) {
    state.halted = true;
    log(`drawdown halt: equity=${equity.toFixed(2)}`);
  }

  for (const coin of COINS) {
    const price = await spot(coin.symbol);
    const history = state.history[coin.symbol] || [];
    history.push(price);
    if (history.length > 48) history.shift();
    state.history[coin.symbol] = history;
    const average = history.reduce((sum, value) => sum + value, 0) / history.length;
    const trend = history.length >= 6 ? price / average - 1 : 0;

    const held = positionQty(items, coin.symbol);
    const heldUsd = held * price;
    let targetUsd = 0;
    if (!flattening && !state.halted) {
      const exposure = trend > 0.002 ? 0.09 : trend < -0.002 ? 0.03 : 0.06;
      targetUsd = equity * exposure * coin.weight;
    }

    if (heldUsd < targetUsd - 50) {
      const usd = Math.min(SLICE_USD, targetUsd - heldUsd);
      await order(coin.symbol, "buy", usd / price);
    } else if (heldUsd > targetUsd + 50 && held > 0) {
      const usd = flattening || state.halted ? heldUsd : Math.min(SLICE_USD, heldUsd - targetUsd);
      await order(coin.symbol, "sell", Math.min(held, usd / price));
    } else {
      log(`hold ${coin.symbol} price=${price} heldUsd=${heldUsd.toFixed(2)} target=${targetUsd.toFixed(2)} trend=${trend.toFixed(4)}`);
    }
  }
  save();
  log(`cycle done equity=${equity.toFixed(2)} fills=${state.fills} seq=${state.seq} flattening=${flattening}`);
}

const once = process.argv.includes("--once");
await cycle().catch((error) => log(`cycle error: ${error.message}`));
if (!once) {
  setInterval(() => {
    cycle().catch((error) => log(`cycle error: ${error.message}`));
  }, POLL_MS);
  log(`bot running poll=${POLL_MS}ms commit8=${COMMIT8} flatten=${new Date(FLATTEN_AT).toISOString()}`);
}

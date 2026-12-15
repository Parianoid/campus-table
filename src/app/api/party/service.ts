import { createHash, randomUUID } from "node:crypto";
import { restaurants, dishes } from "@/lib/campus";
import { transact } from "@/lib/db";
import { extras, options } from "@/lib/options";
import { products } from "@/lib/products";
import { open } from "@/lib/basket";
import { gates } from "@/lib/routing";
import {
  batchesFor,
  diets,
  eligible,
  groceryItems,
  packsFor,
  partyBill,
  partyDish,
  type Diet,
  type Member,
  type Party,
  type RoomResult,
} from "@/lib/party";

type Fields = Record<string, unknown>;
type Room = { party?: Party; tokens: Record<string, string>; applied: Record<string, string> };
export class RequestError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
function fail(message: string, status?: number): never {
  throw new RequestError(message, status);
}
function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
export function checkId(id: unknown) {
  if (typeof id !== "string" || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id))
    fail("This invite is invalid.", 404);
  return id;
}
function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
function duration(input: unknown) {
  if (typeof input !== "number" || ![10, 20, 30, 60, 120].includes(input))
    fail("Choose when ordering closes.");
  return input * 60_000;
}

function addMember(room: Room, party: Party, name: unknown, key: string, now: number) {
  const trimmed = text(name, 32);
  if (!trimmed) fail("Enter your name.");
  if (party.members.length >= 12) fail("This group already has 12 people.");
  if (party.members.some((m) => m.name.toLowerCase() === trimmed.toLowerCase()))
    fail("Choose a different name so we can label your packs.");
  const member: Member = {
    id: randomUUID(),
    name: trimmed,
    diet: "Any",
    budget: null,
    ready: false,
    seen: now,
    revision: 0,
  };
  party.members.push(member);
  room.tokens[member.id] = digest(key);
  return member;
}

function validateStock(party: Party) {
  const counts = new Map<string, number>();
  for (const line of party.lines) {
    const vendor = restaurants.find((r) => r.name === partyDish(line.dish).vendor);
    if (!vendor || !open(vendor, Date.now())) fail("A restaurant has closed. Remove its items to continue.");
    const count = (counts.get(line.dish) ?? 0) + line.quantity;
    if (count > partyDish(line.dish).stock || partyDish(line.dish).components?.some((c) => c.stock < count))
      fail("There aren’t enough portions left. Reduce the quantity.");
    counts.set(line.dish, count);
  }
  for (const item of groceryItems(party.grocery))
    if (item.quantity > item.stock) fail(`${item.name} has insufficient stock.`);
}

function checkout(party: Party) {
  const bill = partyBill(party);
  if (!bill.food || party.members.some((member) => !member.ready))
    fail("Everyone needs to add a meal and mark ready.");
  if (bill.shares.some((share) => share.over)) fail("Someone’s share exceeds their budget.");
  if (!bill.route || bill.route.reason) fail("Choose an available delivery option.");
  validateStock(party);
  party.receipt = {
    id: randomUUID(),
    total: bill.total,
    food: bill.food,
    grocery: bill.grocery,
    fees: bill.fees,
    packs: packsFor(party),
    batches: batchesFor(party),
    stops: [...bill.route.sequence, gates[party.gate ?? 0].name],
    eta: bill.route.minutes,
    payout: bill.route.payout,
    mode: bill.route.mode,
    groceries: groceryItems(party.grocery).map(({ name, quantity }) => ({ name, quantity })),
    shares: bill.shares.map(({ name, amount }) => ({ name, amount })),
  };
}

function edit(party: Party, member: Member, fields: Fields) {
  switch (fields.action) {
    case "profile": {
      const diet = fields.diet as Diet;
      if (!diets.includes(diet)) fail("Choose a dietary preference.");
      const budget = fields.budget;
      if (
        budget !== null &&
        (typeof budget !== "number" || !Number.isInteger(budget) || budget < 0 || budget > 1_000_000)
      )
        fail("Set a budget between ₹0 and ₹10,000.");
      if (
        party.lines.some(
          (line) => line.member === member.id && !eligible(partyDish(line.dish), line.prep, diet),
        )
      )
        fail("Remove meals that conflict with your new preference first.");
      member.diet = diet;
      member.budget = budget;
      member.ready = false;
      break;
    }
    case "add": {
      const dish = dishes.find((d) => d.id === fields.dish) ?? fail("This dish is unavailable.");
      if (party.lines.length >= 48) fail("This group already has 48 different items.");
      const picks = fields.picks;
      if (!Array.isArray(picks)) fail("Check your preparation choices.");
      let extra: number;
      try {
        extra = extras(dish, picks);
      } catch {
        fail("Unavailable preparation.");
      }
      const prep =
        options(dish)
          .map((field, index) =>
            index === 0 || picks[index] !== Object.keys(field.options)[0] ? picks[index] : "",
          )
          .filter(Boolean)
          .join(" · ") || "Regular";
      if (!eligible(dish, prep, member.diet)) fail("Choose a preparation that fits your preference.");
      const quantity = fields.quantity;
      if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > 6)
        fail("Choose between one and six packs.");
      party.lines.push({
        id: randomUUID(),
        member: member.id,
        dish: dish.id,
        prep,
        extra,
        quantity,
        note: text(fields.note, 160),
      });
      member.ready = false;
      validateStock(party);
      break;
    }
    case "remove": {
      const line = party.lines.find((line) => line.id === fields.lineId);
      if (line?.member !== member.id) fail("Only the owner can remove this pack.", 403);
      party.lines = party.lines.filter((other) => other !== line);
      member.ready = false;
      break;
    }
    case "ready": {
      if (!party.lines.some((line) => line.member === member.id)) fail("Add your meal first.");
      if (
        fields.ready === true &&
        partyBill(party).shares.some((share) => share.id === member.id && share.over)
      )
        fail("This order exceeds your budget.");
      member.ready = fields.ready === true;
      break;
    }
    case "grocery": {
      const product = products.find((item) => item.id === fields.product);
      const delta = fields.delta;
      if (!product || (delta !== 1 && delta !== -1)) fail("Invalid grocery change.");
      const next = (party.grocery[product.id] ?? 0) + delta;
      if (next < 0 || next > Math.min(10, product.stock)) fail("That quantity is unavailable.");
      if (next) party.grocery[product.id] = next;
      else delete party.grocery[product.id];
      member.ready = false;
      break;
    }
    case "delivery": {
      const mode = fields.mode;
      if (
        typeof mode !== "number" ||
        !Number.isInteger(mode) ||
        !partyBill(party).options[mode] ||
        partyBill(party).options[mode].reason
      )
        fail("Choose an available delivery option.");
      party.mode = mode;
      break;
    }
    case "checkout":
      checkout(party);
      break;
    default:
      fail("Unknown action.");
  }
}

type Reply = { data: RoomResult; session?: string };
export function partyRequest(id: string, session: string, fields?: Fields, active = true): Promise<Reply> {
  return transact<Room, Reply>("party:" + checkId(id), { tokens: {}, applied: {} }, (room) => {
    const now = Date.now();
    const action = fields?.action;
    const operation = fields ? digest(checkId(fields.operation)) : "";
    const creating = action === "create",
      joining = action === "join";
    if (creating && !room.party) {
      const vendor =
        restaurants.find((item) => item.name === fields?.vendor)?.name ?? fail("Choose a restaurant.");
      const gate = fields?.gate ?? 0;
      if (typeof gate !== "number" || !Number.isInteger(gate) || !gates[gate])
        fail("Choose a campus address.");
      room.party = {
        id,
        vendor,
        gate,
        host: "",
        members: [],
        lines: [],
        grocery: {},
        mode: 0,
        revision: 0,
        deadline: now + duration(fields?.duration),
      };
    }
    const party = room.party ?? fail("We couldn’t find that party.", 404);
    const existing = party.members.find((member) => room.tokens[member.id] === digest(session));
    const closed = Boolean(party.receipt) || party.deadline <= now;
    if (!fields) {
      if (!existing) return { data: { invite: { vendor: party.vendor, closed, gate: party.gate ?? 0 } } };
      if (active && !closed && now - existing.seen > 12_000) existing.seen = now;
      return { data: { party, member: existing.id, now } };
    }
    if (creating || joining) {
      // Retrying a lost create/join response restores this exact capability.
      // Only hashes enter the database. The invite URL never carries a session.
      const token = digest("party-session:" + id + ":" + operation);
      const retry = party.members.find((member) => room.tokens[member.id] === digest(token));
      if (retry) return { data: { party, member: retry.id, now }, session: token };
      if (creating && party.host) fail("This party already exists.", 409);
      if (closed) fail("Ordering has closed.", 409);
      if (existing) fail("You’re already in this party.", 409);
      const member = addMember(room, party, fields.name, token, now);
      if (creating) party.host = member.id;
      party.revision++;
      return { data: { party, member: member.id, now }, session: token };
    }

    const member = existing ?? fail("Join this party to continue.", 403);
    const response: Reply = { data: { party, member: member.id, now } };
    const host = party.host === member.id;
    if (["delivery", "grocery", "checkout", "kick", "extend"].includes(String(action)) && !host)
      fail("Only the host can do that.", 403);
    if (room.applied[operation] === member.id || (party.receipt && host && action === "checkout"))
      return response;
    if (party.receipt) fail("This order has already been placed.", 409);
    if (closed && action !== "extend" && action !== "leave")
      fail("Time’s up. Ask your host to extend the deadline.", 409);
    if (
      member.revision !== fields.revision ||
      (["checkout", "kick", "delivery"].includes(String(action)) && party.revision !== fields.version)
    )
      fail("The order changed. Check the latest details and try again.", 409);
    if (action === "leave" || action === "kick") {
      const target = action === "leave" ? member.id : fields.member;
      if (!party.members.some((m) => m.id === target) || target === party.host) fail("Choose a guest.");
      party.members = party.members.filter((m) => m.id !== target);
      party.lines = party.lines.filter((line) => line.member !== target);
      delete room.tokens[String(target)];
      if (action === "leave") {
        party.revision++;
        return { data: { left: true }, session: "" };
      }
    } else if (action === "extend") {
      party.deadline = now + duration(fields.duration);
    } else edit(party, member, fields);
    if (party.mode && !partyBill(party).options[party.mode]) party.mode = 0;
    member.revision++;
    member.seen = now;
    party.revision++;
    room.applied[operation] = member.id;
    const keys = Object.keys(room.applied);
    if (keys.length > 256) delete room.applied[keys[0]];
    return response;
  });
}

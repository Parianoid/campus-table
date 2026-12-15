"use client";

import { money } from "@/lib/campus";
import type { Receipt } from "@/lib/party";
import styles from "./party.module.css";

export function ReceiptDetails({ receipt }: { receipt: Receipt }) {
  return (
    <section className={styles.receipt}>
      <p>
        {receipt.mode} · {receipt.eta} min estimated
      </p>
      {receipt.stops.length > 0 && (
        <small>
          {receipt.stops.join(" → ")}
          {receipt.mode === "Two deliveries" ? " · Instamart arrives separately" : ""}
        </small>
      )}
      <dl>
        <dt>Restaurant meals</dt>
        <dd>{money(receipt.food)}</dd>
        {!!receipt.grocery && (
          <>
            <dt>Instamart</dt>
            <dd>{money(receipt.grocery)}</dd>
          </>
        )}
        <dt>Delivery</dt>
        <dd>{money(receipt.fees)}</dd>
        <dt>
          <strong>Total</strong>
        </dt>
        <dd>
          <strong>{money(receipt.total)}</strong>
        </dd>
      </dl>
      {!!receipt.packs.length && (
        <details open>
          <summary>Named packs ({receipt.packs.length})</summary>
          {receipt.packs.map((pack) => (
            <p key={pack.label}>
              <strong>{pack.label}</strong>
              <br />
              {pack.items}
            </p>
          ))}
        </details>
      )}
      {!!receipt.batches.length && (
        <details>
          <summary>Kitchen preparation batches</summary>
          {receipt.batches.map((batch) => (
            <p key={batch.label}>
              {batch.quantity} × {batch.label}
            </p>
          ))}
        </details>
      )}
      {!!receipt.groceries.length && (
        <details>
          <summary>Grocery checklist</summary>
          {receipt.groceries.map((item) => (
            <p key={item.name}>
              {item.quantity} × {item.name}
            </p>
          ))}
        </details>
      )}
      {!!receipt.shares.length && (
        <details open>
          <summary>Personal shares</summary>
          {receipt.shares.map((item) => (
            <p key={item.name}>
              {item.name} · {money(item.amount)}
            </p>
          ))}
        </details>
      )}
      <details>
        <summary>Illustrative rider payout</summary>
        <p>
          {receipt.payout.map(money).join(" + ")} = {money(receipt.payout.reduce((sum, n) => sum + n, 0))}
        </p>
      </details>
    </section>
  );
}

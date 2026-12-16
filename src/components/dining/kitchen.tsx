"use client";
import { useRegister } from "./use-register";
import { money } from "@/lib/campus";
import { food, serving } from "@/lib/dining";
import { seats } from "@/lib/reserve";
import { useState, useEffect } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import { QrCode } from "lucide-react";
import { Sheet } from "../shop/ui";
import css from "./dining.module.css";
export function Invite({ slug, id }: { slug: string; id: string }) {
  const [show, toggle] = useState(false),
    [qr, render] = useState(""),
    [copied, mark] = useState(false);
  const link = "/dineout/restaurants/" + slug + "/table?id=" + id;
  useEffect(() => {
    if (show)
      void QRCode.toDataURL(location.origin + link, {
        width: 360,
        margin: 2,
      }).then(render);
  }, [show, link]);
  return (
    <>
      <button className="chip" onClick={() => toggle(true)}>
        <QrCode size={18} /> Table QR
      </button>
      {show && (
        <Sheet title="Join this table" close={() => toggle(false)}>
          <p>Share this private invitation only with your diners.</p>
          {qr && (
            <Image
              unoptimized
              src={qr}
              alt="Join table QR"
              width={280}
              height={280}
              style={{ alignSelf: "center" }}
            />
          )}
          <input
            readOnly
            onFocus={(e) => e.target.select()}
            aria-label="Table link"
            value={location.origin + link}
          />
          <button
            className="cta"
            onClick={() =>
              navigator.clipboard
                .writeText(location.origin + link)
                .then(() => mark(true))
                .catch(() => mark(false))
            }
          >
            {copied ? "Copied" : "Copy invitation"}
          </button>
        </Sheet>
      )}
    </>
  );
}
export function Kitchen({ slug }: { slug: string }) {
  const { data, send, busy, problem } = useRegister(slug, "", "", true);
  const rooms = data?.rooms.filter((r) => !r.closed) ?? [];
  return (
    <section className={"shop " + css.scope}>
      <h2>Dining service</h2>
      {problem && <p role="alert">{problem}</p>}
      {data?.staff && (
        <div className="wrap">
          {seats(slug)
            .filter((s) => !rooms.some((r) => r.seat === s.id))
            .map((s) => (
              <button
                className="chip"
                key={s.id}
                disabled={busy}
                onClick={() => send({ action: "start", seat: s.id })}
              >
                Open {s.id}
              </button>
            ))}
        </div>
      )}
      {!rooms.length && <p>No active table tickets.</p>}
      {rooms.map((r) => (
        <article className="panel stack" key={r.id}>
          <div className="spread">
            <h3>
              {r.seat} · {r.names.join(", ")}
            </h3>
            <Invite slug={slug} id={r.id} />
          </div>
          {r.requests.map(
            (m, index) =>
              !m.done && (
                <button
                  key={index}
                  className="chip"
                  disabled={busy}
                  onClick={() => send({ action: "done", index }, r.id)}
                >
                  {m.guest} · {m.text} · Resolve
                </button>
              ),
          )}
          {r.tickets.map((t, index) => (
            <div key={index} className={css.line}>
              <div>
                <b>
                  {t.qty} × {food(slug, t.id).name} · {t.station}
                </b>
                <p>
                  Round {t.round} · {t.guest} · {t.picks?.join(", ")} {t.note}
                </p>
              </div>
              {t.state === "Served" ? (
                <b>Served</b>
              ) : (
                <button
                  className="chip"
                  disabled={busy}
                  onClick={() =>
                    send({ action: "serve", index, version: r.version }, r.id)
                  }
                >
                  {t.state === "Sent" ? "Start prep" : "Mark served"}
                </button>
              )}
            </div>
          ))}
          <p>
            Subtotal ·{" "}
            {money(r.tickets.reduce((n, l) => n + serving(slug, l).price, 0))}
          </p>
          {r.receipt && (
            <p>
              Bill {money(r.receipt.total)} ·{" "}
              {r.receipt.shares.filter((s) => s.paid).length} of{" "}
              {r.receipt.shares.length} paid
            </p>
          )}
          <button
            className="cta"
            disabled={
              busy ||
              (!!r.tickets.length && !r.receipt?.shares.every((s) => s.paid))
            }
            onClick={() => send({ action: "close" }, r.id)}
          >
            Release table
          </button>
        </article>
      ))}
      {!!data?.rooms.some((r) => r.closed) && (
        <details>
          <summary>Completed tables</summary>
          {data.rooms
            .filter((r) => r.closed)
            .map((r) => (
              <p key={r.id}>
                {r.seat} · {r.names.join(", ")} · {money(r.receipt?.total ?? 0)}
              </p>
            ))}
        </details>
      )}
    </section>
  );
}

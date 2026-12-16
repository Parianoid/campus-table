"use client";
import {
  allocate,
  newSplit,
  splitBill,
  splitModes,
  type Split,
} from "@/lib/dining";
import { money } from "@/lib/campus";
import { UsersRound, Plus, Minus } from "lucide-react";
import styles from "./split.module.css";
export function SplitEditor({
  split: s,
  set,
  amounts,
  labels,
  fixed = false,
}: {
  split: Split;
  set: (next: Split) => void;
  amounts: number[];
  labels: string[];
  fixed?: boolean;
}) {
  let shares: number[] = [],
    problem = "";
  try {
    shares = splitBill(amounts, s);
  } catch (e) {
    problem = (e as Error).message;
  }
  function rename(i: number, name: string) {
    const next = {
      ...s,
      names: s.names.map((n, j) => (j === i ? name : n)),
      owners: s.owners.map((row) =>
        row?.map((n) => (n === s.names[i] ? name : n)),
      ),
    };
    set(next);
  }
  function mode(next: Split["mode"]) {
    const total = amounts.reduce((a, b) => a + b, 0);
    set({
      ...s,
      mode: next,
      sponsor: 0,
      values: allocate(
        next === "Custom" ? total : 10000,
        s.names.map(() => 1),
      ),
    });
  }
  const percent = s.mode === "Percentage";
  return (
    <div className={styles.editor}>
      <div className="spread">
        <h3>
          <UsersRound size={18} /> Split the bill
        </h3>
        {!fixed && (
          <div className="step">
            <button
              aria-label="Remove guest"
              disabled={s.names.length <= 1}
              onClick={() => set(newSplit(s.names.slice(0, -1)))}
            >
              <Minus size={16} />
            </button>
            <b>{s.names.length}</b>
            <button
              aria-label="Add guest"
              disabled={s.names.length >= 32}
              onClick={() =>
                set({
                  ...s,
                  names: [...s.names, "Guest " + (s.names.length + 1)],
                })
              }
            >
              <Plus size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="wrap">
        {splitModes.map((m) => (
          <button
            key={m}
            className="chip"
            aria-pressed={m === s.mode}
            onClick={() => mode(m)}
          >
            {m}
          </button>
        ))}
      </div>
      {s.mode === "Item-wise" &&
        labels.map((label, i) => (
          <fieldset key={i}>
            <legend>
              {label} · {money(amounts[i])}
            </legend>
            <div className="wrap">
              {s.names.map((n, j) => {
                const people = s.owners[i] ?? s.names;
                return (
                  <button
                    key={j}
                    className="chip"
                    aria-pressed={people.includes(n)}
                    onClick={() =>
                      set({
                        ...s,
                        owners: labels.map((_, k) =>
                          k !== i
                            ? (s.owners[k] ?? s.names)
                            : people.includes(n)
                              ? people.filter((x) => x !== n)
                              : [...people, n],
                        ),
                      })
                    }
                  >
                    {n}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      {s.names.map((n, i) => (
        <div key={i} className={styles.person}>
          {fixed ? (
            <b>{n}</b>
          ) : (
            <label>
              {i ? "Guest " + (i + 1) : "Host"}
              <input
                aria-label={"Diner " + (i + 1)}
                value={n}
                maxLength={25}
                onChange={(e) => rename(i, e.target.value)}
              />
            </label>
          )}
          {(percent || s.mode === "Custom") && (
            <label>
              {percent ? "Share %" : "Share ₹"}
              <input
                type="number"
                min={0}
                step=".01"
                value={(s.values[i] ?? 0) / 100}
                onChange={(e) =>
                  set({
                    ...s,
                    values: s.names.map((_, j) =>
                      i === j
                        ? Math.round(+e.target.value * 100)
                        : (s.values[j] ?? 0),
                    ),
                  })
                }
              />
            </label>
          )}
          <label>
            Cap ₹
            <input
              type="number"
              step=".01"
              min={0}
              placeholder="Optional"
              value={s.caps[i] == null ? "" : s.caps[i]! / 100}
              onChange={(e) =>
                set({
                  ...s,
                  caps: s.names.map((_, j) =>
                    i === j
                      ? e.target.value
                        ? Math.round(+e.target.value * 100)
                        : null
                      : (s.caps[j] ?? null),
                  ),
                })
              }
            />
          </label>
          {shares.length > 0 && <b>{money(shares[i])}</b>}
        </div>
      ))}
      {s.names.length > 1 && s.mode !== "Host pays" && (
        <label>
          Extra covered by host (₹)
          <input
            type="number"
            min="0"
            step=".01"
            value={s.sponsor / 100}
            onChange={(e) =>
              set({ ...s, sponsor: Math.round(+e.target.value * 100) })
            }
          />
        </label>
      )}
      {problem && <p role="alert">{problem}</p>}
      <small>
        Item shares include proportional fees and eligible savings. The host can
        cover part of the other shares.
      </small>
    </div>
  );
}

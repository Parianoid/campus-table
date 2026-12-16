"use client";
import { useEffect, useRef, useState } from "react";
import type { Listing } from "@/lib/outings";
import type { LatLngBounds } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Card } from "./cards";

export default function VenueMap({ list }: { list: Listing[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [selected, select] = useState(list[0]?.v.slug);
  const [bounds, zoom] = useState<LatLngBounds>();
  const [only, restrict] = useState(false);
  const [error, failed] = useState(false);
  const key = list.map((x) => x.v.slug).join(",");
  const [started, set] = useState(false);
  useEffect(() => {
    let done = false;
    let cleanup = () => {};
    import("leaflet")
      .then((L) => {
        if (done || !ref.current) return;
        const map = L.map(ref.current, { scrollWheelZoom: false });
        cleanup = () => {
          map.remove();
        };
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        })
          .on("tileerror", () => failed(true))
          .addTo(map);
        const points = list.map(({ v }, i) => {
          const point = L.latLng(v.lat, v.lng);
          const marker = L.marker(point, {
            title: v.name,
            alt: v.name,
            icon: L.divIcon({
              className: "do-pin",
              html: String(i + 1),
              iconSize: [30, 30],
            }),
          }).addTo(map);
          const tip = document.createElement("span");
          tip.textContent = v.name;
          marker.bindTooltip(tip).on("click", () => select(v.slug));
          return point;
        });
        if (points.length)
          map.fitBounds(L.latLngBounds(points), {
            maxZoom: 15,
            padding: [30, 30],
          });
        map.on("moveend", () => zoom(map.getBounds()));
        zoom(map.getBounds());
        set(true);
      })
      .catch(() => failed(true));
    return () => {
      done = true;
      cleanup();
    };
    // Keep the user's zoom when only live availability changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const visible = list.filter(
    ({ v }) => !only || bounds?.contains([v.lat, v.lng]),
  );
  const item = visible.find((x) => x.v.slug === selected) ?? visible[0];
  return (
    <div className="stack">
      <div className="spread">
        <button
          disabled={!started}
          className="chip"
          aria-pressed={only}
          onClick={() => restrict(!only)}
        >
          Search this area
        </button>
        <span>
          {visible.length} {visible.length === 1 ? "place" : "places"}
        </span>
      </div>
      <div className="do-map">
        <div ref={ref} aria-label="Restaurant map" />
        {item ? (
          <Card entry={item} />
        ) : (
          <p>Move or zoom out to see more places.</p>
        )}
      </div>
      <small>
        Illustrative marker locations. Distances are straight-line estimates.
      </small>
      {error && <p>Some map details are unavailable. Use the results below.</p>}
      <div className="do-grid">
        {visible.map((entry) => (
          <Card key={entry.v.slug} entry={entry} />
        ))}
      </div>
    </div>
  );
}

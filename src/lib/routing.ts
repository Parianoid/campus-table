export const gates = [
  {
    name: "MPSTME main gate",
    address: "Bhakti Vedant Swami Marg, Vile Parle W",
    lat: 19.1072,
    lng: 72.837,
  },
  {
    name: "NMIMS library",
    address: "V. L. Mehta Road, Mumbai",
    lat: 19.1032,
    lng: 72.8369,
  },
  {
    name: "Juhu hostel",
    address: "JVPD Scheme, Mumbai",
    lat: 19.1118,
    lng: 72.8289,
  },
];
export type Stop = {
  name: string;
  lat: number;
  lng: number;
  prep: number;
  load: number;
  cold: boolean;
};
export const marketStop: Stop = {
  name: "Instamart",
  lat: 19.111,
  lng: 72.839,
  prep: 8,
  load: 1,
  cold: true,
};
type Point = Pick<Stop, "lat" | "lng">;
function km(a: Point, b: Point) {
  return 1.25 * Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 105);
}
const travel = (a: Point, b: Point) => Math.ceil(3.5 * km(a, b)) + 2;
function sequences(list: Stop[]): Stop[][] {
  if (list.length < 2) return [list];
  if (list.length > 5)
    return list.map((first) => {
      const left = list.filter((s) => s !== first),
        order = [first];
      while (left.length) {
        const from = order[order.length - 1];
        const cost = (s: Stop) =>
          travel(from, s) + Math.max(0, s.prep - from.prep);
        left.sort((a, b) => cost(a) - cost(b));
        order.push(left.shift()!);
      }
      return order;
    });
  return list.flatMap((first) =>
    sequences(list.filter((s) => s !== first)).map((tail) => [first, ...tail]),
  );
}
export function routes(stops: Stop[], gate = 0, riders = 16, deadline = 75) {
  const end = gates[gate] ?? gates[0];
  const direct = stops.map((s) => s.prep + travel(s, end));
  const minutes = Math.max(0, ...direct);
  const payout = stops.map((s) => 2400 + Math.round(km(s, end) * 300));
  const fee = stops.reduce(
    (v, s) => v + (s.name === marketStop.name ? 1500 : 2000),
    0,
  );
  const sequence = stops.map((s) => s.name);
  const timeline = stops.map((s, i) => ({
    name: s.name,
    at: s.prep,
    arrive: direct[i],
  }));
  const reason =
    riders < stops.length
      ? "Separate riders unavailable"
      : minutes > deadline
        ? "Outside delivery window"
        : "";
  const fastest = {
    mode: "Fastest available",
    minutes,
    fee,
    reason,
    sequence,
    wait: 0,
    payout,
    timeline,
    extraKm: 0,
  };
  if (stops.length < 2) return [fastest];
  const wait = minutes - Math.min(...direct);
  const together = {
    ...fastest,
    mode: "Arrive together",
    wait,
    reason: reason || (wait > 35 ? "Preparation windows too far apart" : ""),
    timeline: timeline.map((t) => ({
      ...t,
      at: t.at + minutes - t.arrive,
      arrive: minutes,
    })),
  };
  const load = stops.reduce((v, s) => v + s.load, 0);
  const mixed = stops.some((s) => s.cold) && stops.some((s) => !s.cold);
  const options = sequences(stops).map((order) => {
    let clock = order[0].prep,
      waiting = 0,
      distance = 0;
    const picks = order.map((s, i) => {
      if (i) {
        clock += travel(order[i - 1], s);
        distance += km(order[i - 1], s);
        waiting += Math.max(0, s.prep - clock);
        clock = Math.max(clock, s.prep);
      }
      return { name: s.name, at: clock };
    });
    const last = order[order.length - 1];
    clock += travel(last, end);
    distance += km(last, end);
    const extraKm =
      Math.round(Math.max(0, distance - km(order[0], end)) * 10) / 10;
    const reason = !riders
      ? "No rider available"
      : load > 12
        ? "Over 12 pack capacity"
        : mixed && load > 8
          ? "Insulated compartments full"
          : waiting > 10
            ? "Rider wait exceeds 10 minutes"
            : clock > deadline
              ? "Outside delivery window"
              : extraKm > 5
                ? "Detour exceeds 5 km"
                : picks.some((p, i) => clock - p.at > (order[i].cold ? 25 : 30))
                  ? "First pickup would wait too long"
                  : "";
    return {
      mode: "One rider",
      minutes: clock,
      reason,
      sequence: order.map((s) => s.name),
      fee: 2000 + 900 * (order.length - 1),
      wait: waiting,
      extraKm,
      timeline: picks.map((p) => ({ ...p, arrive: clock })),
      payout: [
        ...order.map((s) => 2400 + Math.round(km(s, end) * 300)),
        600 * (order.length - 1),
      ],
    };
  });
  options.sort(
    (a, b) =>
      Number(!!a.reason) - Number(!!b.reason) ||
      a.minutes - b.minutes ||
      a.wait - b.wait ||
      a.extraKm - b.extraKm,
  );
  return [fastest, together, options[0]];
}

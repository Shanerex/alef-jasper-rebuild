import { createHmac } from "node:crypto";
import { isIP, isIPv6 } from "node:net";

/** Address used as the key when no trusted header is configured or present: every such request shares one limit. */
const SHARED = "shared";

/**
 * Expands an IPv6 address to its eight 16-bit groups, or returns null for anything else.
 * Handles `::` and an IPv4 tail (`::ffff:1.2.3.4`). Gotcha: a zone suffix (`%eth0`) is dropped.
 */
function groupsOf(address: string): number[] | null {
  let text = address.split("%")[0].toLowerCase();
  const tail = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (tail) {
    const [a, b, c, d] = tail[1].split(".").map(Number);
    text = text.slice(0, -tail[1].length) + `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head, rest, extra] = text.split("::");
  if (extra !== undefined) return null;
  const left = head ? head.split(":") : [];
  const right = rest ? rest.split(":") : [];
  const fill = rest === undefined ? 0 : 8 - left.length - right.length;
  if (fill < 0 || (rest === undefined && left.length !== 8)) return null;
  const all = [...left, ...Array(fill).fill("0"), ...right].map((g) => parseInt(g, 16));
  return all.length === 8 && all.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? all : null;
}

/**
 * Reduces one address to what the limit counts: IPv4 as written, IPv6 cut to its /64 (one home or
 * office gets a whole /64, so counting single IPv6 addresses would be trivial to dodge), and an
 * IPv4-mapped IPv6 address as its IPv4. Returns null when the text is not an address.
 */
function normalize(address: string): string | null {
  if (!isIP(address)) return null;
  if (!isIPv6(address)) return address;
  const groups = groupsOf(address);
  if (!groups) return null;
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) {
    return [groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255].join(".");
  }
  return `${groups.slice(0, 4).map((g) => g.toString(16)).join(":")}::/64`;
}

/**
 * Returns the rate-limit key for a request: an HMAC-SHA256 of the visitor's address, never the
 * address itself (R-4), so a database leak does not reveal who wrote in. The address comes only
 * from the one header named in `CLIENT_IP_HEADER`, which the host overwrites (R-5); every other
 * address header is ignored because a visitor can set them (016 review S-1). The right-most
 * value of a comma list is the one the host's own proxy appended. With the variable unset
 * (local development) all requests share one key. With it set but the header missing or not an
 * address, the shared key is used and an error is logged, so a wrong host set-up is seen.
 * Gotcha: the key includes `PAYLOAD_SECRET`, so rotating the secret resets everyone's count.
 */
export function clientKey(
  headers: { get(name: string): string | null },
  env: Record<string, string | undefined> = process.env,
  logError: (message: string) => void = (m) => console.error(m),
): string {
  const name = env.CLIENT_IP_HEADER;
  let address = SHARED;
  if (name) {
    const raw = headers.get(name);
    const last = raw?.split(",").pop()?.trim();
    const normalized = last ? normalize(last) : null;
    if (normalized) address = normalized;
    else logError(`CLIENT_IP_HEADER is set to "${name}" but the request has no usable address in it; using the shared rate-limit key.`);
  }
  const secret = env.PAYLOAD_SECRET;
  if (!secret) throw new Error("PAYLOAD_SECRET is not set.");
  return createHmac("sha256", secret).update(`alef-enquiry-ip:${address}`).digest("hex");
}

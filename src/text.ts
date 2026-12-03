import stringWidth from "string-width";

/** Pads or cuts `str` to exactly `width` terminal columns. */
export function adjustAndPad(str: string, width: number): string {
  const fitted = cutToWidth(str, width);
  return fitted + " ".repeat(Math.max(width - stringWidth(fitted), 0));
}

/** Cuts `str` to at most `width` columns, ending with "…" if it was cut. */
export function truncate(str: string, width: number): string {
  if (stringWidth(str) <= width) return str;
  if (width <= 0) return "";
  return cutToWidth(str, width - 1).trimEnd() + "…";
}

/**
 * Joins whole items until the next one does not fit. The last item is cut with
 * "…" only if at least `minPart` columns of it fit, so a line never ends in a
 * stub such as "· A…". The first item is always shown, cut if necessary.
 */
export function joinToWidth(items: string[], separator: string, width: number, minPart = 8): string {
  let out = "";
  for (const item of items) {
    const prefix = out ? out + separator : "";
    const room = width - stringWidth(prefix);
    if (stringWidth(item) <= room) {
      out = prefix + item;
      continue;
    }
    if (!out || room >= minPart) out = prefix + truncate(item, room);
    break;
  }
  return out;
}

function cutToWidth(str: string, width: number): string {
  let out = "";
  let used = 0;
  for (const char of str) {
    const w = stringWidth(char);
    if (used + w > width) break;
    out += char;
    used += w;
  }
  return out;
}

const SPARK = "▁▂▃▄▅▆▇█";

/**
 * A sparkline scaled to its own maximum, so it shows the shape of the week,
 * not its size. Zero is "▁"; any play is at least "▂".
 */
export function sparkline(values: number[]): string {
  const max = Math.max(...values, 0);
  return values
    .map((v) => {
      if (max <= 0 || v <= 0) return SPARK[0];
      return SPARK[Math.max(1, Math.round((v / max) * (SPARK.length - 1)))];
    })
    .join("");
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Gist file names cannot contain "/". */
export function safeFilename(title: string): string {
  return title.replace(/\//g, "∕");
}

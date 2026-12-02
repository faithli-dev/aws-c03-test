/**
 * Small source-owned class name helper, matching the ergonomics of shadcn/ui
 * without pulling a runtime styling library into the standalone build.
 */
export function cn(...inputs) {
  return inputs
    .flatMap((input) => {
      if (!input) return [];
      if (typeof input === "string" || typeof input === "number") return [String(input)];
      if (Array.isArray(input)) return [cn(...input)];
      if (typeof input === "object") {
        return Object.entries(input)
          .filter(([, enabled]) => Boolean(enabled))
          .map(([className]) => className);
      }
      return [];
    })
    .filter(Boolean)
    .join(" ");
}

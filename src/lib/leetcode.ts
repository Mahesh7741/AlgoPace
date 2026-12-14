export function extractLeetcodeSlug(value: string) {
  if (/^[a-z0-9-]{1,140}$/i.test(value)) return value.toLowerCase();
  try {
    const url = new URL(value);
    if (!["leetcode.com", "www.leetcode.com"].includes(url.hostname)) return "";
    return url.pathname.match(/^\/problems\/([a-z0-9-]+)(?:\/|$)/i)?.[1]?.toLowerCase() || "";
  } catch {
    return "";
  }
}

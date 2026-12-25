/** Numbers as people write them: "12 000", "12k", "2,500", "1.2万", "一万二", "两千五". */
const digit: Record<string, number> = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 俩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const words: Record<string, number> = {
  zero: 0, cero: 0, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  en: 1, ett: 1, tva: 2, tre: 3, fyra: 4, fem: 5, sex: 6, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5,
};
export const small = "(?:\\d+(?:[.,]\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|tva|tre|fyra|fem|deux|trois|quatre|cinq|[一二两俩三四五六七八九十]+)";
export const amount = "(?:\\d{1,3}(?:[ .,]\\d{3})+(?!\\d)|\\d+(?:[.,]\\d+)?(?:\\s*[万千][\\d一二两三四五六七八九]?千?)?|[一二两三四五六七八九十百千万零]*[万千百][一二两三四五六七八九十百千零]*)";

function chinese(text: string): number | undefined {
  const mixed = text.replace(/\s/g, "").match(/\d+(?:\.\d+)?|[零〇一二两俩三四五六七八九十百千万]/g); if (!mixed) return undefined;
  let total = 0, section = 0, held: number | undefined, unit = 0;
  for (const part of mixed) {
    if (part === "万") { total = (section + (held ?? 0) || 1) * 1e4; section = 0; held = undefined; unit = 1e4; }
    else if (part === "千" || part === "百" || part === "十") { unit = { 千: 1000, 百: 100, 十: 10 }[part]; section += (held ?? 1) * unit; held = undefined; }
    else held = (held ?? 0) * 10 + (digit[part] ?? Number(part));
  }
  // 一万二 is twelve thousand and 两千五 is two and a half: a last digit counts in tenths of the unit before it.
  const last = mixed[mixed.length - 1], short = held != null && held < 10 && unit >= 100 && mixed.length > 1 && last !== "十" && !text.includes("零");
  return Math.round((total + section + (held ?? 0) * (short ? unit / 10 : 1)) * 100) / 100;
}
export function numberOf(raw: string): number | undefined {
  const text = raw.trim(); if (words[text] != null) return words[text];
  if (/[零〇一二两俩三四五六七八九十百千万]/.test(text)) return chinese(text.replace(/,/g, ""));
  const grouped = /^\d{1,3}(?:[ .,]\d{3})+$/.test(text) ? text.replace(/[ .,]/g, "") : text.replace(",", ".");
  const value = Number(grouped); return Number.isFinite(value) ? value : undefined;
}

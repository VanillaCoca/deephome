import type { Lang } from "../i18n";
import { en, type Messages } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { zhHans } from "./zh-Hans";
import { zhHant } from "./zh-Hant";

export type { Messages };
export const messages: Record<Lang, Messages> = { en, "zh-Hans": zhHans, "zh-Hant": zhHant, fr, es };

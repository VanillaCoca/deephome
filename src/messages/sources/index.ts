import type { Lang } from "../../i18n";
import { en, type Sources } from "./en";
import { es } from "./es";
import { fr } from "./fr";
import { zhHans } from "./zh-Hans";
import { zhHant } from "./zh-Hant";

export const sources: Record<Lang, Sources> = { en, "zh-Hans": zhHans, "zh-Hant": zhHant, fr, es };

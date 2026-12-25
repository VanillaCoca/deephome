/**
 * The decision engine: words to changes, changes to a brief, a brief and today's homes to a decision, a decision to a
 * reply, each in five languages. Pure functions without a page or a server. docs/product.md explains the ideas, types.ts
 * is the contract and docs/glossary.md has the words.
 */
export * from "./types";
export { read } from "./read";
export { languageOf } from "./language";
export { apply, chips, startBrief } from "./brief";
export { commonTo, costOf, decide, mayApply, mustLabel } from "./decide";
export { compare, speak } from "./speak";
export { aimLabel, knowledge, minutesTo, type Knowledge } from "./knowledge";
export { accessLabel, againstLabel, closesAt, dayLabel, floorName, givenOut, groupName, homeFacts, marketName, money, monthly, regionName, sideName, sizeLabel } from "./words";

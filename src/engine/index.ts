/**
 * The decision engine: words to changes, changes to a brief, a brief and today's homes to a decision, a decision to a
 * reply. Pure functions without a page or a server. docs/product.md explains the ideas, types.ts is the contract.
 */
export * from "./types";
export { read, languageOf } from "./read";
export { apply, chips, startBrief } from "./brief";
export { commonTo, costOf, decide, mayApply, mustLabel } from "./decide";
export { compare, speak } from "./speak";
export { aimLabel, knowledge, minutesTo, money, sizeLabel, type Knowledge } from "./knowledge";

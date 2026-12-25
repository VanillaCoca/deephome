/**
 * Every word of the interface that does not come from the engine. English is the source and its type is the list the other
 * languages have to complete. A sentence is one entry, never glued from parts, because word order differs. `<a>` and `<b>`
 * mark a link or a stressed part and stay in place in every language. Prices, sizes and place names arrive ready.
 */
import { count } from "../i18n";

const homes = (n: number) => count("en", n, "home", "homes"), people = (n: number) => count("en", n, "person", "people");
export const en = {
  homes, people,
  list: (items: string[]) => items.join(", "),
  /** A place with its country, "Stockholm, Sweden". */
  within: (place: string, country: string) => `${place}, ${country}`,
  skip: "Skip to content",
  title: "Home search in your own words",
  description: "Say what you want from a home. DeepHome works out what would actually give you that, what it costs, and which homes available today have it.",
  header: { restart: "DeepHome, start again", nav: "Account", saved: "Saved", signIn: "Sign in", account: "Account", language: "Language", toDark: "Use dark mode", toLight: "Use light mode" },
  footer: { nav: "About DeepHome", sources: "Sources", terms: "Terms", privacy: "Privacy", contact: "Contact" },
  start: {
    title: "Find the home that truly fits you",
    lead: "Say it your way. DeepHome works out what would really give you that, what it costs, and which homes have it today.",
    field: "Describe the home you want", placeholder: "Bright and calm, two of us, up to…", examples: "Examples",
    failed: (place: string) => `The homes in ${place} could not be loaded. Check your connection and try again.`,
    homesIn: (place: string) => `Homes in ${place}`,
    source: (n: number, place: string, publisher: string) => `${homes(n)} available in ${place}, from ${publisher}`,
    // These are sentences people could type, so the engine has to understand each of them.
    windows: (budget?: string) => budget ? `Big windows, under ${budget}` : "Big windows",
    quiet: (budget?: string) => budget ? `Quiet, under ${budget}` : "Quiet",
    earning: (income: string, per: "month" | "year") => `Two of us, earning ${income} a ${per}`,
    near: (place: string, minutes: number) => `Quiet, and ${minutes} minutes to ${place}`, centre: "Quiet, close to the centre", dog: "Two of us and a dog, with a balcony",
    /** For places where nobody has measured noise or sun. */
    rooms: (budget?: string) => budget ? `Two bedrooms, under ${budget}` : "Two bedrooms", parking: "Three bedrooms with a parking space", roomsNear: (place: string, minutes: number) => `One bedroom, ${minutes} minutes to ${place}`,
  },
  place: {
    button: (place: string) => `Place: ${place}. Change`, choose: "Choose a place", find: "Find a place", hint: "Country or city",
    from: (n: number, publisher: string) => `${homes(n)} from ${publisher}`, none: "Not there yet. We add places where homes are published openly.",
  },
  /** Listings for trying the search, which nobody can rent or buy. */
  sample: {
    loading: "Loading the cities with sample data",
    state: (cities: number, n: number) => `${count("en", cities, "city", "cities")}, ${homes(n)}`, total: (cities: number, n: number) => `${homes(n)} in ${count("en", cities, "city", "cities")}.`,
    name: (place: string) => `${place} (sample data)`, placeholder: "Two bedrooms with parking, up to…",
    note: "These are sample listings from Repliers for testing the search. They are not homes you can rent or buy.", one: "This is a sample listing from Repliers for testing the search. It is not a home you can rent or buy.",
    failed: (place: string) => `The sample listings for ${place} could not be loaded, because Repliers did not answer. Please try again in a few minutes.`,
    credits: (publisher: string, when: string, rate?: string) => `Listings: <a>${publisher}</a>, loaded ${when}, at most 200 to rent and 200 to buy in each city. Travel times are estimated from the distance.${rate ? ` The monthly cost of a home for sale counts interest on the full price at ${rate}, the average for 30 years that Freddie Mac published on 24 December 2026.` : ""}`,
    /** Only a part of a large city is loaded. */
    /** The same with how many of them fit. */
    count: (tenure: "rent" | "buy", some: number, here: number, all: number, region: string) => `${region} has ${all.toLocaleString("en-GB")} homes ${tenure === "rent" ? "to rent" : "for sale"}. ${here.toLocaleString("en-GB")} of them are loaded, and ${some === 0 ? "none fits you right now" : `${some.toLocaleString("en-GB")} of those ${some === 1 ? "fits" : "fit"} you`}.`,
    part: (tenure: "rent" | "buy", here: number, all: number) => `Loaded and searched here: ${here.toLocaleString("en-GB")} of the ${all.toLocaleString("en-GB")} homes ${tenure === "rent" ? "to rent" : "for sale"}.`, picture: "Picture and “Sample Data” mark: Repliers",
  },
  /** Renting or buying, in places that have homes for both. */
  kind: { label: "Rent or buy", rent: "Rent", buy: "Buy", budget: "Purchase budget", monthly: (amount: string) => `about ${amount} a month with interest and fees` },
  capsule: {
    label: "Search conditions", open: (conditions: string, n: number) => `Search conditions: ${conditions}. ${homes(n)}. Open to change the search`, everything: "none",
    more: "Add conditions or a budget", close: "Close", talk: "Conversation", rules: "Current conditions",
    field: "Change your search", placeholder: "Change anything, or say more", about: (home: string) => `Ask about ${home}, or change anything`,
    send: "Send", hide: "Hide this answer", show: (n: number) => `Show ${homes(n)}`, latest: "Back to the latest search", reading: "Reading your message",
  },
  talk: {
    empty: "No need to think in conditions. Tell me how you live now, what does not work there and why you want to move. I will match that with the homes, and the list behind only changes when you say so.", thinking: "Thinking about what you said",
    steps: (n: number) => count("en", n, "step", "steps"),
    /** On the button of a new result. */
    show: "Show", first: (home: string, price: string) => `${home} comes first, for ${price} a month`, from: (price: string) => `from ${price}`,
    again: (label: string, n: number) => `${label}, ${homes(n)}. Show this search again`, now: (label: string, n: number) => `${label}, ${homes(n)}. Shown now`,
    /** Under an answer that changed the conditions but not the homes. */
    same: "The same homes lead, so the list stays as it is.", shared: "Shared search",
  },
  rules: {
    needs: "Summary of your needs", needsNote: "Taken from this conversation and used only for this search.",
    topics: { reason: "Reason for moving", present: "Current home", household: "Household", daily: "Daily routine", priorities: "Main priorities", tradeoffs: "Acceptable trade-offs", timing: "Moving date" },
    budget: "Monthly budget", slider: "Monthly budget", unset: "Not set",
    groups: { must: "Required", aim: "Preferred", assumed: "Included by default", scope: "Homes not shown" },
    rulesOut: (n: number) => `Rules out ${homes(n)}.`, saves: (amount: string) => `Without it you could save ${amount} a month.`,
    levels: ["Low", "Medium", "High"], level: (name: string, now: string, next: string) => `${name}: ${now.toLowerCase()}. Change to ${next.toLowerCase()}`,
    weighs: (name: string, level: string) => `${name}: ${level.toLowerCase()}`,
    include: (name: string) => `Include ${name}`, remove: (name: string) => `Remove ${name}`, without: (name: string) => `Without ${name}`, upTo: (amount: string) => `Up to ${amount}`,
  },
  stage: {
    count: (n: number, all: number, region: string) => `${n.toLocaleString("en-GB")} of ${homes(all)} in ${region} ${n === 1 ? "works" : "work"} for you.`,
    ways: (n: number, budget: string) => `${n === 2 ? "Two" : "Three"} recommendations for a budget of ${budget}`,
    most: (home: string, budget?: string) => `Best fit${budget ? ` for ${budget}` : ""}: ${home}`, none: "No home meets every condition",
    offer: (label: string, n: number) => `${label}: ${homes(n)}`,
    picks: { best: "Best fit", value: "Best value", stretch: "Higher-priced option" }, isNew: "New", gives: "Advantage", costs: "Drawback",
    perMonth: " a month", applyBy: (day: string) => `Apply by ${day}`, fit: (n: number) => `Fit ${n}`, save: (home: string) => `Save ${home}`, unsave: (home: string) => `Remove ${home} from saved`,
    swap: "Suggested change to the search", swapDo: "Apply suggestion", moreHomes: (n: number) => count("en", n, "more home", "more homes"), less: (amount: string) => `${amount} less a month`, extra: (amount: string) => `${amount} more a month`,
    windowsLabel: "Sunlight and window size", windowsFrom: "Big windows", windowsTo: "The sunny side",
    windowsWhy: (split: number, all: number) => `In ${split} of ${all} homes here, one side gets over 4 hours of sun in March and another less than one, whatever the glass. So these are ranked by sun, and each home says which side to ask for.`,
    rest: (n: number) => n === 1 ? "Other home" : `Other homes (${n.toLocaleString("en-GB")}), by fit`, showMore: (n: number) => `Show ${n} more`,
    nearly: "Homes that miss one condition", nearlyWhy: "These miss one condition by a little and would beat the best fit.",
    prices: "Effect of each feature on rent", pricesWhy: (region: string) => `Estimated from today’s rents in ${region}, everything else being equal. The range is where the true figure most likely lies.`,
    range: (low: string, high: string) => `${low} to ${high} a month`,
    credits: (publisher: string, when: string) => `Homes from <a>${publisher}</a>, checked ${when}. Buildings, streets and places © OpenStreetMap contributors and Overture Maps Foundation. Sun, noise and travel times are our calculations. <b>How we calculate</b>`,
    moved: (place: string) => `The budget and destinations set for ${place} do not apply here. You can set new ones in the bar below.`,
    alike: (n: number, from: string) => `${n} more of this size at this address, from ${from}`, fewer: "Hide similar homes",
    loading: "Loading homes",
  },
  chart: {
    label: "Monthly cost and fit", title: "Monthly cost and fit", enough: (amount: string) => `Paying more than ${amount} gets you nothing that fits better today.`,
    next: (amount: string, points: number) => `The next better one costs ${amount} more a month, for ${count("en", points, "point", "points")} of fit.`,
    how: "Each dot is a home, and the line joins the best for their price.", drag: "Drag your budget to see what changes.",
    alt: (n: number) => `${homes(n)} by monthly cost and fit. The list below has the same homes.`, fit: "Fit", budget: "Budget", point: (price: string, fit: number) => `${price} a month, fit ${fit}`,
  },
  income: {
    title: "Income requirements", why: "Every home here has an income limit. Say who will live there and what you earn together before tax, and you only see homes you can apply for. It stays on this page.",
    people: "People", amount: { month: "Monthly income", year: "Annual income" }, submit: "Show eligible homes",
    label: "Income requirements", only: (who: string) => `Only homes that <b>${who}</b> can apply for.`, who: (n: number, income?: string, per?: "month" | "year") => income ? `${people(n)}, ${income} a ${per}` : people(n),
    change: "Change", all: "Show all", any: "Any income",
    limits: { month: "Monthly household income before tax", year: "Annual household income before tax" }, household: "Any household",
    between: (low: string, high: string) => `${low} to ${high}`, most: (high: string) => `Up to ${high}`, least: (low: string) => `From ${low}`, none: "No limit",
  },
  home: {
    more: "More information", map: home => `${home} and the buildings around it`,
    viewMode: "View", viewPlan: "Site plan", viewStreet: "Street view", viewPhoto: "Photo", openStreet: "Open Google Street View", streetSource: "Google Street View",
    /** Under a picture of the street, with the month it was taken when that is known. */
    streetNotice: (taken?: string) => taken ? `Street view, not the home itself. Photographed in ${taken}.` : "Street view, not the home itself.", photoSource: (credit: string) => `Source: ${credit}`,
    back: (n: number) => `Back to ${homes(n)}`, all: "All homes", save: "Save", saved: "Saved", publisher: "Open the publisher’s page", unpriced: "Price not stated",
    plan: (home: string, time: string) => `${home} and the buildings around it at ${time}`, season: "Season", days: ["21 Dec", "21 Mar", "21 Jun"], time: "Time of day",
    /** `side` comes with its article, "the south and west side". */
    lit: (side: string, floor?: number) => `Sun on ${side}${floor != null ? `, seen from ${floor <= 0 ? "street level" : `floor ${floor}`}` : ""}.`, blocked: "The buildings around it take the sun now.", down: "The sun is down.",
    cost: "Monthly cost", estimate: "(estimate)", access: "How to apply", ask: "Questions for the publisher",
    serves: (fit: number) => `Fit with your search: ${fit} out of 100`, basis: { published: "Stated by the publisher", computed: "Calculated from maps", unknown: "Not known" },
    sun: "Hours of sun on each side", facing: "Facing", sunNote: (floor: number | undefined, assumed: boolean) => `On a clear day, at ${floor == null ? "a middle floor" : floor <= 0 ? "street level" : `floor ${floor}`}. ${assumed ? "Some heights around it are assumed. " : ""}The publisher does not say which side the home faces.`,
    around: "Nearby places", near: { transit: "Transit", grocery: "Groceries", park: "Park", water: "Water", school: "School", gym: "Gym" }, toCentre: (minutes: number, place: string) => `about ${minutes} min to ${place}`,
    against: "Comparison with the best fit", thisOne: "This home", monthly: "Monthly cost", fit: "Fit", size: "Size", to: (place: string) => `To ${place}`, minutes: (n: number) => `${n} min`,
    sides: (home: string) => `Sun on each side of ${home}, clear day in March.`, /** `side` is the bare direction, "south". */
    hours: (side: string, hours: string) => `${side} ${hours} hours`, gone: "Home no longer listed",
  },
  auth: {
    in: "Sign in", up: "Create an account", reset: "Reset password", sent: "Email sent",
    why: "Keep the homes you like and open them on any device.", whySave: "Sign in to save this home.", whyReset: "Enter your account email to request a reset link.",
    sentReset: (email: string) => `If <b>${email}</b> has an account, you’ll receive a reset link. Open it in this browser.`, sentUp: (email: string) => `Check <b>${email}</b> for a confirmation link. Open it in this browser to finish signing up.`,
    email: "Email address", emailWrong: "Enter your full email address, such as name@example.com.", password: "Password", passwordHint: "Use at least 10 characters.", passwordWrong: "Enter your password.", show: "Show password", hide: "Hide password",
    forgot: "Forgot password?", wait: "Please wait…", sendReset: "Send reset link", create: "Create account", signIn: "Sign in",
    ready: "Ready to continue?", have: "Already have an account?", isNew: "New to DeepHome?", toUp: "Create an account", useEmail: "Use email instead",
    key: "Use a private sign-in key", keyUp: "Create an account without email", again: "Request another link", sending: "Sending…", resent: "Another link was requested.", close: "Close",
    keyIn: "Sign in with your key", keyNew: "Create a private account", keySave: "Save your sign-in key",
    keyInWhy: "Enter the key you saved when you created your private account.", keyNewWhy: "Save homes across devices with one private key. You can get started immediately, without an email address.",
    keySaveWhy: "Keep this key in your password manager before continuing. Anyone with it can open your account. DeepHome can’t replace a lost key.",
    keyLabel: "Sign-in key", keyYours: "Your sign-in key", keyWrong: "Enter your complete sign-in key, starting with dh1_.", keyMake: "Create private account", keyMaking: "Creating account…", keyCopy: "Copy key", keyCopied: "Copied", keySaved: "I’ve saved my key", keyEnter: "Sign in with key", keyEntering: "Signing in…", keyHave: "Already have a key? Sign in",
    newPassword: "Choose a new password", newLabel: "New password", newSave: "Save password", newSaving: "Saving…", newDone: "Password updated", newDoneWhy: "Use it the next time you sign in.", newChecking: "Checking your link…", newExpired: "This link has expired. Request another one to reset your password.", newKeyAccount: "Your private account uses the sign-in key you saved, so it has no password.", seeSaved: "View your saved homes",
    problems: {
      link: "This link could not start a session in this browser. If you confirmed your email, sign in here. You can request a new link if needed.",
      invalid_credentials: "The email or password is incorrect.", weak_password: "Choose a longer password that is harder to guess.", user_already_exists: "An account already uses this email. Sign in to continue.", email_not_confirmed: "Confirm your email before signing in.",
      over_request_rate_limit: "Too many attempts. Wait a moment, then try again.", over_email_send_rate_limit: "Email delivery is at capacity. Try again later, or create an account with a private sign-in key.", resend: "Another email could not be sent right now. Please try again later.",
      unreachable: "We couldn’t reach your account. Please try again.", unavailable: "Accounts are temporarily unavailable. Please try again shortly.", notSaved: "You are signed in, but this home could not be saved. Select its heart again.",
      keyMany: "Too many accounts were created recently. Try again later or use email.", keyNone: "A sign-in key could not be issued. Try again or use email.", keyRefused: "That key could not sign you in. Check that you copied the complete key.", copy: "Select the key and copy it manually.",
      same_password: "Choose a different password from your current one.", newFailed: "We couldn’t update your password. Request a new reset link and try again.",
    },
  },
  account: { title: "Account", out: "You are not signed in.", key: "Private key account", saved: "Saved homes", signOut: "Sign out", signingOut: "Signing out…", failed: "Sign out failed. Try again." },
  saved: {
    title: "Saved homes", signedOut: "Sign in to keep homes here and open them on any device.", empty: "Homes you save appear here.", find: "Search homes", loading: "Loading your saved homes",
    failed: "Your saved homes could not be loaded. Check your connection.", unsaved: "This change could not be saved. Please try again.", retry: "Try again", nothing: "Nothing saved any more.", choose: "Choose two or three to compare them.",
    compareAll: (n: number): string => n === 2 ? "Compare both" : "Compare all three", gone: "No longer listed", goneWhy: "These are not among the homes DeepHome can check today, so they are probably taken.", goneHome: "A home that was taken down",
    earlier: (city: string) => `${city}, from our earlier Canadian list`, on: (day: string) => `Saved ${day}`, ask: (publisher: string) => `Ask ${publisher}`, thePublisher: "the publisher", remove: "Remove", removeOne: (home: string) => `Remove ${home} from saved`, again: (home: string) => `Save ${home} again`,
    compare: "Compare", one: "Choose one more", clear: "Clear", taken: (when: string) => `${when}. Probably taken.`, sun: (hours: string) => `${hours} of sun in March`, toCentre: (minutes: number, place: string) => `${minutes} min to ${place}`,
    side: (n: number) => `${n === 2 ? "Two" : "Three"} homes side by side`, back: "All saved homes", unknown: "Not known",
    rows: { cost: "Cost", size: "Size", floor: "Floor", sun: "Sun in March", centre: "To the centre", given: "Allocation method" }, asking: "asking price", month: "a month", part: (label: string, amount: string, estimate?: boolean) => `${label} ${amount}${estimate ? ", estimate" : ""}`,
    lift: "With a lift", noLift: "No lift", hours: (low: string, high?: string) => high ? `${low} to ${high} h` : `${low} h`,
    note: "Sun is for a clear day and runs from the darkest side of the building to the brightest, because publishers rarely say which side the home is on. <a>How we calculate</a>",
  },
  lost: { title: "Page not found", why: "The link may be old or mistyped. If it led to a home, that home is no longer listed.", action: "Search homes",
    home: "This home is no longer listed", homeWhy: "Its publisher took it down, or we could not confirm that it is still available. DeepHome only keeps homes it can check.", today: "See homes available today" },
};
export type Messages = typeof en;

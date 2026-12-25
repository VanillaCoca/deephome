/** The page that explains where homes come from and how everything is calculated. Kept apart, because only the server needs it. */
import { count } from "../../i18n";

const homes = (n: number) => count("en", n, "home", "homes");
export const en = {
  title: "Sources and calculation methods", description: "The publisher behind every home, and how DeepHome works out sun, noise, travel time, cost and fit.",
  lead: "Every home comes from the organisation that gives it out, and links back to it. The rest is our own calculation from open maps. Here is how, and where it falls short.",
  nav: "On this page", parts: { homes: "Sources of homes", sun: "Sunlight", noise: "Noise", travel: "Travel time", cost: "Monthly cost", fit: "Fit score", licences: "Licences" }, weak: "Limitations",
  homes: {
    how: "We ask each publisher for its open homes and keep only the facts: address, price, size, floor and who can apply. We take no photos and no texts. A home leaves DeepHome when its publisher takes it down or its last day to apply has passed.",
    checked: (n: number, when: string) => `${homes(n)}, checked ${when}`,
    groups: "Homes for students, seniors or people under an income limit stay hidden until you say you belong to the group. In Helsinki and New York every home has an income limit, so there you can enter your household and see only the ones you can apply for. That number stays in your browser and never changes the order. No publisher pays to be listed or to be ranked higher.",
  },
  sun: {
    how: "We take the buildings around a home and their heights from open maps, then place the sun where it really stands on that day. Every ten minutes we look from the windows on each side of the building, at the home’s own floor, and check whether another building is in the way. The hours that are left are the sun you get.",
    days: ["21 December", "21 March", "21 June"], shadows: (home: string, day: string) => `Shadows around ${home} on ${day}`, example: (home: string) => `${home}, at ten in the morning by the sun. The marked building is the home’s own.`,
    weak: ["Publishers rarely say which side a home faces. We give every side, and you ask which one is yours.", "The hours are for a clear day. Clouds, trees, hills and the balcony above are not counted.", "Some building heights are not on any map. We assume the usual height nearby and say so.", "When the floor is not stated, we use one in the middle of the building."],
  },
  noise: {
    how: "This is an estimate, not a measurement. Each kind of road and railway has a usual loudness. We lower it with the distance to the building, with the height of the floor, and when another building stands in between. The result runs from calm to loud.",
    weak: ["It uses the kind of road, not the traffic that really passes.", "It looks at the side nearest the road. A room towards the courtyard can be much quieter.", "Neighbours, bars, aircraft, building sites and the quality of the windows are not in it."],
  },
  travel: {
    how: "Minutes are from door to door by public transport: the walk to the stop, the wait, the ride and the walk at the end. We read the published timetables, ask to arrive between eight and nine on an ordinary Tuesday morning, and give the middle answer. A bus that comes twice an hour therefore costs you its waiting time.",
    without: "Where we have no timetable for a trip, the time is estimated from the distance. Distances to groceries, parks and schools are the straight line plus a quarter, because streets are not straight.",
    weak: ["Delays, crowded trains and closed stations are not in a timetable.", "Evenings and weekends have fewer departures, so those trips take longer.", "Steep hills, and streets that make you walk round, take more time than we count.", "A shop or a stop may have opened or closed since the map was last updated."],
  },
  cost: {
    how: "The monthly cost is the rent and fees the publisher states, plus a transit pass unless you can walk. Everything we add is marked as an estimate.",
    pass: (amount: string, source: string) => `Transit pass ${amount} a month, from ${source}.`, power: (amount: string, source: string) => `Electricity ${amount} a month for each square metre, from ${source}.`, loan: (rate: string) => `Homes for sale are compared at ${rate} interest on the full price.`,
    things: "What a balcony or ten more square metres costs comes from comparing today’s rents in the same place, everything else being equal. We show a price only when there are enough homes and the answer is clearly above zero, and always with its range.",
    weak: ["Electricity is counted only where a source for it is named above. Everywhere else it comes on top.", "Your own habits, your contract and your insurance are not in it.", "A home can be dearer for a reason no publisher states, such as its condition or its view."],
  },
  fit: {
    how: "Fit says how well a home serves what you asked for, from 0 to 100. Each wish gets a score from the facts above, and the wishes you care about more count for more. A home that fails at something you asked for loses extra, so it cannot make up for it elsewhere. Space and a short trip count a little for everyone. You can always see the parts, change them or remove them.",
    picks: "The best fit is the highest one inside your budget. The best value is the point after which a little more fit starts to cost a lot more money, among homes that reach at least four fifths of the best fit.",
    weak: ["A fact nobody states counts as average, neither for the home nor against it. It becomes a question to ask at the viewing.", "No number says how a home feels when you stand in it. Go and see it."],
    never: "DeepHome never uses crime, ethnicity, income or similar facts about the neighbours, even when asked. They say little about a home and do harm to people.",
  },
  /** `<a>`, `<b>` and `<c>` are links. Names of organisations and licences stay as they are. */
  licences: {
    map: "Buildings, streets and water: © <a>OpenStreetMap contributors</a>, under the <b>Open Database Licence</b>.",
    places: "Buildings and places: <a>Overture Maps Foundation</a> and the sources it names, places mostly under the <b>CDLA Permissive 2.0</b>.",
    sweden: "Timetables in Sweden: Samtrafiken i Sverige, GTFS Regional, <a>CC0</a>, through the <b>Mobility Database</b>.",
    helsinki: "Timetables in Helsinki: © Helsinki Region Transport HSL 2026, <a>CC BY 4.0</a>. We turned them into travel times.",
    newyork: "Timetables in New York: data from the <a>Metropolitan Transportation Authority</a>. The MTA does not license or check these travel times.",
    edmonton: "Timetables in Edmonton: City of Edmonton, under its <a>open data terms</a>.",
    homes: (place: string, publisher: string) => `${place}: homes from <a>${publisher}</a>.`, terms: "Terms of use",
    earlier: "Homes saved from our earlier Canadian list contain information licensed under the Open Government Licence of <a>Toronto</a>, <b>Vancouver</b> and <c>Winnipeg</c>.",
    end: "The publishers do not endorse DeepHome. If a fact is wrong, tell us at <a>info@deephome.ca</a>.",
  },
};
export type Sources = typeof en;

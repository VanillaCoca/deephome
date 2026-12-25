/**
 * The places people name in some of the cities, looked up by hand. Every other city gets its neighbourhoods from its homes.
 * In December 2026 the sample held homes in the United States and none in Canada, so the Canadian cities only appear once a
 * key gives access to listings there.
 */
import type { LatLon, Place } from "../engine/types";

type Row = [name: string, lat: number, lon: number, ...also: string[]];
export interface SampleCity {
  id: string; timeZone: string; centre: { name: string; at: LatLon };
  /** Each way the listings may write the city. */
  written: string[];
  box: [south: number, west: number, north: number, east: number];
  places: Place[];
}
const placesOf = (rows: Record<Place["kind"], Row[]>): Place[] => (Object.keys(rows) as Place["kind"][]).flatMap(kind => rows[kind].map(([name, lat, lon, ...also]): Place => ({ name, ...(also.length ? { also } : {}), at: [lat, lon], kind })));
const eastern = "America/Toronto", central = "America/Chicago";

export const sampleCities: SampleCity[] = [
  {
    id: "ca-on-toronto", timeZone: eastern, centre: { name: "Union Station", at: [43.6453, -79.3806] }, written: ["Toronto"], box: [43.55, -79.66, 43.88, -79.09],
    places: placesOf({
      area: [
        ["Downtown", 43.6510, -79.3810, "Downtown Toronto", "市中心"], ["Financial District", 43.6480, -79.3810, "Bay Street", "金融区"], ["Entertainment District", 43.6460, -79.3900], ["Yorkville", 43.6710, -79.3910], ["The Annex", 43.6690, -79.4060, "Annex"], ["Kensington Market", 43.6545, -79.4010], ["Chinatown", 43.6525, -79.3980, "唐人街"],
        ["Liberty Village", 43.6380, -79.4200], ["King West", 43.6440, -79.4010], ["Queen West", 43.6475, -79.4040], ["Distillery District", 43.6503, -79.3596], ["St. Lawrence", 43.6490, -79.3715, "St. Lawrence Market"], ["Cabbagetown", 43.6670, -79.3660], ["Leslieville", 43.6630, -79.3310], ["Riverdale", 43.6690, -79.3530], ["The Beaches", 43.6710, -79.2970, "The Beach"], ["Greektown", 43.6775, -79.3510, "The Danforth"],
        ["Roncesvalles", 43.6465, -79.4490], ["The Junction", 43.6655, -79.4680], ["Little Italy", 43.6550, -79.4160], ["Parkdale", 43.6400, -79.4350], ["Yonge and Eglinton", 43.7065, -79.3985, "Midtown"], ["Leaside", 43.7040, -79.3660], ["Forest Hill", 43.6950, -79.4130], ["Lawrence Park", 43.7250, -79.4000], ["North York", 43.7680, -79.4130, "北约克"], ["Don Mills", 43.7370, -79.3440], ["Etobicoke", 43.6435, -79.5250, "怡陶碧谷"], ["Mimico", 43.6160, -79.4960], ["Scarborough", 43.7750, -79.2580, "Scarborough Town Centre", "士嘉堡"], ["Agincourt", 43.7880, -79.2830],
      ],
      station: [["Bloor–Yonge", 43.6710, -79.3857, "Bloor-Yonge", "Yonge and Bloor"], ["St. George Station", 43.6683, -79.3997], ["Spadina Station", 43.6672, -79.4037], ["Eglinton Station", 43.7059, -79.3983], ["Sheppard–Yonge", 43.7615, -79.4109, "Sheppard-Yonge"], ["Finch Station", 43.7806, -79.4150], ["Kennedy Station", 43.7325, -79.2637], ["Kipling Station", 43.6374, -79.5357], ["Dundas West Station", 43.6569, -79.4527], ["Pape Station", 43.6799, -79.3450], ["St. Clair Station", 43.6878, -79.3930], ["Don Mills Station", 43.7755, -79.3461]],
      campus: [["University of Toronto", 43.6629, -79.3957, "U of T", "UofT", "多伦多大学"], ["Toronto Metropolitan University", 43.6577, -79.3788, "TMU", "Ryerson"], ["York University", 43.7735, -79.5019, "YorkU", "约克大学"], ["George Brown College", 43.6511, -79.3703, "George Brown"], ["OCAD University", 43.6530, -79.3912, "OCAD"], ["University of Toronto Scarborough", 43.7840, -79.1870, "UTSC"], ["Humber College", 43.7290, -79.6070, "Humber"], ["Seneca Newnham Campus", 43.7957, -79.3486, "Seneca College", "Seneca"], ["Centennial College", 43.7850, -79.2265]],
      work: [["Toronto General Hospital", 43.6588, -79.3880], ["SickKids", 43.6571, -79.3877, "Hospital for Sick Children"], ["Sunnybrook Hospital", 43.7220, -79.3760, "Sunnybrook"], ["MaRS Discovery District", 43.6598, -79.3887, "MaRS"], ["City Hall", 43.6534, -79.3841]],
      landmark: [["CN Tower", 43.6426, -79.3871], ["Eaton Centre", 43.6544, -79.3807], ["High Park", 43.6465, -79.4637], ["Yorkdale", 43.7256, -79.4521, "Yorkdale Mall"], ["Toronto Pearson Airport", 43.6777, -79.6248, "Pearson Airport", "Pearson", "YYZ", "皮尔逊机场"]],
    }),
  },
  {
    id: "ca-on-ottawa", timeZone: eastern, centre: { name: "Parliament Hill", at: [45.4236, -75.7009] }, written: ["Ottawa"], box: [45.05, -76.35, 45.55, -75.25],
    places: placesOf({
      area: [["Centretown", 45.4150, -75.6950, "Downtown", "市中心"], ["ByWard Market", 45.4275, -75.6920, "Byward"], ["Lowertown", 45.4330, -75.6870], ["Sandy Hill", 45.4220, -75.6790], ["The Glebe", 45.4010, -75.6890, "Glebe"], ["Old Ottawa South", 45.3930, -75.6830], ["Westboro", 45.3930, -75.7530], ["Hintonburg", 45.4030, -75.7270], ["Little Italy", 45.4010, -75.7090], ["Vanier", 45.4390, -75.6640], ["New Edinburgh", 45.4430, -75.6830], ["Kanata", 45.3088, -75.8987], ["Orléans", 45.4700, -75.5150, "Orleans"], ["Barrhaven", 45.2740, -75.7470], ["Nepean", 45.3490, -75.7250], ["Riverside South", 45.2750, -75.6900]],
      station: [["Rideau Station", 45.4265, -75.6910], ["Tunney’s Pasture Station", 45.4035, -75.7355, "Tunney's Pasture"], ["Bayview Station", 45.4095, -75.7222], ["Blair Station", 45.4310, -75.6085], ["Hurdman Station", 45.4123, -75.6646], ["Ottawa Station", 45.4164, -75.6517]],
      campus: [["University of Ottawa", 45.4231, -75.6831, "uOttawa", "渥太华大学"], ["Carleton University", 45.3876, -75.6960, "Carleton", "卡尔顿大学"], ["Algonquin College", 45.3490, -75.7560, "Algonquin"]],
      work: [["Ottawa Hospital, Civic Campus", 45.3930, -75.7200, "Civic Hospital"], ["Ottawa Hospital, General Campus", 45.4010, -75.6480, "Ottawa General Hospital"], ["Kanata North Technology Park", 45.3430, -75.9100, "Kanata North"]],
      landmark: [["Rideau Centre", 45.4255, -75.6910], ["Lansdowne Park", 45.3990, -75.6840, "Lansdowne"], ["Ottawa International Airport", 45.3225, -75.6692, "YOW", "渥太华机场"]],
    }),
  },
  {
    id: "ca-on-mississauga", timeZone: eastern, centre: { name: "Square One", at: [43.5930, -79.6425] }, written: ["Mississauga"], box: [43.47, -79.82, 43.75, -79.53],
    places: placesOf({
      area: [["City Centre", 43.5900, -79.6440, "Downtown Mississauga", "Downtown", "市中心"], ["Port Credit", 43.5520, -79.5850], ["Streetsville", 43.5810, -79.7130], ["Cooksville", 43.5810, -79.6170], ["Erin Mills", 43.5590, -79.7110], ["Meadowvale", 43.5910, -79.7560], ["Clarkson", 43.5130, -79.6260], ["Lakeview", 43.5730, -79.5580], ["Malton", 43.7040, -79.6410], ["Churchill Meadows", 43.5540, -79.7500]],
      station: [["Port Credit GO", 43.5557, -79.5876], ["Cooksville GO", 43.5828, -79.6236], ["Clarkson GO", 43.5130, -79.6340], ["Erindale GO", 43.5698, -79.6683], ["Streetsville GO", 43.5757, -79.7087], ["Meadowvale GO", 43.5977, -79.7538], ["Dixie GO", 43.6077, -79.5777]],
      campus: [["University of Toronto Mississauga", 43.5483, -79.6627, "UTM", "多伦多大学密西沙加校区"], ["Sheridan College", 43.5906, -79.6470, "Sheridan"]],
      work: [["Credit Valley Hospital", 43.5597, -79.7020], ["Mississauga Hospital", 43.5718, -79.6078]],
      landmark: [["Toronto Pearson Airport", 43.6777, -79.6248, "Pearson Airport", "Pearson", "YYZ", "皮尔逊机场"]],
    }),
  },
  {
    id: "ca-on-hamilton", timeZone: eastern, centre: { name: "Hamilton GO Centre", at: [43.2530, -79.8690] }, written: ["Hamilton"], box: [43.05, -80.25, 43.47, -79.62],
    places: placesOf({
      area: [["Downtown", 43.2560, -79.8690, "Downtown Hamilton", "市中心"], ["Westdale", 43.2620, -79.9060], ["Dundas", 43.2660, -79.9540], ["Ancaster", 43.2180, -79.9870], ["Stoney Creek", 43.2170, -79.7640], ["Kirkendall", 43.2500, -79.8860, "Locke Street"], ["Durand", 43.2490, -79.8760], ["James Street North", 43.2630, -79.8660], ["Waterdown", 43.3350, -79.8930], ["Binbrook", 43.1210, -79.8050]],
      station: [["West Harbour GO", 43.2665, -79.8645]],
      campus: [["McMaster University", 43.2609, -79.9192, "McMaster", "麦克马斯特大学"], ["Mohawk College", 43.2386, -79.8880, "Mohawk"], ["Redeemer University", 43.2095, -79.9490]],
      work: [["Hamilton General Hospital", 43.2620, -79.8540], ["St. Joseph’s Hospital", 43.2480, -79.8710, "St. Joseph's Healthcare"], ["Juravinski Hospital", 43.2430, -79.8460]],
      landmark: [["Lime Ridge Mall", 43.2175, -79.8620], ["Hamilton International Airport", 43.1736, -79.9350, "YHM"]],
    }),
  },
  {
    id: "ca-bc-vancouver", timeZone: "America/Vancouver", centre: { name: "Waterfront Station", at: [49.2859, -123.1115] }, written: ["Vancouver"], box: [49.19, -123.27, 49.32, -123.02],
    places: placesOf({
      area: [["Downtown", 49.2827, -123.1187, "Downtown Vancouver", "市中心"], ["West End", 49.2860, -123.1350], ["Yaletown", 49.2750, -123.1210, "耶鲁镇"], ["Gastown", 49.2835, -123.1065], ["Coal Harbour", 49.2900, -123.1230], ["Chinatown", 49.2800, -123.0995, "唐人街"], ["Strathcona", 49.2780, -123.0880], ["Kitsilano", 49.2680, -123.1650, "Kits"], ["Mount Pleasant", 49.2620, -123.1010], ["Fairview", 49.2640, -123.1270], ["Olympic Village", 49.2705, -123.1050], ["Commercial Drive", 49.2700, -123.0696, "The Drive"], ["Kerrisdale", 49.2340, -123.1570], ["Marpole", 49.2100, -123.1300], ["Oakridge", 49.2265, -123.1168]],
      station: [["Broadway–City Hall", 49.2629, -123.1145, "Broadway-City Hall"], ["Commercial–Broadway", 49.2625, -123.0690, "Commercial-Broadway"], ["Main Street–Science World", 49.2731, -123.1004, "Science World"], ["Joyce–Collingwood", 49.2384, -123.0319, "Joyce-Collingwood"], ["Marine Drive Station", 49.2096, -123.1170], ["King Edward Station", 49.2492, -123.1157], ["Burrard Station", 49.2856, -123.1201]],
      campus: [["University of British Columbia", 49.2606, -123.2460, "UBC", "不列颠哥伦比亚大学", "英属哥伦比亚大学"], ["Simon Fraser University", 49.2781, -122.9199, "SFU", "西蒙菲莎大学"], ["BCIT", 49.2510, -123.0030, "British Columbia Institute of Technology"], ["Langara College", 49.2247, -123.1085, "Langara"]],
      work: [["Vancouver General Hospital", 49.2612, -123.1235, "VGH"], ["St. Paul’s Hospital", 49.2804, -123.1284, "St. Paul's Hospital"], ["BC Children’s Hospital", 49.2440, -123.1250, "BC Children's Hospital"]],
      landmark: [["Stanley Park", 49.3017, -123.1417, "史丹利公园"], ["Granville Island", 49.2712, -123.1340], ["Metrotown", 49.2258, -123.0030, "铁道镇"], ["Vancouver International Airport", 49.1947, -123.1792, "YVR", "温哥华机场"]],
    }),
  },
  {
    id: "ca-ab-calgary", timeZone: "America/Edmonton", centre: { name: "Calgary Tower", at: [51.0443, -114.0631] }, written: ["Calgary"], box: [50.84, -114.32, 51.22, -113.85],
    places: placesOf({
      area: [["Downtown", 51.0478, -114.0700, "Downtown Calgary", "市中心"], ["Beltline", 51.0400, -114.0730], ["Kensington", 51.0530, -114.0890], ["Mission", 51.0320, -114.0670], ["Inglewood", 51.0390, -114.0260], ["Bridgeland", 51.0540, -114.0440], ["Eau Claire", 51.0530, -114.0700], ["East Village", 51.0470, -114.0500], ["Sunnyside", 51.0570, -114.0790], ["Bowness", 51.0870, -114.1900], ["Marda Loop", 51.0230, -114.1020], ["Seton", 50.8790, -113.9540], ["Mahogany", 50.8980, -113.9340]],
      station: [["Brentwood Station", 51.0867, -114.1322], ["Chinook Station", 50.9973, -114.0735], ["Tuscany Station", 51.1351, -114.2370], ["Somerset–Bridlewood", 50.8990, -114.0698, "Somerset-Bridlewood"], ["Saddletowne Station", 51.1254, -113.9490, "Saddletowne"], ["69 Street Station", 51.0377, -114.1880]],
      campus: [["University of Calgary", 51.0780, -114.1340, "UCalgary", "卡尔加里大学"], ["SAIT", 51.0640, -114.0890, "Southern Alberta Institute of Technology"], ["Mount Royal University", 51.0110, -114.1330, "MRU"], ["Bow Valley College", 51.0472, -114.0580]],
      work: [["Foothills Medical Centre", 51.0646, -114.1310, "Foothills Hospital"], ["Peter Lougheed Centre", 51.0790, -113.9840], ["Rockyview General Hospital", 50.9895, -114.0960], ["South Health Campus", 50.8825, -113.9520]],
      landmark: [["Chinook Centre", 50.9985, -114.0735], ["Scotiabank Saddledome", 51.0374, -114.0519, "Saddledome"], ["Calgary International Airport", 51.1310, -114.0105, "YYC", "卡尔加里机场"]],
    }),
  },
  {
    id: "ca-qc-montreal", timeZone: eastern, centre: { name: "Gare Centrale", at: [45.4998, -73.5664] }, written: ["Montréal", "Montreal"], box: [45.40, -73.98, 45.71, -73.47],
    places: placesOf({
      area: [["Downtown", 45.5019, -73.5674, "Centre-ville", "市中心"], ["Old Montreal", 45.5053, -73.5540, "Vieux-Montréal", "老城"], ["The Plateau", 45.5230, -73.5800, "Plateau-Mont-Royal", "Le Plateau"], ["Mile End", 45.5240, -73.5980], ["Griffintown", 45.4905, -73.5610], ["Outremont", 45.5170, -73.6080], ["Rosemont", 45.5450, -73.5850], ["Verdun", 45.4580, -73.5690], ["Villeray", 45.5430, -73.6180], ["Little Italy", 45.5350, -73.6130, "Petite Italie"], ["Côte-des-Neiges", 45.4960, -73.6240, "CDN"], ["Notre-Dame-de-Grâce", 45.4740, -73.6180, "NDG"], ["Hochelaga", 45.5430, -73.5440], ["Westmount", 45.4830, -73.5960], ["Saint-Henri", 45.4790, -73.5850], ["Ahuntsic", 45.5530, -73.6600], ["Saint-Laurent", 45.5070, -73.6790], ["Lachine", 45.4380, -73.6820], ["Chinatown", 45.5076, -73.5600, "Quartier chinois", "唐人街"]],
      station: [["Berri–UQAM", 45.5152, -73.5612, "Berri-UQAM"], ["Lionel-Groulx", 45.4828, -73.5797], ["Jean-Talon", 45.5390, -73.6142], ["Snowdon", 45.4853, -73.6280], ["Côte-Vertu", 45.5145, -73.6830], ["Angrignon", 45.4462, -73.6035], ["Honoré-Beaugrand", 45.5967, -73.5357]],
      campus: [["McGill University", 45.5048, -73.5772, "McGill", "麦吉尔大学"], ["Concordia University", 45.4971, -73.5789, "Concordia", "康考迪亚大学"], ["Université de Montréal", 45.5040, -73.6140, "UdeM", "University of Montreal", "蒙特利尔大学"], ["UQAM", 45.5135, -73.5600, "Université du Québec à Montréal"], ["ÉTS", 45.4946, -73.5626, "École de technologie supérieure"], ["HEC Montréal", 45.5035, -73.6205, "HEC"]],
      work: [["CHUM", 45.5110, -73.5565], ["MUHC Glen Site", 45.4735, -73.6010, "Glen Hospital", "MUHC"], ["Sainte-Justine Hospital", 45.5030, -73.6240, "CHU Sainte-Justine"], ["Place Ville Marie", 45.5013, -73.5690]],
      landmark: [["Mount Royal Park", 45.5048, -73.5874, "Parc du Mont-Royal"], ["Olympic Stadium", 45.5580, -73.5515, "Stade olympique"], ["Jean-Talon Market", 45.5362, -73.6148], ["Montréal–Trudeau Airport", 45.4577, -73.7497, "Trudeau Airport", "YUL", "蒙特利尔机场"]],
    }),
  },
  {
    id: "us-nc-charlotte", timeZone: "America/New_York", centre: { name: "Independence Square", at: [35.2272, -80.8431] }, written: ["Charlotte"], box: [35.00, -81.06, 35.42, -80.62],
    places: placesOf({
      area: [["Uptown", 35.2271, -80.8431, "Uptown Charlotte", "Downtown", "市中心"], ["South End", 35.2120, -80.8590], ["Dilworth", 35.2060, -80.8490], ["NoDa", 35.2470, -80.8080, "North Davidson"], ["Plaza Midwood", 35.2210, -80.8110], ["Elizabeth", 35.2150, -80.8200], ["Myers Park", 35.1925, -80.8331], ["SouthPark", 35.1520, -80.8290, "South Park"], ["Ballantyne", 35.0550, -80.8480], ["University City", 35.3080, -80.7330], ["Steele Creek", 35.1130, -80.9650], ["Wesley Heights", 35.2310, -80.8640], ["Cotswold", 35.1754, -80.8004], ["Matthews", 35.1168, -80.7237], ["Pineville", 35.0832, -80.8923], ["Huntersville", 35.4107, -80.8429]],
      station: [["Charlotte Transportation Center", 35.2251, -80.8408], ["New Bern Station", 35.2001, -80.8680], ["36th Street Station", 35.2479, -80.8040], ["JW Clay Boulevard Station", 35.3115, -80.7415]],
      campus: [["UNC Charlotte", 35.3071, -80.7352, "UNCC", "University of North Carolina at Charlotte"], ["Johnson C. Smith University", 35.2430, -80.8570], ["Queens University of Charlotte", 35.1890, -80.8310, "Queens University"], ["Central Piedmont Community College", 35.2180, -80.8310, "CPCC"]],
      work: [["Carolinas Medical Center", 35.2040, -80.8390, "Atrium Health"], ["Presbyterian Medical Center", 35.2130, -80.8240, "Novant Health"], ["Bank of America Corporate Center", 35.2275, -80.8420]],
      landmark: [["Charlotte Douglas International Airport", 35.2140, -80.9431, "Charlotte Airport", "CLT", "夏洛特机场"], ["Bank of America Stadium", 35.2258, -80.8528], ["Spectrum Center", 35.2251, -80.8392], ["Freedom Park", 35.1920, -80.8430]],
    }),
  },
  {
    id: "us-tx-austin", timeZone: central, centre: { name: "Texas State Capitol", at: [30.2747, -97.7404] }, written: ["Austin"], box: [30.09, -97.96, 30.52, -97.56],
    places: placesOf({
      area: [["Downtown", 30.2680, -97.7430, "Downtown Austin", "市中心"], ["East Austin", 30.2650, -97.7150], ["South Congress", 30.2480, -97.7500, "SoCo"], ["Zilker", 30.2560, -97.7690], ["Hyde Park", 30.3050, -97.7290], ["Mueller", 30.2980, -97.7050], ["Clarksville", 30.2810, -97.7580], ["Barton Hills", 30.2520, -97.7810], ["Bouldin Creek", 30.2530, -97.7560], ["Travis Heights", 30.2430, -97.7420], ["Crestview", 30.3430, -97.7270], ["Allandale", 30.3400, -97.7470], ["West Campus", 30.2880, -97.7470], ["Tarrytown", 30.2980, -97.7740], ["The Domain", 30.4020, -97.7250, "Domain"], ["Rainey Street", 30.2580, -97.7390], ["Pflugerville", 30.4394, -97.6200], ["Cedar Park", 30.5052, -97.8203], ["Round Rock", 30.5083, -97.6789]],
      station: [["Downtown Station", 30.2650, -97.7390], ["MLK Jr. Station", 30.2800, -97.7095], ["Crestview Station", 30.3383, -97.7190]],
      campus: [["University of Texas at Austin", 30.2849, -97.7341, "UT Austin", "University of Texas", "得克萨斯大学"], ["St. Edward’s University", 30.2290, -97.7550, "St. Edward's University", "St Edwards"], ["Huston–Tillotson University", 30.2655, -97.7220, "Huston-Tillotson"], ["Austin Community College Highland", 30.3270, -97.7150, "Austin Community College"]],
      work: [["Dell Seton Medical Center", 30.2760, -97.7340], ["St. David’s Medical Center", 30.2900, -97.7260, "St. David's Medical Center"], ["Gigafactory Texas", 30.2217, -97.6170, "Tesla", "特斯拉"]],
      landmark: [["Austin–Bergstrom International Airport", 30.1945, -97.6699, "Austin Airport", "AUS", "奥斯汀机场"], ["Zilker Park", 30.2670, -97.7730], ["Barton Springs", 30.2640, -97.7710], ["Q2 Stadium", 30.3880, -97.7195]],
    }),
  },
  {
    id: "us-tn-nashville", timeZone: central, centre: { name: "Tennessee State Capitol", at: [36.1658, -86.7842] }, written: ["Nashville"], box: [35.96, -87.06, 36.41, -86.51],
    places: placesOf({
      area: [["Downtown", 36.1627, -86.7816, "Downtown Nashville", "市中心"], ["The Gulch", 36.1520, -86.7890, "Gulch"], ["East Nashville", 36.1800, -86.7480], ["Germantown", 36.1780, -86.7900], ["Midtown", 36.1500, -86.8000], ["Music Row", 36.1500, -86.7920], ["12 South", 36.1220, -86.7900, "12South"], ["Hillsboro Village", 36.1350, -86.8000], ["Sylvan Park", 36.1440, -86.8420], ["Green Hills", 36.1060, -86.8160], ["Berry Hill", 36.1190, -86.7690], ["Wedgewood-Houston", 36.1400, -86.7700], ["The Nations", 36.1610, -86.8470], ["Donelson", 36.1660, -86.6690], ["Antioch", 36.0600, -86.6720], ["Bellevue", 36.0740, -86.9370], ["Madison", 36.2590, -86.7130], ["Hermitage", 36.1960, -86.6200], ["Inglewood", 36.2110, -86.7260]],
      station: [["Riverfront Station", 36.1622, -86.7740], ["Donelson Station", 36.1670, -86.6666]],
      campus: [["Vanderbilt University", 36.1447, -86.8027, "Vanderbilt", "范德堡大学", "范德比尔特大学"], ["Belmont University", 36.1330, -86.7940, "Belmont"], ["Tennessee State University", 36.1670, -86.8320, "TSU"], ["Fisk University", 36.1680, -86.8050], ["Lipscomb University", 36.1050, -86.7990]],
      work: [["Vanderbilt University Medical Center", 36.1417, -86.8020, "VUMC"], ["Centennial Medical Center", 36.1530, -86.8090]],
      landmark: [["Nashville International Airport", 36.1245, -86.6782, "Nashville Airport", "BNA", "纳什维尔机场"], ["Nissan Stadium", 36.1664, -86.7713], ["Bridgestone Arena", 36.1592, -86.7785], ["Centennial Park", 36.1490, -86.8120], ["Ryman Auditorium", 36.1613, -86.7785]],
    }),
  },
];

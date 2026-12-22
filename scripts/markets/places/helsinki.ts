/** Places people name in the Helsinki region, with Swedish, English and well-known Chinese names. Stations have the coordinates of HSL's timetable. */
import type { Rows } from "../markets";

const rows: Rows = {
  area: [
    ["Kallio", 60.1842, 24.9497, "Berghäll"], ["Punavuori", 60.1610, 24.9370, "Rödbergen"], ["Töölö", 60.1790, 24.9220, "Tölö", "Toolo"], ["Kruununhaka", 60.1725, 24.9565, "Kronohagen"], ["Ullanlinna", 60.1580, 24.9490, "Ulrikasborg"], ["Eira", 60.1560, 24.9390],
    ["Jätkäsaari", 60.1560, 24.9150, "Busholmen", "West Harbour"], ["Kruunuvuorenranta", 60.1660, 25.0230, "Kronbergsstranden"], ["Laajasalo", 60.1720, 25.0480, "Degerö"], ["Munkkiniemi", 60.1980, 24.8760, "Munksnäs"], ["Meilahti", 60.1900, 24.8990, "Mejlans"], ["Vallila", 60.1950, 24.9560, "Vallgård"], ["Arabianranta", 60.2060, 24.9770, "Arabia"],
    ["Viikki", 60.2270, 25.0150, "Vik"], ["Haaga", 60.2220, 24.8960, "Haga"], ["Maunula", 60.2320, 24.9310, "Månsas"], ["Roihuvuori", 60.1950, 25.0530, "Kasberget"], ["Östersundom", 60.2540, 25.1830], ["Otaniemi", 60.1845, 24.8280, "Otnäs"], ["Olari", 60.1760, 24.7420, "Olars"], ["Tuusula", 60.4030, 25.0290, "Tusby", "Hyrylä"], ["Nikkilä", 60.3770, 25.2650, "Nickby", "Sipoo", "Sibbo"], ["Nurmijärvi", 60.4640, 24.8070, "Klaukkala"],
  ],
  station: [
    ["Helsinki Central", 60.1723, 24.9410, "Helsingin päärautatieasema", "Rautatientori", "Railway Square", "Helsingfors", "赫尔辛基中央车站"], ["Kamppi", 60.1688, 24.9312, "Kampen"], ["Hakaniemi", 60.1805, 24.9502, "Hagnäs"], ["Sörnäinen", 60.1871, 24.9597, "Sörnäs"], ["Kalasatama", 60.1875, 24.9771, "Fiskehamnen", "Redi"], ["Kulosaari", 60.1888, 25.0082, "Brändö"], ["Herttoniemi", 60.1948, 25.0307, "Hertonäs"], ["Siilitie", 60.2057, 25.0446], ["Itäkeskus", 60.2101, 25.0777, "Östra centrum", "Itis"], ["Puotila", 60.2147, 25.0931], ["Vuosaari", 60.2072, 25.1431, "Nordsjö"], ["Myllypuro", 60.2250, 25.0758, "Kvarnbäcken"], ["Kontula", 60.2360, 25.0837, "Gårdsbacka"], ["Mellunmäki", 60.2389, 25.1102, "Mellungsbacka"],
    ["Ruoholahti", 60.1632, 24.9156, "Gräsviken"], ["Lauttasaari", 60.1594, 24.8785, "Drumsö"], ["Keilaniemi", 60.1754, 24.8293, "Kägeludden"], ["Tapiola", 60.1749, 24.8034, "Hagalund"], ["Niittykumpu", 60.1705, 24.7633, "Ängskulla"], ["Matinkylä", 60.1598, 24.7395, "Mattby", "Iso Omena"], ["Espoonlahti", 60.1501, 24.6533, "Esboviken"], ["Kivenlahti", 60.1552, 24.6376, "Stensvik"],
    ["Pasila", 60.1995, 24.9330, "Böle", "Tripla"], ["Käpylä", 60.2203, 24.9470, "Kottby"], ["Oulunkylä", 60.2281, 24.9665, "Åggelby"], ["Malmi", 60.2510, 25.0108, "Malm"], ["Puistola", 60.2760, 25.0367, "Parkstad"], ["Huopalahti", 60.2183, 24.8935, "Hoplax"], ["Pitäjänmäki", 60.2232, 24.8606, "Sockenbacka"], ["Kannelmäki", 60.2396, 24.8771, "Gamlas"],
    ["Leppävaara", 60.2194, 24.8132, "Alberga", "Sello"], ["Espoo Central", 60.2051, 24.6564, "Espoon keskus", "Espoo", "Esbo", "埃斯波"], ["Kauklahti", 60.1894, 24.6004, "Köklax"], ["Kauniainen", 60.2118, 24.7297, "Grankulla"], ["Kirkkonummi", 60.1196, 24.4389, "Kyrkslätt"], ["Masala", 60.1585, 24.5391, "Masaby"],
    ["Tikkurila", 60.2925, 25.0445, "Dickursby", "Vantaa", "Vanda", "万塔"], ["Myyrmäki", 60.2619, 24.8548, "Myrbacka"], ["Martinlaakso", 60.2779, 24.8528, "Mårtensdal"], ["Kivistö", 60.3145, 24.8469], ["Aviapolis", 60.3043, 24.9564, "Jumbo"], ["Koivukylä", 60.3236, 25.0600, "Björkby"], ["Korso", 60.3507, 25.0781], ["Kerava", 60.4046, 25.1063, "Kervo"], ["Järvenpää", 60.4737, 25.0908, "Träskända"], ["Hyvinkää", 60.6313, 24.8578, "Hyvinge"],
  ],
  campus: [
    ["Aalto University", 60.1866, 24.8277, "Aalto-yliopisto", "Aalto", "TKK", "阿尔托大学"], ["University of Helsinki", 60.1695, 24.9490, "Helsingin yliopisto", "Helsingfors universitet", "City Centre Campus", "赫尔辛基大学"], ["Kumpula Campus", 60.2043, 24.9625, "Kumpula"], ["Viikki Campus", 60.2260, 25.0180], ["Meilahti Campus", 60.1895, 24.9080], ["Hanken School of Economics", 60.1713, 24.9237, "Hanken"],
    ["Metropolia Myllypuro", 60.2236, 25.0780, "Metropolia"], ["Haaga-Helia Pasila", 60.2015, 24.9340, "Haaga-Helia"], ["Arcada", 60.2029, 24.9676, "Arcada University of Applied Sciences"], ["Uniarts Helsinki", 60.1868, 24.9680, "Taideyliopisto", "Sibelius Academy"],
  ],
  work: [
    ["Nokia headquarters", 60.2228, 24.7560, "Nokia", "Karaportti", "诺基亚总部"], ["KONE and Fortum, Keilaniemi", 60.1750, 24.8260, "KONE", "Fortum", "Neste"], ["Meilahti Hospital", 60.1890, 24.9070, "HUS", "Meilahden sairaala", "Tornisairaala", "New Children's Hospital"], ["Jorvi Hospital", 60.2210, 24.6900, "Jorvin sairaala"], ["Peijas Hospital", 60.3330, 25.0610, "Peijaksen sairaala"], ["Ilmala", 60.2076, 24.9212, "Yle", "MTV"], ["Supercell and Wood City", 60.1610, 24.9040, "Supercell"], ["Vallila business district", 60.1975, 24.9530, "OP", "Nordea"], ["Vantaa airport business park", 60.3090, 24.9690, "Finnair"],
  ],
  landmark: [
    ["Helsinki Airport", 60.3158, 24.9687, "Helsinki-Vantaa", "Lentoasema", "HEL", "赫尔辛基机场"], ["West Harbour Terminal 2", 60.1500, 24.9140, "Länsiterminaali", "Länsisatama"], ["Oodi Library", 60.1740, 24.9380, "Keskustakirjasto Oodi"], ["Market Square", 60.1677, 24.9525, "Kauppatori"], ["Olympic Stadium", 60.1870, 24.9270, "Olympiastadion"], ["Nuuksio National Park", 60.2930, 24.5580, "Nuuksio", "Noux"],
  ],
};
export default rows;

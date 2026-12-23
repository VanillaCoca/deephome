/** Places people name in and around Uppsala, checked against the stops of the same name in UL's timetable. */
import type { Rows } from "../markets";

const rows: Rows = {
  area: [
    ["Luthagen", 59.8640, 17.6170], ["Fålhagen", 59.8590, 17.6560, "Falhagen"], ["Kvarngärdet", 59.8690, 17.6530], ["Svartbäcken", 59.8700, 17.6320], ["Kungsängen", 59.8510, 17.6500], ["Industristaden", 59.8480, 17.6520], ["Rosendal", 59.8390, 17.6330], ["Kåbo", 59.8480, 17.6230], ["Eriksberg", 59.8410, 17.6060], ["Ekeby", 59.8520, 17.6060], ["Flogsta", 59.8500, 17.5860], ["Stenhagen", 59.8510, 17.5570], ["Norby", 59.8290, 17.6150],
    ["Gottsunda", 59.8080, 17.6270], ["Valsätra", 59.8130, 17.6190], ["Sunnersta", 59.7920, 17.6560], ["Ultuna", 59.8160, 17.6600], ["Ulleråker", 59.8330, 17.6480], ["Polacksbacken", 59.8390, 17.6480], ["Boländerna", 59.8500, 17.6730], ["Fyrislund", 59.8580, 17.6880], ["Årsta", 59.8640, 17.6870], ["Salabacke", 59.8640, 17.6700], ["Gränby", 59.8760, 17.6680, "Granby"], ["Löten", 59.8800, 17.6500], ["Nyby", 59.8860, 17.6560], ["Gamla Uppsala", 59.8980, 17.6330, "Old Uppsala"], ["Tuna backar", 59.8730, 17.6170], ["Librobäck", 59.8700, 17.5990], ["Sävja", 59.8130, 17.7050], ["Nåntuna", 59.8100, 17.6780], ["Bergsbrunna", 59.8150, 17.7170], ["Danmark", 59.8350, 17.7400],
    ["Storvreta", 59.9590, 17.7030], ["Björklinge", 60.0310, 17.5520], ["Vattholma", 60.0190, 17.7300], ["Bälinge", 59.9440, 17.5340], ["Vänge", 59.8640, 17.4210], ["Almunge", 59.8820, 18.0570], ["Skyttorp", 60.0840, 17.7440], ["Alsike", 59.7560, 17.7680], ["Sigtuna", 59.6170, 17.7230], ["Östhammar", 60.2590, 18.3710], ["Heby", 59.9390, 16.8640],
  ],
  station: [
    ["Uppsala C", 59.8585, 17.6460, "Uppsala Central Station", "Resecentrum", "乌普萨拉中央车站"], ["Stockholm Central", 59.3303, 18.0590, "Stockholm", "Stockholms central", "斯德哥尔摩中央车站"], ["Knivsta", 59.7264, 17.7867], ["Enköping", 59.6420, 17.0830, "Enkoping"], ["Tierp", 60.3440, 17.5140], ["Märsta", 59.6275, 17.8611, "Marsta"], ["Örbyhus", 60.2260, 17.7010], ["Morgongåva", 59.9330, 16.9620], ["Bålsta", 59.5679, 17.5356],
  ],
  campus: [
    ["Uppsala University", 59.8580, 17.6290, "Uppsala universitet", "University Main Building", "UU", "乌普萨拉大学"], ["Ångström Laboratory", 59.8395, 17.6470, "Ångströmlaboratoriet", "Angstrom"], ["Biomedical Centre", 59.8420, 17.6350, "BMC", "Biomedicinskt centrum"], ["Ekonomikum", 59.8580, 17.6190], ["Blåsenhus", 59.8500, 17.6190, "Campus Blåsenhus"], ["Swedish University of Agricultural Sciences", 59.8160, 17.6610, "SLU", "Sveriges lantbruksuniversitet", "瑞典农业大学"], ["Evolutionary Biology Centre", 59.8520, 17.6300, "EBC"],
  ],
  work: [
    ["Uppsala University Hospital", 59.8480, 17.6420, "Akademiska sjukhuset", "Akademiska", "乌普萨拉大学医院"], ["Uppsala Science Park", 59.8430, 17.6400], ["Cytiva and Boländerna", 59.8480, 17.6810, "Cytiva", "GE Healthcare"], ["Thermo Fisher, Phadia", 59.8540, 17.6860, "Thermo Fisher", "Phadia"], ["Gränbystaden", 59.8780, 17.6750, "Gränby Centrum"], ["Swedish Food Agency", 59.8530, 17.6530, "Livsmedelsverket"], ["Swedish Medical Products Agency", 59.8450, 17.6430, "Läkemedelsverket"],
  ],
  landmark: [["Uppsala Cathedral", 59.8581, 17.6336, "Uppsala domkyrka", "Domkyrkan"], ["Uppsala Castle", 59.8533, 17.6350, "Uppsala slott"], ["Fyrishov", 59.8710, 17.6220], ["Arlanda Airport", 59.6498, 17.9290, "Arlanda", "ARN", "阿兰达机场"]],
};
export default rows;

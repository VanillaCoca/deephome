/**
 * Places people name in and around Stockholm. Stations have the coordinates of the published timetable. Campuses,
 * workplaces and hospitals were checked against Overture Maps.
 */
import type { Rows } from "../markets";

const rows: Rows = {
  area: [
    ["Södermalm", 59.3150, 18.0710, "Söder", "Sodermalm", "南城岛"], ["Kungsholmen", 59.3320, 18.0312], ["Vasastan", 59.3428, 18.0487, "Vasastaden"], ["Östermalm", 59.3380, 18.0850, "Ostermalm"],
    ["Norrmalm", 59.3356, 18.0630, "City", "downtown", "city centre"], ["Gamla stan", 59.3233, 18.0672, "Old Town", "老城"], ["Djurgården", 59.3252, 18.0971, "Djurgarden"], ["Hagastaden", 59.3465, 18.0330],
    ["Hammarby Sjöstad", 59.3042, 18.0959, "Hammarby Sjostad"], ["Norra Djurgårdsstaden", 59.3560, 18.0930, "Stockholm Royal Seaport", "Hjorthagen"], ["Årsta", 59.2982, 18.0480, "Arsta"], ["Bromma", 59.3383, 17.9396],
    ["Nacka Forum", 59.3101, 18.1648, "Nacka"], ["Sickla", 59.3069, 18.1210], ["Tyresö centrum", 59.2440, 18.2285, "Tyreso"], ["Haninge centrum", 59.1682, 18.1370, "Haninge", "Handen"], ["Barkarbystaden", 59.4140, 17.8650, "Barkarby"],
    ["Täby centrum", 59.4443, 18.0716, "Taby"], ["Djursholm", 59.3990, 18.0830], ["Lidingö centrum", 59.3660, 18.1340, "Lidingo"], ["Vallentuna", 59.5338, 18.0798], ["Åkersberga", 59.4790, 18.2998, "Akersberga", "Österåker"],
    ["Gustavsberg", 59.3262, 18.3895, "Värmdö"], ["Norrtälje", 59.7580, 18.7040, "Norrtalje"], ["Sigtuna", 59.6170, 17.7230], ["Enskede", 59.2836, 18.0709], ["Hägersten", 59.2983, 17.9973, "Hagersten"], ["Kungens kurva", 59.2690, 17.9160], ["Hässelby", 59.3671, 17.8443, "Hasselby"],
  ],
  station: [
    ["Slussen", 59.3195, 18.0716], ["Medborgarplatsen", 59.3149, 18.0734], ["Skanstull", 59.3085, 18.0761], ["Mariatorget", 59.3168, 18.0620], ["Zinkensdamm", 59.3179, 18.0496], ["Hornstull", 59.3160, 18.0354], ["Stockholms södra", 59.3136, 18.0619, "Stockholm South"],
    ["Hötorget", 59.3356, 18.0630, "Hotorget"], ["Rådmansgatan", 59.3409, 18.0579], ["Odenplan", 59.3428, 18.0487], ["S:t Eriksplan", 59.3403, 18.0374, "Sankt Eriksplan"], ["Fridhemsplan", 59.3330, 18.0312], ["Rådhuset", 59.3299, 18.0450], ["Kungsträdgården", 59.3309, 18.0736],
    ["Östermalmstorg", 59.3350, 18.0764], ["Stureplan", 59.3363, 18.0735], ["Stadion", 59.3408, 18.0819], ["Karlaplan", 59.3390, 18.0920], ["Gärdet", 59.3452, 18.0990, "Gardet"], ["Ropsten", 59.3575, 18.1027], ["Tekniska högskolan", 59.3465, 18.0693, "Stockholms östra", "Östra station"],
    ["Gullmarsplan", 59.2992, 18.0810], ["Skärmarbrink", 59.2953, 18.0904], ["Hammarbyhöjden", 59.2947, 18.1046], ["Björkhagen", 59.2917, 18.1153], ["Bagarmossen", 59.2763, 18.1312], ["Skarpnäck", 59.2670, 18.1336], ["Farsta", 59.2435, 18.0937], ["Farsta strand", 59.2355, 18.1012], ["Högdalen", 59.2638, 18.0430], ["Hagsätra", 59.2622, 18.0132],
    ["Liljeholmen", 59.3107, 18.0230], ["Telefonplan", 59.2983, 17.9973], ["Fruängen", 59.2864, 17.9649], ["Bredäng", 59.2948, 17.9360], ["Skärholmen", 59.2770, 17.9070, "Skarholmen"], ["Fittja", 59.2474, 17.8610], ["Alby", 59.2395, 17.8454], ["Hallunda", 59.2433, 17.8253], ["Norsborg", 59.2438, 17.8150],
    ["Kristineberg", 59.3327, 18.0031], ["Alvik", 59.3335, 17.9813], ["Brommaplan", 59.3383, 17.9396], ["Vällingby", 59.3632, 17.8721, "Vallingby"], ["Spånga", 59.3838, 17.8977, "Spanga"], ["Tensta", 59.3941, 17.9025], ["Rinkeby", 59.3882, 17.9281], ["Akalla", 59.4138, 17.9174], ["Husby", 59.4097, 17.9269],
    ["Solna centrum", 59.3595, 17.9978, "Solna"], ["Solna station", 59.3665, 18.0096], ["Huvudsta", 59.3497, 17.9869], ["Sundbyberg", 59.3609, 17.9712, "Sundbybergs centrum"], ["Hallonbergen", 59.3744, 17.9692], ["Bergshamra", 59.3807, 18.0375], ["Mörby centrum", 59.3983, 18.0367, "Danderyd"],
    ["Årstaberg", 59.2997, 18.0283], ["Älvsjö", 59.2785, 18.0105, "Alvsjo"], ["Huddinge", 59.2358, 17.9780], ["Tumba", 59.1996, 17.8371, "Botkyrka"], ["Tullinge", 59.2054, 17.9038], ["Rönninge", 59.1936, 17.7515, "Salem"], ["Södertälje centrum", 59.1921, 17.6273, "Södertälje", "Sodertalje", "南泰利耶"], ["Södertälje syd", 59.1624, 17.6436],
    ["Västerhaninge", 59.1229, 18.1029], ["Nynäshamn", 58.9010, 17.9509, "Nynashamn"], ["Helenelund", 59.4094, 17.9620], ["Sollentuna", 59.4280, 17.9488, "Tureberg"], ["Rotebro", 59.4766, 17.9141], ["Upplands Väsby", 59.5216, 17.8995, "Upplands Vasby"], ["Märsta", 59.6275, 17.8611, "Marsta"],
    ["Jakobsberg", 59.4237, 17.8330, "Järfälla", "Jarfalla"], ["Kungsängen", 59.4780, 17.7529], ["Bålsta", 59.5679, 17.5356], ["Uppsala C", 59.8585, 17.6486, "Uppsala", "Uppsala Central", "乌普萨拉"],
  ],
  campus: [
    ["KTH", 59.3498, 18.0707, "KTH Royal Institute of Technology", "Royal Institute of Technology", "Kungliga Tekniska högskolan", "瑞典皇家理工学院", "皇家理工"], ["Stockholm University", 59.3629, 18.0593, "Stockholms universitet", "Frescati", "Universitetet", "SU", "斯德哥尔摩大学"],
    ["Karolinska Institutet", 59.3485, 18.0265, "KI", "KI Solna", "卡罗林斯卡学院"], ["Stockholm School of Economics", 59.3418, 18.0572, "Handelshögskolan", "SSE", "Handels", "斯德哥尔摩经济学院"], ["Södertörn University", 59.2190, 17.9440, "Södertörns högskola"],
    ["Flemingsberg campus", 59.2219, 17.9383, "KI Huddinge", "KTH Flemingsberg", "Flemingsberg"], ["KTH Kista", 59.4046, 17.9502, "Electrum", "DSV"], ["Konstfack", 59.2995, 17.9950, "University of Arts, Crafts and Design"], ["GIH", 59.3467, 18.0813, "Swedish School of Sport and Health Sciences"], ["Swedish Defence University", 59.3488, 18.0696, "Försvarshögskolan"],
  ],
  work: [
    ["Kista", 59.4029, 17.9427, "Kista Science City", "Ericsson", "希斯塔"], ["Arenastaden", 59.3705, 18.0030, "Mall of Scandinavia", "Telia", "SEB Arenastaden"], ["Spotify", 59.3322, 18.0669, "Regeringsgatan"], ["Klarna", 59.3371, 18.0624, "Sveavägen"], ["H&M head office", 59.3326, 18.0610, "H&M huvudkontor"],
    ["Karolinska University Hospital Solna", 59.3500, 18.0320, "Karolinska sjukhuset", "Karolinska universitetssjukhuset Solna"], ["Karolinska University Hospital Huddinge", 59.2212, 17.9360, "Huddinge sjukhus"], ["Danderyd Hospital", 59.3920, 18.0395, "Danderyds sjukhus"], ["Södersjukhuset", 59.3100, 18.0559, "SÖS", "Söder Hospital"], ["Capio S:t Göran Hospital", 59.3343, 18.0215, "S:t Görans sjukhus"], ["Södertälje Hospital", 59.1983, 17.6313, "Södertälje sjukhus"],
    ["Scania", 59.1700, 17.6400, "Scania Södertälje"], ["AstraZeneca", 59.1808, 17.6749, "AstraZeneca Gärtuna"], ["Atlas Copco", 59.3042, 18.1187], ["ICA head office", 59.3587, 17.9806, "Solna strand", "Solna Business Park"], ["SVT and Sveriges Radio", 59.3368, 18.1028, "SVT", "Sveriges Radio", "TV-huset"], ["Saab Järfälla", 59.4116, 17.8361], ["Stockholmsmässan", 59.2774, 18.0151, "Stockholm fair", "Älvsjömässan"],
  ],
  landmark: [
    ["Arlanda Airport", 59.6498, 17.9290, "Arlanda", "ARN", "阿兰达机场"], ["Bromma Airport", 59.3557, 17.9467, "Bromma flygplats"], ["Avicii Arena", 59.2935, 18.0832, "Globen", "Ericsson Globe"], ["Strawberry Arena", 59.3727, 18.0004, "Friends Arena"], ["Stockholm City Hall", 59.3275, 18.0543, "Stadshuset"], ["Skansen", 59.3240, 18.1006], ["Royal Palace", 59.3268, 18.0717, "Kungliga slottet"],
  ],
};
export default rows;

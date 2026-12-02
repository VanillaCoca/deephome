import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Header, Footer } from "@/components/discovery/SiteChrome";
import propertyPhotos from "@/src/catalog/photo-credits.json";
export const metadata = { title: "Data and photography" };
const photos = [
  { title:"Cabbagetown houses", file:"Cabbagetown_houses.jpg", creator:"Jay Woodworth", licence:"by/2.0" },
  { title:"Toronto Skyline from Toronto Islands October 27 2024", file:"Toronto_Skyline_from_Toronto_Islands_October_27_2024.jpg", creator:"apasciuto", licence:"by/2.0" },
  { title:"Vancouver city skyline", file:"Vancouver_city_skyline.jpg", creator:"AЯMEN", licence:"by/2.0" },
  { title:"Edmonton Downtown Skyline daytime", file:"Edmonton_Downtown_Skyline_daytime.jpg", creator:"Darren Kirby", licence:"by-sa/3.0" },
  { title:"Winnipeg skyline", file:"Winnipegskyline.jpg", creator:"Wpg guy", licence:"by/3.0" },
  { title:"Saskatoon from Broadway Bridge", file:"2024_08_25_IMG_6654.JPG", creator:"Tanbir M-05 (Tanbir Mahmud)", licence:"by-sa/4.0" },
];
export default function SourcesPage() {
  return <><Header/><main className="dh-shell dh-info"><Link className="dh-back" href="/"><ArrowLeft size={16}/>Explore properties</Link><h1>Data &amp; photography</h1>
    <section><h2>Property records</h2><p>Each property page links to its publisher and shows when the record was checked. Directory records describe buildings and unit layouts. Ask the provider about eligibility or vacancies. Published prices are in Canadian dollars.</p>
    <ul><li><a href="https://open.toronto.ca/">City of Toronto Open Data</a> and <a href="https://opendata.vancouver.ca/">City of Vancouver Open Data</a> supply housing directory records.</li>
    <li><a href="https://myhomeed.ca/edmonton-rental-search/">HomeEd in Edmonton</a> and the <a href="https://vancouver.ca/people-programs/finding-rental-housing.aspx">City of Vancouver</a> publish rental opportunities.</li>
    <li>The <a href="https://www.omhm.qc.ca/en/submit-application/available-housing">Office municipal d’habitation de Montréal</a> and <a href="https://rentals.housingtrustns.ca/searchlisting">Housing Trust of Nova Scotia</a> publish housing opportunities. Nova Scotia vacancies are checked independently and expire five days after verification.</li>
    <li>The <a href="https://www.saskatoon.ca/business-development/land-development/infill-and-tax-title">City of Saskatoon</a> and the <a href="https://www.winnipeg.ca/building-development/doing-business-city/city-property/property-sale">City of Winnipeg</a> publish municipal properties for sale.</li></ul></section>
    <section><h2>Search and location</h2><p>Search uses the city, budget, bedroom count and housing features in the published records. In Toronto and Vancouver, nearby parks and rail transit are measured within one kilometre in a straight line. Actual walking routes may be longer.</p>
    <ul><li>Toronto proximity uses <a href="https://open.toronto.ca/dataset/ttc-routes-and-schedules/">TTC routes and schedules</a> and <a href="https://open.toronto.ca/dataset/parks-and-recreation-facilities/">parks and recreation facilities</a>.</li>
    <li>Vancouver proximity uses <a href="https://opendata.vancouver.ca/explore/dataset/rapid-transit-stations/">rapid transit stations</a> and <a href="https://opendata.vancouver.ca/explore/dataset/parks/">parks</a>.</li></ul>
    <p>Contains information licensed under the <a href="https://open.toronto.ca/open-data-licence/">Open Government Licence – Toronto</a>.</p><p>Contains information licensed under the <a href="https://opendata.vancouver.ca/pages/licence/">Open Government Licence – Vancouver</a>.</p><p>Contains information licensed under the <a href="https://data.winnipeg.ca/open-data-licence">Open Government Licence – Winnipeg</a>.</p></section>
    <section><h2>Photography</h2><p>The homepage photograph shows Cabbagetown in Toronto. City navigation images show their named cities. These images have been resized and cropped for display, and the displayed versions retain the licences below.</p>
    <ul>{photos.map(photo=><li key={photo.file}><a href={`https://commons.wikimedia.org/wiki/File:${photo.file}`}>{photo.title}</a> by {photo.creator} · <a href={`https://creativecommons.org/licenses/${photo.licence}/`}>CC {photo.licence.replace("/", " ").toUpperCase()}</a></li>)}</ul>
    <p>Property cards show an exact property photograph where available. Other records use a civic address plate. The following property photographs were resized and converted to WebP. Each retains its original licence.</p>
    <ul>{propertyPhotos.map(photo=><li key={photo.propertyId}><a href={photo.sourceUrl}>{photo.file}</a> by {photo.creator} · <a href={photo.licenseUrl}>{photo.license}</a></li>)}</ul></section></main><Footer/></>;
}

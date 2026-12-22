import { Header, Footer } from "@/components/discovery/SiteChrome";
import propertyPhotos from "@/src/catalog/photo-credits.json";
import { publishers } from "@/src/catalog/search";

export const metadata = { title: "Data and sources" };
export default function SourcesPage() {
  return <><Header/><main className="dh-shell dh-page dh-prose" id="main"><h1>Data and sources</h1>
    <section><h2>Records</h2><p>Each home links to its publisher and shows when the record was checked. A home counts as available only while its publisher lists it. Directory records describe buildings and layouts, not vacancies, so ask the provider about openings and who can apply. A waiting list is always named as one.</p>
    <ul><li><a href="https://open.toronto.ca/">City of Toronto Open Data</a> and <a href="https://opendata.vancouver.ca/">City of Vancouver Open Data</a> supply the directory records.</li>
    <li><a href="https://myhomeed.ca/edmonton-rental-search/">HomeEd in Edmonton</a> and the <a href="https://vancouver.ca/people-programs/finding-rental-housing.aspx">City of Vancouver</a> publish rental opportunities.</li>
    <li>The <a href="https://www.omhm.qc.ca/en/submit-application/available-housing">Office municipal d’habitation de Montréal</a> and <a href="https://rentals.housingtrustns.ca/searchlisting">Housing Trust of Nova Scotia</a> publish housing opportunities. Nova Scotia vacancies are checked independently and expire five days after verification.</li>
    <li>The <a href="https://www.saskatoon.ca/business-development/land-development/infill-and-tax-title">City of Saskatoon</a> and the <a href="https://www.winnipeg.ca/building-development/doing-business-city/city-property/property-sale">City of Winnipeg</a> publish municipal properties for sale.</li>
    {publishers.has("City of Boston Metrolist") && <li>The City of Boston’s <a href="https://www.boston.gov/metrolist">Metrolist</a> publishes income-restricted homes across Greater Boston, with their waiting lists. The City does not endorse DeepHome.</li>}</ul></section>
    <section><h2>Search and location</h2><p>Search uses the city, budget, bedroom count and housing features in the published records. In Toronto and Vancouver, nearby parks and rail transit are measured within one kilometre in a straight line. Actual walking routes may be longer.</p>
    <ul><li>Toronto proximity uses <a href="https://open.toronto.ca/dataset/ttc-routes-and-schedules/">TTC routes and schedules</a> and <a href="https://open.toronto.ca/dataset/parks-and-recreation-facilities/">parks and recreation facilities</a>.</li>
    <li>Vancouver proximity uses <a href="https://opendata.vancouver.ca/explore/dataset/rapid-transit-stations/">rapid transit stations</a> and <a href="https://opendata.vancouver.ca/explore/dataset/parks/">parks</a>.</li></ul>
    <p>Contains information licensed under the <a href="https://open.toronto.ca/open-data-licence/">Open Government Licence – Toronto</a>.</p><p>Contains information licensed under the <a href="https://opendata.vancouver.ca/pages/licence/">Open Government Licence – Vancouver</a>.</p><p>Contains information licensed under the <a href="https://data.winnipeg.ca/open-data-licence">Open Government Licence – Winnipeg</a>.</p></section>
    <section><h2>Photographs</h2><p>A photograph appears only when it shows that exact building. Every other record is shown as text. These photographs were resized and converted to WebP, and each keeps its original licence.</p>
    <ul>{propertyPhotos.map(photo=><li key={photo.propertyId}><a href={photo.sourceUrl}>{photo.file}</a> by {photo.creator} · <a href={photo.licenseUrl}>{photo.license}</a></li>)}</ul></section></main><Footer/></>;
}

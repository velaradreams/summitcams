import HomeClient from "../components/HomeClient";
import JsonLd from "../components/JsonLd";
import { getInitialPageData } from "../lib/server-data";
import { buildPassMetadata, passJsonLd } from "../lib/seo";

export const revalidate = 60;
export const metadata = buildPassMetadata("epic");

export default async function EpicPassPage() {
  const initialData = await getInitialPageData();
  return (
    <>
      <JsonLd data={passJsonLd("epic")} />
      <HomeClient initialData={initialData} initialPass="epic" passRoute />
    </>
  );
}

import HomeClient from "../components/HomeClient";
import JsonLd from "../components/JsonLd";
import { getInitialPageData } from "../lib/server-data";
import { buildPassMetadata, passJsonLd } from "../lib/seo";

export const revalidate = 60;
export const metadata = buildPassMetadata("ikon");

export default async function IkonPassPage() {
  const initialData = await getInitialPageData();
  return (
    <>
      <JsonLd data={passJsonLd("ikon")} />
      <HomeClient initialData={initialData} initialPass="ikon" passRoute />
    </>
  );
}

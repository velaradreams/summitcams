import HomeClient from "../components/HomeClient";
import JsonLd from "../components/JsonLd";
import { getInitialPageData } from "../lib/server-data";
import { buildPassMetadata, passJsonLd } from "../lib/seo";

export const revalidate = 60;
export const metadata = buildPassMetadata("independent");

export default async function IndependentPassPage() {
  const initialData = await getInitialPageData();
  return (
    <>
      <JsonLd data={passJsonLd("independent")} />
      <HomeClient initialData={initialData} initialPass="independent" passRoute />
    </>
  );
}

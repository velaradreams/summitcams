import HomeClient from "./components/HomeClient";
import { getInitialPageData } from "./lib/server-data";

// Edge-cached for 60s with stale-while-revalidate so mobile loads the top
// snow-stake images on the very first byte with zero client spinner.
export const revalidate = 60;

export default async function HomePage() {
  const initialData = await getInitialPageData();
  return <HomeClient initialData={initialData} />;
}

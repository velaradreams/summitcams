import WhiteRoomClient from "../components/WhiteRoomClient";
import { getInitialPageData } from "../lib/server-data";

export const revalidate = 60;

export default async function WhiteRoomPage() {
  const initialData = await getInitialPageData();
  return <WhiteRoomClient initialData={initialData} />;
}

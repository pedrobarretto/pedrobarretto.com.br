import HomeClient from "@/app/home-client";
import { getAllThoughts } from "@/lib/thoughts";

// How many of the newest posts the home page shows
const HOME_POST_COUNT = 3;

export default function Home() {
  return <HomeClient posts={getAllThoughts().slice(0, HOME_POST_COUNT)} />;
}

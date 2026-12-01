import type { Metadata } from "next";
import { TunerClient } from "./tuner-client";

export const metadata: Metadata = {
  title: "Guitar tuner",
  description:
    "A precise chromatic guitar tuner that runs entirely in your browser. Nylon or steel, laptop or phone.",
  // Linked from this page only: installing from /tuner gives a full-screen
  // tuner app, while the rest of the site stays an ordinary website.
  manifest: "/tuner.webmanifest",
};

export default async function TunerPage({
  searchParams,
}: {
  searchParams: Promise<{ intro?: string }>;
}) {
  // The intro is for people who found the note icon on the home page, and the
  // client only plays it the first time on a device.
  const { intro } = await searchParams;
  return <TunerClient showIntro={intro === "1"} />;
}

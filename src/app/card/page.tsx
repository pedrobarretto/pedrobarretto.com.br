import type { Metadata } from "next";
import { CardClient } from "./card-client";

export const metadata: Metadata = {
  title: "Card",
  description: "Pedro Barretto's business card: who I am, what I'm building and how to reach me.",
};

export default function CardPage() {
  return <CardClient />;
}

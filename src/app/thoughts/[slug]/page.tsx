import type { Metadata } from "next";
import { PostPage, postMetadata, postParams } from "./post-page";

type ThoughtPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return postParams("en");
}

export async function generateMetadata({
  params,
}: ThoughtPageProps): Promise<Metadata> {
  const { slug } = await params;
  return postMetadata(slug, "en");
}

/** A post in English, the language it was written in. */
export default async function ThoughtPage({ params }: ThoughtPageProps) {
  const { slug } = await params;
  return <PostPage slug={slug} lang="en" />;
}

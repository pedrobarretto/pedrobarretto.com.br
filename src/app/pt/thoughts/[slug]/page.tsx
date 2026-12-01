import type { Metadata } from "next";
import {
  PostPage,
  postMetadata,
  postParams,
} from "@/app/thoughts/[slug]/post-page";

type ThoughtPageProps = {
  params: Promise<{ slug: string }>;
};

// Only posts with a Portuguese translation exist here.
export const dynamicParams = false;

export function generateStaticParams() {
  return postParams("pt");
}

export async function generateMetadata({
  params,
}: ThoughtPageProps): Promise<Metadata> {
  const { slug } = await params;
  return postMetadata(slug, "pt");
}

/** A post in Portuguese, from `content/thoughts/<slug>.pt.md`. */
export default async function ThoughtPagePt({ params }: ThoughtPageProps) {
  const { slug } = await params;
  return <PostPage slug={slug} lang="pt" />;
}

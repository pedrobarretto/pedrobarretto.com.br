import { cn } from "@/lib/utils";
import { markdownToHtml } from "@/lib/markdown";

type MarkdownProps = {
  content: string;
  /** Lets the narration player find the rendered paragraphs. */
  id?: string;
  className?: string;
};

/**
 * A post body as HTML. The typography comes from the `prose` class, which the
 * page that renders it provides (see app/thoughts/[slug]/prose.css).
 */
export function Markdown({ content, id, className }: MarkdownProps) {
  return (
    <div
      id={id}
      className={cn("prose", className)}
      dangerouslySetInnerHTML={{ __html: markdownToHtml(content) }}
    />
  );
}

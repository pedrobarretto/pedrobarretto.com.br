import Image from "next/image";
import type { CSSProperties } from "react";
import type { Project } from "@/lib/projects";
import { cn } from "@/lib/utils";
import "./home.css";

type ProjectCardProps = {
  project: Project;
  /**
   * Set on cards revealed by "Show all": they fade and rise in after this
   * delay. Leave undefined for cards that are there from the start.
   */
  enterDelayMs?: number;
};

/**
 * A project as a quiet card with the product's landing page rising out of its
 * bottom edge. The whole card links to the product; hovering pans the capture
 * (see `previewMode`). Styles live in home.css.
 */
export function ProjectCard({ project, enterDelayMs }: ProjectCardProps) {
  const { alternate } = project;

  return (
    <div
      className={cn(
        "proj-item",
        alternate && "proj-item-alt",
        enterDelayMs !== undefined && "proj-item-enter",
      )}
      style={
        {
          "--tint": project.tint,
          "--d": `${enterDelayMs ?? 0}ms`,
          ...(project.previewPosition && { "--pos": project.previewPosition }),
        } as CSSProperties
      }
    >
      <a
        href={project.url}
        target="_blank"
        rel="noopener noreferrer"
        className="proj"
      >
        <div className="proj-head">
          <div className="proj-name">
            <Image src={project.icon} alt="" width={22} height={22} />
            <b>{project.name}</b>
            <span className="proj-arrow" aria-hidden>
              ↗
            </span>
          </div>
          <p className="proj-desc">{project.description}</p>
        </div>
        <div className="proj-win" data-mode={project.previewMode}>
          <Image
            src={project.preview}
            alt=""
            fill
            sizes="(max-width: 520px) 84vw, 256px"
          />
        </div>
      </a>
      {alternate && (
        <a
          href={alternate.url}
          target="_blank"
          rel="noopener noreferrer"
          lang={alternate.lang}
          aria-label={alternate.label}
          title={alternate.label}
          className="proj-alt"
        >
          {alternate.short}
        </a>
      )}
    </div>
  );
}

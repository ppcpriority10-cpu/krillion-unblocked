import Link from "next/link";
import type { Story } from "@/data/stories";

/** Editorial story card — tag + read time, serif title, excerpt, read link. */
export function StoryCard({ story }: { story: Story }) {
  return (
    <Link
      href={`/stories/${story.slug}`}
      className="group flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-primary">{story.tag}</span>
        <span aria-hidden="true">·</span>
        <span>{story.readMinutes} min read</span>
      </div>
      <h3 className="mt-4 font-serif text-xl font-bold leading-snug tracking-tight text-foreground group-hover:text-primary">
        {story.title}
      </h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
        {story.excerpt}
      </p>
      <span className="mt-4 inline-flex items-center gap-1.5 border-t border-border pt-3 text-sm font-bold text-steel">
        Read the story
        <span className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true">→</span>
      </span>
    </Link>
  );
}

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { blogPosts } from "@/data/marketing";

export default function BlogPage() {
  return (
    <section className="mx-auto max-w-5xl px-4 sm:px-6 py-16 space-y-10">
      <div className="space-y-3">
        <div className="eyebrow">Engineering & Design Blog</div>
        <h1 className="headline text-4xl sm:text-5xl">Notes from LostGit Studio</h1>
      </div>

      <div className="space-y-4">
        {blogPosts.map((post) => (
          <Link
            key={post.slug}
            href={`/blog/${post.slug}`}
            className="block rounded-2xl border border-border bg-card p-6 hover:border-foreground/25 transition-colors space-y-2.5"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline" className="text-[10px] font-mono">{post.tag}</Badge>
              <span>{post.date}</span>
              <span>·</span>
              <span>{post.readTime}</span>
            </div>
            <h2 className="text-xl font-semibold tracking-tight">{post.title}</h2>
            <p className="text-sm text-muted-foreground">{post.excerpt}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bookmark, Heart, MessageSquare, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, Input, Label, Skeleton, Textarea } from "@/components/ui/primitives";
import { formatRelativeDate } from "@/lib/utils";

interface DiscussionItem {
  id: string;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  viewCount: number;
  createdAt: string;
  author: { username: string; name: string | null };
  problem: { number: number; slug: string; title: string } | null;
  commentCount: number;
  likeCount: number;
  likedByMe: boolean;
  bookmarkedByMe: boolean;
}

export default function DiscussPage() {
  const [discussions, setDiscussions] = useState<DiscussionItem[]>([]);
  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ title: "", content: "", tags: "" });
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (tagFilter.trim()) params.set("tag", tagFilter.trim());
    if (bookmarkedOnly) params.set("bookmarked", "true");
    const res = await fetch(`/api/discussions?${params.toString()}`);
    const data = await res.json();
    setDiscussions(data.discussions || []);
    setLoading(false);
  }, [search, tagFilter, bookmarkedOnly]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const tags = form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 5);
      const res = await fetch("/api/discussions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          content: form.content,
          tags,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Sign in required to create a post");
        return;
      }
      toast.success("Discussion posted!");
      setForm({ title: "", content: "", tags: "" });
      setShowCreate(false);
      load();
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleLike(id: string) {
    const res = await fetch(`/api/discussions/${id}/like`, { method: "POST" });
    if (!res.ok) {
      toast.error("Please sign in to like posts");
      return;
    }
    load();
  }

  async function toggleBookmark(id: string) {
    const res = await fetch(`/api/discussions/${id}/bookmark`, { method: "POST" });
    if (!res.ok) {
      toast.error("Please sign in to bookmark posts");
      return;
    }
    load();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Community Discussions</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ask questions, share interview insights, and discuss optimal algorithms.
          </p>
        </div>
        <Button onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" /> New Post
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search discussions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Input
            placeholder="Filter by tag..."
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="w-40"
          />
          <Button
            variant={bookmarkedOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setBookmarkedOnly((v) => !v)}
          >
            <Bookmark className="h-3.5 w-3.5" /> Saved
          </Button>
        </CardContent>
      </Card>

      {loading ? (
        <Skeleton className="h-48 w-full" />
      ) : discussions.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No discussions found. Start a new thread to kick things off!
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {discussions.map((d) => (
            <Card key={d.id} className="hover:border-primary/40 transition-colors">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {d.isPinned && <Badge>Pinned</Badge>}
                      {d.problem && (
                        <Link href={`/problems/${d.problem.slug}`}>
                          <Badge variant="outline">
                            #{d.problem.number} {d.problem.title}
                          </Badge>
                        </Link>
                      )}
                    </div>
                    <Link
                      href={`/discuss/${d.id}`}
                      className="block text-lg font-semibold hover:text-primary"
                    >
                      {d.title}
                    </Link>
                    <p className="text-sm text-muted-foreground line-clamp-2">{d.content}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-muted-foreground">
                      <span>by @{d.author.username}</span>
                      <span>· {formatRelativeDate(d.createdAt)}</span>
                      {d.tags.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTagFilter(t)}
                          className="cursor-pointer"
                        >
                          <Badge variant="secondary" className="text-[11px]">#{t}</Badge>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => toggleLike(d.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 cursor-pointer ${
                        d.likedByMe
                          ? "border-rose-500/40 bg-rose-500/10 text-rose-400"
                          : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <Heart className="h-3.5 w-3.5" /> {d.likeCount}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmark(d.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 cursor-pointer ${
                        d.bookmarkedByMe
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:text-foreground"
                      }`}
                      aria-label="Bookmark discussion"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                    </button>
                    <Link
                      href={`/discuss/${d.id}`}
                      className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> {d.commentCount}
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <Card className="w-full max-w-xl">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold">New Discussion Post</h2>
                <Button variant="ghost" size="icon" onClick={() => setShowCreate(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="post-title">Title</Label>
                  <Input
                    id="post-title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. When to use sliding window vs two pointers?"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="post-content">Content (Markdown supported)</Label>
                  <Textarea
                    id="post-content"
                    value={form.content}
                    onChange={(e) => setForm({ ...form, content: e.target.value })}
                    className="min-h-[160px]"
                    placeholder="Share your question, intuition, or approach..."
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="post-tags">Tags (comma-separated)</Label>
                  <Input
                    id="post-tags"
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                    placeholder="algorithms, interview, dynamic-programming"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? "Posting..." : "Publish Post"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

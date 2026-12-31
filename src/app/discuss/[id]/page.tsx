"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Bookmark, Flag, Heart, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, Skeleton, Textarea } from "@/components/ui/primitives";
import { MarkdownContent } from "@/components/markdown-content";
import { formatRelativeDate } from "@/lib/utils";

interface CommentRow {
  id: string;
  parentId: string | null;
  content: string;
  createdAt: string;
  author: { username: string };
}

interface DiscussionDetail {
  id: string;
  title: string;
  content: string;
  tags: string[];
  createdAt: string;
  viewCount: number;
  author: { username: string; name: string | null };
  problem: { number: number; slug: string; title: string } | null;
  likeCount: number;
  likedByMe: boolean;
  bookmarkedByMe: boolean;
  comments: CommentRow[];
}

export default function DiscussionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [post, setPost] = useState<DiscussionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch(`/api/discussions/${id}`);
    const data = await res.json();
    setPost(data.discussion || null);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function addComment(content: string, parentId?: string | null) {
    if (!content.trim()) return;
    const res = await fetch(`/api/discussions/${id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, parentId: parentId || null }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Sign in required to comment");
      return;
    }
    toast.success("Comment added");
    setCommentText("");
    setReplyText("");
    setReplyTo(null);
    load();
  }

  async function reportContent(targetType: "DISCUSSION" | "COMMENT", targetId: string) {
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ targetType, targetId, reason: "SPAM" }),
    });
    if (!res.ok) {
      toast.error("Please sign in to report content");
      return;
    }
    toast.success("Report submitted to moderators");
  }

  if (loading) {
    return <div className="mx-auto max-w-4xl p-8"><Skeleton className="h-64 w-full" /></div>;
  }

  if (!post) {
    return <div className="mx-auto max-w-4xl p-12 text-center text-muted-foreground">Discussion not found.</div>;
  }

  const rootComments = post.comments.filter((c) => !c.parentId);
  const repliesByParent = new Map<string, CommentRow[]>();
  for (const c of post.comments) {
    if (c.parentId) {
      const list = repliesByParent.get(c.parentId) ?? [];
      list.push(c);
      repliesByParent.set(c.parentId, list);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <Link href="/discuss" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to Discussions
      </Link>

      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {post.problem && (
              <Link href={`/problems/${post.problem.slug}`}>
                <Badge variant="outline">#{post.problem.number} {post.problem.title}</Badge>
              </Link>
            )}
            {post.tags.map((t) => <Badge key={t} variant="secondary">#{t}</Badge>)}
          </div>
          <h1 className="text-2xl font-bold">{post.title}</h1>
          <p className="text-xs text-muted-foreground">
            Posted by <Link href={`/u/${post.author.username}`} className="text-primary hover:underline">@{post.author.username}</Link> · {formatRelativeDate(post.createdAt)} · {post.viewCount} views
          </p>
          <div className="pt-2 border-t border-border">
            <MarkdownContent content={post.content} />
          </div>
          <div className="flex items-center gap-2 pt-3 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                const res = await fetch(`/api/discussions/${id}/like`, { method: "POST" });
                if (!res.ok) return toast.error("Sign in to like posts");
                load();
              }}
            >
              <Heart className={`h-3.5 w-3.5 ${post.likedByMe ? "fill-rose-500 text-rose-500" : ""}`} />
              {post.likeCount}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                const res = await fetch(`/api/discussions/${id}/bookmark`, { method: "POST" });
                if (!res.ok) return toast.error("Sign in to bookmark posts");
                load();
              }}
            >
              <Bookmark className={`h-3.5 w-3.5 ${post.bookmarkedByMe ? "fill-primary text-primary" : ""}`} />
              {post.bookmarkedByMe ? "Saved" : "Save"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto text-muted-foreground"
              onClick={() => reportContent("DISCUSSION", post.id)}
            >
              <Flag className="h-3.5 w-3.5" /> Report
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* New Comment */}
      <Card>
        <CardContent className="p-5 space-y-3">
          <p className="text-sm font-semibold">Add a Comment ({post.comments.length})</p>
          <Textarea
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            placeholder="Write a helpful reply..."
          />
          <div className="flex justify-end">
            <Button size="sm" onClick={() => addComment(commentText)}>
              <Send className="h-3.5 w-3.5" /> Post Comment
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Comment Thread */}
      <div className="space-y-3">
        {rootComments.map((c) => (
          <Card key={c.id}>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>@{c.author.username} · {formatRelativeDate(c.createdAt)}</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setReplyTo(replyTo === c.id ? null : c.id)}
                    className="hover:text-primary cursor-pointer"
                  >
                    Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => reportContent("COMMENT", c.id)}
                    className="hover:text-rose-400 cursor-pointer"
                  >
                    Report
                  </button>
                </div>
              </div>
              <MarkdownContent content={c.content} />

              {replyTo === c.id && (
                <div className="flex gap-2 pt-2">
                  <Textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Reply to @${c.author.username}...`}
                    className="min-h-[60px]"
                  />
                  <Button size="sm" onClick={() => addComment(replyText, c.id)}>
                    Reply
                  </Button>
                </div>
              )}

              {(repliesByParent.get(c.id) ?? []).length > 0 && (
                <div className="space-y-2 border-l-2 border-border pl-4">
                  {(repliesByParent.get(c.id) ?? []).map((r) => (
                    <div key={r.id} className="rounded-lg bg-muted/40 p-3 space-y-1">
                      <p className="text-xs text-muted-foreground">
                        @{r.author.username} · {formatRelativeDate(r.createdAt)}
                      </p>
                      <MarkdownContent content={r.content} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

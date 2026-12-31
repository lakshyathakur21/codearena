"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Calendar, Clock, Trophy, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, Skeleton } from "@/components/ui/primitives";

interface ContestSummary {
  id: string;
  slug: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  phase: "UPCOMING" | "ACTIVE" | "PAST";
  problemCount: number;
  participantCount: number;
  isRegistered: boolean;
  isDemo: boolean;
}

function Countdown({ target }: { target: string }) {
  const [label, setLabel] = useState("");

  useEffect(() => {
    const update = () => {
      const diff = new Date(target).getTime() - Date.now();
      if (diff <= 0) {
        setLabel("Starting now");
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setLabel(`${d > 0 ? `${d}d ` : ""}${h}h ${m}m ${s}s`);
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [target]);

  return <span className="font-mono text-xs">{label}</span>;
}

export default function ContestsPage() {
  const [data, setData] = useState<{
    upcoming: ContestSummary[];
    active: ContestSummary[];
    past: ContestSummary[];
  }>({ upcoming: [], active: [], past: [] });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/contests");
    const json = await res.json();
    setData({
      upcoming: json.upcoming || [],
      active: json.active || [],
      past: json.past || [],
    });
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function register(id: string) {
    const res = await fetch(`/api/contests/${id}/register`, { method: "POST" });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Please sign in to register");
      return;
    }
    toast.success("Registered for contest!");
    load();
  }

  function renderSection(title: string, items: ContestSummary[], emptyText: string) {
    return (
      <section className="space-y-4">
        <h2 className="text-xl font-bold">{title}</h2>
        {items.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              {emptyText}
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {items.map((c) => (
              <Card key={c.id} className="hover:border-primary/40 transition-colors">
                <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant={
                          c.phase === "ACTIVE"
                            ? "success"
                            : c.phase === "UPCOMING"
                            ? "default"
                            : "outline"
                        }
                      >
                        {c.phase}
                      </Badge>
                      {c.phase === "UPCOMING" && (
                        <span className="inline-flex items-center gap-1 text-primary">
                          <Clock className="h-3.5 w-3.5" />
                          <Countdown target={c.startTime} />
                        </span>
                      )}
                      {c.phase === "ACTIVE" && (
                        <span className="inline-flex items-center gap-1 text-emerald-500">
                          <Clock className="h-3.5 w-3.5" />
                          Ends in <Countdown target={c.endTime} />
                        </span>
                      )}
                    </div>
                    <h3 className="mt-3 text-lg font-semibold">{c.title}</h3>
                    <p className="mt-1.5 text-sm text-muted-foreground line-clamp-2">
                      {c.description}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(c.startTime).toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Trophy className="h-3.5 w-3.5" /> {c.problemCount} problems
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" /> {c.participantCount} joined
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" asChild className="flex-1">
                      <Link href={`/contests/${c.slug}`}>
                        {c.phase === "PAST" ? "View Standings" : "Open Arena"}
                      </Link>
                    </Button>
                    {c.phase !== "PAST" && !c.isRegistered && (
                      <Button size="sm" onClick={() => register(c.id)} className="flex-1">
                        Register
                      </Button>
                    )}
                    {c.isRegistered && (
                      <Badge variant="success" className="self-center px-3 py-1.5">
                        Registered
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Coding Contests</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Server-timed competitions with locked pre-start problems and live penalty leaderboards.
        </p>
      </div>

      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : (
        <>
          {renderSection("Active Contests", data.active, "No live contests right now.")}
          {renderSection("Upcoming Contests", data.upcoming, "No upcoming contests scheduled.")}
          {renderSection("Past Contests", data.past, "No completed contests yet.")}
        </>
      )}
    </div>
  );
}

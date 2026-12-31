import Link from "next/link";
import { Code2, Github, BookOpen, Mail } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border/70 bg-card/40">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <Link href="/" className="inline-flex items-center gap-2 font-bold tracking-tight">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-blue-600 text-white">
                <Code2 className="h-4 w-4" />
              </span>
              <span className="text-lg">
                Code<span className="text-primary">Arena</span>
              </span>
            </Link>
            <p className="max-w-md text-sm text-muted-foreground leading-relaxed">
              A modern online coding practice and competitive programming arena built with
              isolated code execution, real PostgreSQL analytics, and timed contests.
            </p>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold">Platform</p>
            <ul className="space-y-2 text-muted-foreground">
              <li><Link href="/problems" className="hover:text-foreground">Problems</Link></li>
              <li><Link href="/contests" className="hover:text-foreground">Contests</Link></li>
              <li><Link href="/leaderboard" className="hover:text-foreground">Leaderboard</Link></li>
              <li><Link href="/discuss" className="hover:text-foreground">Discussions</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-semibold">Resources</p>
            <ul className="space-y-2 text-muted-foreground">
              <li>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-foreground"
                >
                  <Github className="h-3.5 w-3.5" /> GitHub
                </a>
              </li>
              <li>
                <Link href="/problems" className="inline-flex items-center gap-1.5 hover:text-foreground">
                  <BookOpen className="h-3.5 w-3.5" /> Documentation
                </Link>
              </li>
              <li>
                <a
                  href="mailto:support@codearena.dev"
                  className="inline-flex items-center gap-1.5 hover:text-foreground"
                >
                  <Mail className="h-3.5 w-3.5" /> Contact
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border/60 pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>© {new Date().getFullYear()} CodeArena. Released under the MIT License.</p>
          <p>Seeded accounts and sample quotes are clearly labeled as demo data.</p>
        </div>
      </div>
    </footer>
  );
}

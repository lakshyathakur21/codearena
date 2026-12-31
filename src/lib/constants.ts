import type { Difficulty, ProgrammingLanguage, Verdict } from "@prisma/client";

export const LANGUAGES: {
  id: ProgrammingLanguage;
  label: string;
  monacoId: string;
  judge0Id: number;
  extension: string;
}[] = [
  { id: "PYTHON", label: "Python 3", monacoId: "python", judge0Id: 71, extension: "py" },
  { id: "JAVASCRIPT", label: "JavaScript (Node)", monacoId: "javascript", judge0Id: 63, extension: "js" },
  { id: "CPP", label: "C++20", monacoId: "cpp", judge0Id: 54, extension: "cpp" },
  { id: "JAVA", label: "Java 21", monacoId: "java", judge0Id: 62, extension: "java" },
  { id: "C", label: "C (C17)", monacoId: "c", judge0Id: 50, extension: "c" },
];

export const LANGUAGE_MAP = Object.fromEntries(
  LANGUAGES.map((l) => [l.id, l])
) as Record<ProgrammingLanguage, (typeof LANGUAGES)[number]>;

export const DIFFICULTY_META: Record<
  Difficulty,
  { label: string; colorClass: string; badgeClass: string; points: number; xp: number }
> = {
  EASY: {
    label: "Easy",
    colorClass: "text-emerald-500 dark:text-emerald-400",
    badgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
    points: 10,
    xp: 50,
  },
  MEDIUM: {
    label: "Medium",
    colorClass: "text-amber-500 dark:text-amber-400",
    badgeClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
    points: 25,
    xp: 100,
  },
  HARD: {
    label: "Hard",
    colorClass: "text-rose-500 dark:text-rose-400",
    badgeClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25",
    points: 50,
    xp: 200,
  },
};

export const VERDICT_META: Record<
  Verdict,
  { label: string; shortLabel: string; badgeClass: string; textClass: string }
> = {
  PENDING: {
    label: "Pending",
    shortLabel: "Pending",
    badgeClass: "bg-slate-500/10 text-slate-400 border-slate-500/25",
    textClass: "text-slate-400",
  },
  ACCEPTED: {
    label: "Accepted",
    shortLabel: "AC",
    badgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25",
    textClass: "text-emerald-500 dark:text-emerald-400",
  },
  WRONG_ANSWER: {
    label: "Wrong Answer",
    shortLabel: "WA",
    badgeClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25",
    textClass: "text-rose-500 dark:text-rose-400",
  },
  COMPILATION_ERROR: {
    label: "Compilation Error",
    shortLabel: "CE",
    badgeClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/25",
    textClass: "text-amber-500 dark:text-amber-400",
  },
  RUNTIME_ERROR: {
    label: "Runtime Error",
    shortLabel: "RE",
    badgeClass: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/25",
    textClass: "text-orange-500 dark:text-orange-400",
  },
  TIME_LIMIT_EXCEEDED: {
    label: "Time Limit Exceeded",
    shortLabel: "TLE",
    badgeClass: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border-yellow-500/25",
    textClass: "text-yellow-500 dark:text-yellow-400",
  },
  MEMORY_LIMIT_EXCEEDED: {
    label: "Memory Limit Exceeded",
    shortLabel: "MLE",
    badgeClass: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/25",
    textClass: "text-purple-500 dark:text-purple-400",
  },
  INTERNAL_ERROR: {
    label: "Internal Error",
    shortLabel: "IE",
    badgeClass: "bg-slate-500/10 text-slate-400 border-slate-500/25",
    textClass: "text-slate-400",
  },
};

export const DEFAULT_STARTER_CODE: Record<ProgrammingLanguage, string> = {
  PYTHON: `import sys

def solve():
    data = sys.stdin.read().strip().split()
    if not data:
        return
    # Write your solution here

if __name__ == "__main__":
    solve()
`,
  JAVASCRIPT: `const fs = require("fs");

function solve() {
  const input = fs.readFileSync(0, "utf8").trim();
  if (!input) return;
  // Write your solution here
}

solve();
`,
  CPP: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    // Write your solution here
    return 0;
}
`,
  JAVA: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        // Write your solution here
    }
}
`,
  C: `#include <stdio.h>

int main(void) {
    // Write your solution here
    return 0;
}
`,
};

export const SESSION_COOKIE_NAME = "codearena_session";

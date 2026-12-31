import bcrypt from "bcryptjs";
import { PrismaClient, type Difficulty, type TestCaseType } from "@prisma/client";
import { DEFAULT_STARTER_CODE } from "../src/lib/constants";

const prisma = new PrismaClient();

const TOPICS = [
  { slug: "arrays", name: "Arrays", order: 1 },
  { slug: "strings", name: "Strings", order: 2 },
  { slug: "linked-lists", name: "Linked Lists", order: 3 },
  { slug: "stacks", name: "Stacks", order: 4 },
  { slug: "queues", name: "Queues", order: 5 },
  { slug: "trees", name: "Trees", order: 6 },
  { slug: "bst", name: "Binary Search Trees", order: 7 },
  { slug: "graphs", name: "Graphs", order: 8 },
  { slug: "dynamic-programming", name: "Dynamic Programming", order: 9 },
  { slug: "greedy", name: "Greedy Algorithms", order: 10 },
  { slug: "recursion", name: "Recursion", order: 11 },
  { slug: "backtracking", name: "Backtracking", order: 12 },
  { slug: "sorting", name: "Sorting", order: 13 },
  { slug: "searching", name: "Searching", order: 14 },
  { slug: "mathematics", name: "Mathematics", order: 15 },
  { slug: "bit-manipulation", name: "Bit Manipulation", order: 16 },
];

const ACHIEVEMENTS = [
  {
    slug: "first-blood",
    name: "First Blood",
    description: "Solve your first coding problem on CodeArena.",
    icon: "sparkles",
    category: "PROBLEMS",
    threshold: 1,
    xpReward: 50,
  },
  {
    slug: "problem-solver-10",
    name: "Rising Coder",
    description: "Solve 10 distinct problems.",
    icon: "target",
    category: "PROBLEMS",
    threshold: 10,
    xpReward: 150,
  },
  {
    slug: "problem-solver-100",
    name: "Problem Solver",
    description: "Solve 100 distinct problems.",
    icon: "award",
    category: "PROBLEMS",
    threshold: 100,
    xpReward: 500,
  },
  {
    slug: "array-master",
    name: "Array Master",
    description: "Solve 25 array problems.",
    icon: "layers",
    category: "TOPIC",
    topicSlug: "arrays",
    threshold: 25,
    xpReward: 300,
  },
  {
    slug: "consistency-king",
    name: "Consistency King",
    description: "Maintain a 7-day coding streak.",
    icon: "flame",
    category: "STREAK",
    threshold: 7,
    xpReward: 200,
  },
  {
    slug: "algorithm-expert",
    name: "Algorithm Expert",
    description: "Solve 25 hard problems.",
    icon: "trophy",
    category: "HARD",
    threshold: 25,
    xpReward: 600,
  },
  {
    slug: "contest-challenger",
    name: "Arena Contender",
    description: "Register for your first timed contest.",
    icon: "swords",
    category: "CONTEST",
    threshold: 1,
    xpReward: 75,
  },
];

interface SeedProblem {
  slug: string;
  title: string;
  difficulty: Difficulty;
  description: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string;
  hints: string[];
  editorial: string;
  topics: string[];
  isFeatured: boolean;
  tests: { type: TestCaseType; input: string; expectedOutput: string; explanation?: string }[];
}

const PROBLEMS: SeedProblem[] = [
  {
    slug: "pair-sum-indices",
    title: "Pair Sum Indices",
    difficulty: "EASY",
    description:
      "Given an integer array of length `n` and a target sum `T`, find two distinct 0-based indices `i < j` such that `arr[i] + arr[j] == T`.\n\nIf multiple pairs exist, output the pair with the smallest second index `j`. If no pair exists, output `-1`.",
    inputFormat: "Line 1: two integers n and T.\nLine 2: n space-separated integers.",
    outputFormat: "Two space-separated indices i j, or -1.",
    constraints: "2 <= n <= 10^5\n-10^9 <= arr[i], T <= 10^9",
    hints: [
      "Store each visited value and its earliest index in a hash map.",
      "Before inserting arr[j], check whether (T - arr[j]) is already present.",
    ],
    editorial:
      "## Hash Map Single Pass — O(n) Time, O(n) Space\n\nIterate from left to right. For each element `x` at index `j`, compute `need = T - x`. If `need` exists in the map, return `map[need] j` immediately. Otherwise record `map[x] = j` if absent.",
    topics: ["arrays", "searching"],
    isFeatured: true,
    tests: [
      { type: "SAMPLE", input: "4 9\n2 7 11 15", expectedOutput: "0 1", explanation: "arr[0] + arr[1] = 2 + 7 = 9." },
      { type: "SAMPLE", input: "3 6\n3 2 4", expectedOutput: "1 2", explanation: "arr[1] + arr[2] = 2 + 4 = 6." },
      { type: "HIDDEN", input: "2 6\n3 3", expectedOutput: "0 1" },
      { type: "EDGE", input: "4 100\n1 2 3 4", expectedOutput: "-1" },
      { type: "EDGE", input: "5 -3\n-5 2 8 1 -1", expectedOutput: "0 1" },
    ],
  },
  {
    slug: "balanced-bracket-checker",
    title: "Balanced Bracket Checker",
    difficulty: "EASY",
    description:
      "Determine whether a string containing only bracket characters `()[]{}` is properly nested and closed.\n\nPrint `YES` if balanced, otherwise print `NO`.",
    inputFormat: "A single line containing string s.",
    outputFormat: "YES or NO",
    constraints: "1 <= |s| <= 2 * 10^5",
    hints: ["Use a stack to track open brackets in LIFO order."],
    editorial:
      "## Stack Matching — O(n) Time, O(n) Space\n\nPush every opening bracket onto a stack. On each closing bracket, verify the stack is non-empty and its top matches the closing bracket; otherwise output `NO`. At the end, the stack must be empty.",
    topics: ["strings", "stacks"],
    isFeatured: true,
    tests: [
      { type: "SAMPLE", input: "({[]})", expectedOutput: "YES", explanation: "All brackets close in valid order." },
      { type: "SAMPLE", input: "([)]", expectedOutput: "NO", explanation: "Brackets overlap improperly." },
      { type: "HIDDEN", input: "()[]{}", expectedOutput: "YES" },
      { type: "EDGE", input: "(((((", expectedOutput: "NO" },
      { type: "EDGE", input: "]", expectedOutput: "NO" },
    ],
  },
  {
    slug: "max-window-sum",
    title: "Maximum Subarray Total",
    difficulty: "MEDIUM",
    description:
      "Given an array of `n` integers (possibly negative), compute the largest possible sum of any contiguous non-empty subarray.",
    inputFormat: "Line 1: integer n.\nLine 2: n space-separated integers.",
    outputFormat: "A single integer representing the maximum contiguous subarray sum.",
    constraints: "1 <= n <= 2 * 10^5\n-10^9 <= arr[i] <= 10^9",
    hints: [
      "At each index, decide whether to extend the previous subarray or start fresh.",
      "Use 64-bit integers to avoid overflow.",
    ],
    editorial:
      "## Dynamic Scan (Kadane's Strategy) — O(n) Time, O(1) Space\n\nMaintain `cur = max(x, cur + x)` and `best = max(best, cur)` initialized to the first element.",
    topics: ["arrays", "dynamic-programming"],
    isFeatured: true,
    tests: [
      { type: "SAMPLE", input: "9\n-2 1 -3 4 -1 2 1 -5 4", expectedOutput: "6", explanation: "Subarray [4, -1, 2, 1] totals 6." },
      { type: "SAMPLE", input: "3\n-5 -2 -9", expectedOutput: "-2", explanation: "Must pick at least one element." },
      { type: "HIDDEN", input: "5\n1 2 3 4 5", expectedOutput: "15" },
      { type: "EDGE", input: "1\n42", expectedOutput: "42" },
    ],
  },
  {
    slug: "binary-target-index",
    title: "Sorted Array Lookup",
    difficulty: "EASY",
    description:
      "Given a strictly ascending array of `n` integers and a query value `q`, output the 0-based index of `q` if present, otherwise `-1`.",
    inputFormat: "Line 1: integers n and q.\nLine 2: n ascending integers.",
    outputFormat: "Index of q or -1.",
    constraints: "1 <= n <= 2 * 10^5\n-10^9 <= arr[i], q <= 10^9",
    hints: ["Halve the search interval on each comparison."],
    editorial:
      "## Binary Search — O(log n) Time, O(1) Space\n\nMaintain closed bounds `[lo, hi]` and inspect `mid = lo + (hi - lo) / 2` until `arr[mid] == q` or `lo > hi`.",
    topics: ["arrays", "searching"],
    isFeatured: true,
    tests: [
      { type: "SAMPLE", input: "6 9\n-1 0 3 5 9 12", expectedOutput: "4", explanation: "9 is at index 4." },
      { type: "SAMPLE", input: "6 2\n-1 0 3 5 9 12", expectedOutput: "-1", explanation: "2 is not present." },
      { type: "HIDDEN", input: "1 7\n7", expectedOutput: "0" },
      { type: "EDGE", input: "5 100\n1 2 3 4 100", expectedOutput: "4" },
    ],
  },
  {
    slug: "coin-change-minimum",
    title: "Minimum Coin Count",
    difficulty: "MEDIUM",
    description:
      "You are given `k` distinct positive coin denominations and a target amount `A`. Compute the minimum number of coins required to form exact amount `A` (infinite supply of each denomination), or `-1` if impossible.",
    inputFormat: "Line 1: integers k and A.\nLine 2: k positive coin values.",
    outputFormat: "Minimum coin count, or -1.",
    constraints: "1 <= k <= 50\n0 <= A <= 10000\n1 <= coin[i] <= 10000",
    hints: ["Let dp[x] be the minimum coins needed to build exact amount x."],
    editorial:
      "## Bottom-Up DP — O(k * A) Time, O(A) Space\n\nInitialize `dp[0] = 0` and all other values to `INF`. For each amount `x` from `1` to `A` and each coin `c <= x`, update `dp[x] = min(dp[x], dp[x - c] + 1)`.",
    topics: ["dynamic-programming", "greedy"],
    isFeatured: true,
    tests: [
      { type: "SAMPLE", input: "3 11\n1 2 5", expectedOutput: "3", explanation: "5 + 5 + 1 = 11." },
      { type: "SAMPLE", input: "1 3\n2", expectedOutput: "-1", explanation: "Cannot form 3 using only 2s." },
      { type: "HIDDEN", input: "3 0\n1 2 5", expectedOutput: "0" },
      { type: "EDGE", input: "2 10\n3 7", expectedOutput: "2" },
    ],
  },
  {
    slug: "island-component-count",
    title: "Connected Land Regions",
    difficulty: "MEDIUM",
    description:
      "Given an `R x C` grid of `0` (water) and `1` (land), count how many 4-directionally connected land regions exist.",
    inputFormat: "Line 1: integers R and C.\nNext R lines: strings of length C consisting of '0' and '1'.",
    outputFormat: "Integer count of connected land regions.",
    constraints: "1 <= R, C <= 300",
    hints: ["Run BFS or DFS from every unvisited land cell and mark the entire component visited."],
    editorial:
      "## Grid BFS/DFS — O(R * C) Time\n\nScan all cells. Whenever an unvisited `'1'` is encountered, increment the region count and traverse all 4-neighbor `'1'` cells using an explicit queue.",
    topics: ["graphs", "queues", "recursion"],
    isFeatured: true,
    tests: [
      {
        type: "SAMPLE",
        input: "4 5\n11110\n11010\n11000\n00000",
        expectedOutput: "1",
        explanation: "All land cells connect orthogonally.",
      },
      {
        type: "SAMPLE",
        input: "4 5\n11000\n11000\n00100\n00011",
        expectedOutput: "3",
        explanation: "Three distinct regions.",
      },
      { type: "EDGE", input: "2 2\n00\n00", expectedOutput: "0" },
      { type: "HIDDEN", input: "3 3\n101\n010\n101", expectedOutput: "5" },
    ],
  },
  {
    slug: "single-unique-value",
    title: "Unique Unpaired Element",
    difficulty: "EASY",
    description:
      "Every integer in the given array appears exactly twice except for one element which appears once. Find that unique element in linear time and constant extra space.",
    inputFormat: "Line 1: odd integer n.\nLine 2: n space-separated integers.",
    outputFormat: "The element occurring once.",
    constraints: "1 <= n <= 2 * 10^5\n-10^9 <= arr[i] <= 10^9",
    hints: ["Remember that a ^ a = 0 and a ^ 0 = a."],
    editorial:
      "## Bitwise XOR Fold — O(n) Time, O(1) Space\n\nXOR all elements together. Identical pairs cancel to 0, leaving only the unique value.",
    topics: ["bit-manipulation", "arrays"],
    isFeatured: false,
    tests: [
      { type: "SAMPLE", input: "5\n4 1 2 1 2", expectedOutput: "4" },
      { type: "SAMPLE", input: "1\n99", expectedOutput: "99" },
      { type: "HIDDEN", input: "7\n-3 5 -3 8 5 9 8", expectedOutput: "9" },
    ],
  },
  {
    slug: "merge-overlapping-spans",
    title: "Merge Overlapping Intervals",
    difficulty: "MEDIUM",
    description:
      "Given `n` closed intervals `[start, end]`, merge all overlapping intervals and print the resulting disjoint intervals sorted by start time.",
    inputFormat: "Line 1: integer n.\nNext n lines: two integers start end.",
    outputFormat: "Each merged interval on its own line as `start end`.",
    constraints: "1 <= n <= 10^5\n0 <= start <= end <= 10^9",
    hints: ["Sort intervals by start time first, then sweep left to right."],
    editorial:
      "## Sort & Sweep — O(n log n) Time\n\nAfter sorting by start coordinate, compare each interval with the last merged interval. If `cur.start <= last.end`, extend `last.end = max(last.end, cur.end)`; otherwise push a new interval.",
    topics: ["sorting", "greedy", "arrays"],
    isFeatured: false,
    tests: [
      {
        type: "SAMPLE",
        input: "4\n1 3\n2 6\n8 10\n15 18",
        expectedOutput: "1 6\n8 10\n15 18",
      },
      {
        type: "HIDDEN",
        input: "2\n1 4\n4 5",
        expectedOutput: "1 5",
      },
      {
        type: "EDGE",
        input: "3\n5 10\n1 2\n2 6",
        expectedOutput: "1 10",
      },
    ],
  },
  {
    slug: "gcd-array-fold",
    title: "Greatest Common Divisor of Array",
    difficulty: "EASY",
    description:
      "Given `n` positive integers, compute the greatest common divisor (GCD) of the entire sequence.",
    inputFormat: "Line 1: integer n.\nLine 2: n positive integers.",
    outputFormat: "Single integer GCD.",
    constraints: "1 <= n <= 10^5\n1 <= arr[i] <= 10^12",
    hints: ["Apply Euclid's algorithm iteratively across the array."],
    editorial:
      "## Euclidean Algorithm Fold — O(n + log max(arr)) Time\n\nStart with `g = arr[0]` and iteratively assign `g = gcd(g, arr[i])`. Stop early if `g == 1`.",
    topics: ["mathematics"],
    isFeatured: false,
    tests: [
      { type: "SAMPLE", input: "4\n12 18 24 30", expectedOutput: "6" },
      { type: "HIDDEN", input: "3\n7 13 19", expectedOutput: "1" },
      { type: "EDGE", input: "1\n1000000000000", expectedOutput: "1000000000000" },
    ],
  },
  {
    slug: "longest-increasing-length",
    title: "Longest Strictly Increasing Run",
    difficulty: "HARD",
    description:
      "Compute the length of the longest strictly increasing subsequence (not necessarily contiguous) in an array of `n` integers in `O(n log n)` time.",
    inputFormat: "Line 1: integer n.\nLine 2: n space-separated integers.",
    outputFormat: "Length of the longest strictly increasing subsequence.",
    constraints: "1 <= n <= 2 * 10^5\n-10^9 <= arr[i] <= 10^9",
    hints: ["Maintain a tails array where tails[k] holds the smallest possible tail of an increasing subsequence of length k+1."],
    editorial:
      "## Patience Sorting with Binary Search — O(n log n) Time\n\nFor each `x`, find the first index in `tails` with value `>= x` via binary search. Replace it with `x`, or append `x` if larger than all tails. Output `len(tails)`.",
    topics: ["dynamic-programming", "searching"],
    isFeatured: false,
    tests: [
      { type: "SAMPLE", input: "8\n10 9 2 5 3 7 101 18", expectedOutput: "4" },
      { type: "SAMPLE", input: "5\n5 4 3 2 1", expectedOutput: "1" },
      { type: "HIDDEN", input: "6\n0 1 0 3 2 3", expectedOutput: "4" },
      { type: "EDGE", input: "4\n7 7 7 7", expectedOutput: "1" },
    ],
  },
  {
    slug: "subset-sum-count",
    title: "Count Subsets With Target Sum",
    difficulty: "HARD",
    description:
      "Given `n` non-negative integers and a target `S`, count the number of subsets whose elements sum exactly to `S`. Print the answer modulo `10^9 + 7`.",
    inputFormat: "Line 1: integers n and S.\nLine 2: n non-negative integers.",
    outputFormat: "Count of valid subsets modulo 1000000007.",
    constraints: "1 <= n <= 100\n0 <= S <= 10000\n0 <= arr[i] <= 10000",
    hints: ["Iterate target sums downward when updating a 1D DP array to avoid reusing elements."],
    editorial:
      "## 0/1 Knapsack Counting — O(n * S) Time, O(S) Space\n\nInitialize `dp[0] = 1`. For each element `x`, loop `s` from `S` down to `x` and do `dp[s] = (dp[s] + dp[s - x]) % MOD`.",
    topics: ["dynamic-programming", "backtracking"],
    isFeatured: false,
    tests: [
      { type: "SAMPLE", input: "4 6\n2 3 5 6", expectedOutput: "1", explanation: "Only {6} sums to 6." },
      { type: "SAMPLE", input: "5 5\n1 2 3 4 5", expectedOutput: "3", explanation: "{5}, {1,4}, {2,3}." },
      { type: "HIDDEN", input: "3 0\n0 0 1", expectedOutput: "4" },
    ],
  },
  {
    slug: "reverse-words-clean",
    title: "Reverse Words Order",
    difficulty: "EASY",
    description:
      "Given a line of text with possible leading, trailing, or repeated spaces, reverse the order of words and join them with a single space.",
    inputFormat: "A single line string s.",
    outputFormat: "The words in reverse order separated by single spaces.",
    constraints: "1 <= |s| <= 10^5",
    hints: ["Split on whitespace, filter empty tokens, reverse, and join by a single space."],
    editorial:
      "## Tokenization — O(n) Time, O(n) Space\n\nSplitting on consecutive whitespace strips leading/trailing blanks automatically, then reversing the token list produces the required output.",
    topics: ["strings"],
    isFeatured: false,
    tests: [
      { type: "SAMPLE", input: "  code   arena rocks  ", expectedOutput: "rocks arena code" },
      { type: "HIDDEN", input: "single", expectedOutput: "single" },
      { type: "EDGE", input: "a  b    c", expectedOutput: "c b a" },
    ],
  },
];

async function main() {
  console.log("Seeding CodeArena database...");

  // 1. Topics
  const topicRecords = new Map<string, string>();
  for (const t of TOPICS) {
    const rec = await prisma.topic.upsert({
      where: { slug: t.slug },
      update: { name: t.name, order: t.order },
      create: t,
    });
    topicRecords.set(t.slug, rec.id);
  }

  // 2. Achievements
  for (const a of ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { slug: a.slug },
      update: a,
      create: a,
    });
  }

  // 3. Admin & clearly marked Demo users
  const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@codearena.dev";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || "ChangeMeAdmin123!";
  const adminHash = await bcrypt.hash(adminPassword, 12);
  const demoHash = await bcrypt.hash("DemoUser123!", 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      username: "admin",
      email: adminEmail,
      name: "CodeArena Admin",
      passwordHash: adminHash,
      role: "ADMIN",
      bio: "Platform administrator managing problems, contests, and moderation.",
      isDemo: false,
    },
  });

  const demoUser = await prisma.user.upsert({
    where: { email: "demo_learner@codearena.dev" },
    update: {},
    create: {
      username: "demo_learner",
      email: "demo_learner@codearena.dev",
      name: "Maya Demo (Sample)",
      passwordHash: demoHash,
      role: "STUDENT",
      bio: "Clearly marked demo profile seeded for local preview.",
      xp: 350,
      level: 2,
      contestRating: 1380,
      currentStreak: 3,
      longestStreak: 5,
      isDemo: true,
    },
  });

  // 4. Problems & Sample/Hidden Test Cases
  const problemIds: string[] = [];
  for (const p of PROBLEMS) {
    const existing = await prisma.problem.findUnique({ where: { slug: p.slug } });
    if (existing) {
      problemIds.push(existing.id);
      continue;
    }

    const created = await prisma.problem.create({
      data: {
        slug: p.slug,
        title: p.title,
        difficulty: p.difficulty,
        status: "PUBLISHED",
        description: p.description,
        inputFormat: p.inputFormat,
        outputFormat: p.outputFormat,
        constraints: p.constraints,
        hints: p.hints,
        editorial: p.editorial,
        editorialAccess: "AFTER_SOLVE",
        starterCode: DEFAULT_STARTER_CODE,
        isFeatured: p.isFeatured,
        topics: {
          create: p.topics
            .map((slug) => topicRecords.get(slug))
            .filter((id): id is string => Boolean(id))
            .map((topicId) => ({ topicId })),
        },
        testCases: {
          create: p.tests.map((tc, idx) => ({
            type: tc.type,
            input: tc.input,
            expectedOutput: tc.expectedOutput,
            explanation: tc.explanation ?? null,
            order: idx,
          })),
        },
      },
    });
    problemIds.push(created.id);
  }

  // 5. Demo Contest (Upcoming + Active preview)
  const now = Date.now();
  await prisma.contest.upsert({
    where: { slug: "codearena-weekly-01" },
    update: {},
    create: {
      slug: "codearena-weekly-01",
      title: "CodeArena Weekly Round #1 (Demo)",
      description: "A 90-minute algorithmic round featuring arrays, stacks, and dynamic programming.",
      rules:
        "1. Each solved problem awards its full point value once.\n2. Incorrect submissions before your first Accepted solution add a 20-minute penalty.\n3. Rankings sort by higher score, then lower penalty time.",
      startTime: new Date(now + 2 * 24 * 60 * 60 * 1000),
      endTime: new Date(now + 2 * 24 * 60 * 60 * 1000 + 90 * 60 * 1000),
      isPublished: true,
      isDemo: true,
      problems: {
        create: problemIds.slice(0, 4).map((problemId, idx) => ({
          problemId,
          label: ["A", "B", "C", "D"][idx],
          points: [100, 200, 300, 400][idx],
          order: idx,
        })),
      },
    },
  });

  // 6. Demo discussion thread
  const existingPost = await prisma.discussion.findFirst({
    where: { title: "Welcome to CodeArena Discussions!" },
  });
  if (!existingPost) {
    await prisma.discussion.create({
      data: {
        authorId: demoUser.id,
        title: "Welcome to CodeArena Discussions!",
        content:
          "Use this forum to share clean approaches, analyze time/space complexity, and ask for hints without posting full unmasked contest spoilers.\n\nHappy coding!",
        tags: ["welcome", "community"],
        isPinned: true,
      },
    });
  }

  console.log(
    `Seed complete: ${TOPICS.length} topics, ${PROBLEMS.length} problems, ${ACHIEVEMENTS.length} achievements.`
  );
  console.log(`Admin login: ${adminEmail} (password from SEED_ADMIN_PASSWORD env or default)`);
  console.log(`Demo user login: demo_learner@codearena.dev / DemoUser123!`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

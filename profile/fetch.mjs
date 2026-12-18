import { execFileSync } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_DIR = path.join(__dirname, "data");
const OUTPUT_PATH = path.join(DATA_DIR, "github.json");

const GRAPHQL_ENDPOINT = "https://api.github.com/graphql";

const USER_SUMMARY_QUERY = `
  query UserSummary($login: String!) {
    user(login: $login) {
      login
      followers {
        totalCount
      }
      repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
        totalCount
      }
      pullRequests {
        totalCount
      }
      issues {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        restrictedContributionsCount
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              contributionCount
              date
              weekday
              contributionLevel
            }
          }
        }
      }
    }
  }
`;

const REPOS_PAGE_QUERY = `
  query UserRepos($login: String!, $after: String) {
    user(login: $login) {
      repositories(
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        first: 100
        after: $after
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

/**
 * Execute a GitHub GraphQL request with bearer token authentication.
 */
async function graphqlRequest(token, query, variables) {
  const response = await fetch(GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "profile-cards-fetcher"
    },
    body: JSON.stringify({ query, variables })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL HTTP ${response.status}: ${body}`);
  }

  const json = await response.json();
  if (json.errors && json.errors.length > 0) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  return json.data;
}

/**
 * Fetch all owned non-fork public repositories to compute stars and language sizes.
 */
async function fetchAllOwnedRepos(token, login) {
  const repos = [];
  let after = null;
  let hasNextPage = true;

  while (hasNextPage) {
    const data = await graphqlRequest(token, REPOS_PAGE_QUERY, { login, after });
    const connection = data?.user?.repositories;
    if (!connection) break;
    repos.push(...(connection.nodes ?? []));
    hasNextPage = Boolean(connection.pageInfo?.hasNextPage);
    after = connection.pageInfo?.endCursor ?? null;
  }

  return repos;
}

function resolveToken() {
  const envToken = process.env.GITHUB_TOKEN?.trim();
  if (envToken) return envToken;
  try {
    const cliToken = execFileSync("gh", ["auth", "token"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"]
    }).trim();
    if (cliToken) return cliToken;
  } catch {
    // gh CLI not installed or not authenticated; fall back cleanly
  }
  return "";
}

async function main() {
  const token = resolveToken();
  if (!token) {
    console.log("GITHUB_TOKEN is not set; skipping GitHub API fetch (existing or sample data will be used).");
    process.exit(0);
  }

  const configRaw = await fs.readFile(CONFIG_PATH, "utf8");
  const config = JSON.parse(configRaw);
  const username = config.username || process.env.GITHUB_REPOSITORY_OWNER;
  if (!username) {
    throw new Error("Missing username in profile/config.json");
  }

  console.log(`Fetching public GitHub GraphQL data for ${username}...`);
  const summaryData = await graphqlRequest(token, USER_SUMMARY_QUERY, { login: username });
  const user = summaryData?.user;
  if (!user) {
    throw new Error(`GitHub user '${username}' not found.`);
  }

  const repos = await fetchAllOwnedRepos(token, username);

  let totalStars = 0;
  const languageMap = new Map();

  for (const repo of repos) {
    totalStars += repo.stargazerCount ?? 0;
    for (const edge of repo.languages?.edges ?? []) {
      const langName = edge.node?.name;
      if (!langName) continue;
      const existing = languageMap.get(langName) ?? {
        name: langName,
        color: edge.node?.color || "#E1141A",
        size: 0
      };
      existing.size += edge.size ?? 0;
      languageMap.set(langName, existing);
    }
  }

  const languages = [...languageMap.values()]
    .filter((l) => l.size > 0)
    .sort((a, b) => b.size - a.size);

  const contrib = user.contributionsCollection;
  const payload = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits: (contrib.totalCommitContributions ?? 0) + (contrib.restrictedContributionsCount ?? 0),
      pullRequests: user.pullRequests?.totalCount ?? contrib.totalPullRequestContributions ?? 0,
      issues: user.issues?.totalCount ?? contrib.totalIssueContributions ?? 0,
      stars: totalStars,
      repos: user.repositories?.totalCount ?? repos.length,
      followers: user.followers?.totalCount ?? 0
    },
    languages,
    contributionCalendar: contrib.contributionCalendar
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`Saved GitHub data to ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
}

main().catch((err) => {
  console.error("Failed to fetch GitHub data:", err);
  process.exit(1);
});

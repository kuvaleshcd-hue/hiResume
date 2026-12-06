function extractGitHubUsername(usernameOrUrl = "") {
  let username = String(usernameOrUrl || "").trim();
  if (!username) return "";
  if (username.includes("github.com/")) {
    const match = username.match(/github\.com\/([a-zA-Z0-9_-]+)/);
    if (match) username = match[1];
  }
  return username.replace(/^@/, "").replace(/^GitHub:\s*/i, "").replace(/\/$/, "").trim();
}

function extractGitHubRepo(urlOrSlug = "") {
  const raw = String(urlOrSlug || "").trim();
  if (!raw) return null;

  // Accept full GitHub URLs (with optional .git, /tree/..., query/hash) or "owner/repo" slugs.
  const cleaned = raw
    .replace(/^GitHub:\s*/i, "")
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/^github\.com\//i, "")
    .split(/[?#]/)[0]
    .replace(/\/+$/, "");

  const match = cleaned.match(/^([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+?)(?:\.git)?(?:\/.*)?$/);
  if (!match) return null;

  return {
    owner: match[1],
    repo: match[2],
  };
}

/**
 * Fetch public GitHub profile and recent repository metadata to ground AI draft generation.
 */
async function fetchGitHubContext(usernameOrUrl) {
  const username = extractGitHubUsername(usernameOrUrl);
  if (!username) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);

  try {
    const headers = { "User-Agent": "SmartResume-Local-AI" };
    const [userRes, reposRes] = await Promise.all([
      fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
        headers,
        signal: controller.signal,
      }),
      fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=5`,
        { headers, signal: controller.signal }
      ),
    ]);

    const user = userRes.ok ? await userRes.json() : null;
    const repos = reposRes.ok ? await reposRes.json() : [];
    if (!user && (!Array.isArray(repos) || repos.length === 0)) return null;

    return {
      username,
      name: user?.name || username,
      bio: String(user?.bio || "").slice(0, 160),
      location: user?.location || "",
      blog: user?.blog || "",
      publicReposCount: user?.public_repos || 0,
      repos: Array.isArray(repos)
        ? repos.map((r) => ({
            name: r.name,
            description: String(r.description || "").slice(0, 140),
            language: r.language || "",
            stars: r.stargazers_count || 0,
            url: r.html_url || "",
            topics: Array.isArray(r.topics) ? r.topics.slice(0, 5) : [],
          }))
        : [],
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetch a single public GitHub repository's metadata, languages, and README excerpt.
 */
async function fetchGitHubRepoContext(urlOrSlug) {
  const parsed = extractGitHubRepo(urlOrSlug);
  if (!parsed) {
    const err = new Error(
      "Please enter a valid GitHub repository URL (e.g. https://github.com/username/repo)."
    );
    err.statusCode = 400;
    throw err;
  }

  const { owner, repo } = parsed;
  const repoApiBase = `https://api.github.com/repos/${encodeURIComponent(
    owner
  )}/${encodeURIComponent(repo)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const baseHeaders = { "User-Agent": "hi-Resume-AI" };
    const [repoRes, langRes, readmeRes] = await Promise.all([
      fetch(repoApiBase, { headers: baseHeaders, signal: controller.signal }),
      fetch(`${repoApiBase}/languages`, { headers: baseHeaders, signal: controller.signal }),
      fetch(`${repoApiBase}/readme`, {
        headers: { ...baseHeaders, Accept: "application/vnd.github.raw+json" },
        signal: controller.signal,
      }),
    ]);

    if (repoRes.status === 404) {
      const err = new Error(
        `GitHub repository "${owner}/${repo}" was not found or is private.`
      );
      err.statusCode = 404;
      throw err;
    }

    if (repoRes.status === 403 || repoRes.status === 429) {
      const err = new Error(
        "GitHub API rate limit reached. Please wait a minute and try again."
      );
      err.statusCode = 429;
      throw err;
    }

    if (!repoRes.ok) {
      const err = new Error(`Failed to fetch GitHub repository (${repoRes.status}).`);
      err.statusCode = 502;
      throw err;
    }

    const repoData = await repoRes.json();
    const langData = langRes.ok ? await langRes.json() : {};
    const rawReadme = readmeRes.ok ? await readmeRes.text() : "";

    const cleanedReadme = rawReadme
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
      .replace(/<img[^>]*>/gi, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 2400);

    const languages = Object.keys(langData || {}).slice(0, 8);

    return {
      owner,
      name: repoData.name || repo,
      fullName: repoData.full_name || `${owner}/${repo}`,
      url: repoData.html_url || `https://github.com/${owner}/${repo}`,
      homepage: String(repoData.homepage || "").trim(),
      description: String(repoData.description || "").trim(),
      primaryLanguage: repoData.language || "",
      languages,
      topics: Array.isArray(repoData.topics) ? repoData.topics.slice(0, 8) : [],
      stars: repoData.stargazers_count || 0,
      readmeExcerpt: cleanedReadme,
    };
  } catch (err) {
    if (err.name === "AbortError") {
      const timeoutErr = new Error("Timed out fetching repository details from GitHub.");
      timeoutErr.statusCode = 504;
      throw timeoutErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  extractGitHubUsername,
  extractGitHubRepo,
  fetchGitHubContext,
  fetchGitHubRepoContext,
};

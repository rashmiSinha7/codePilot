export interface WorkspaceFile {
  path: string;
  content: string;
  score: number;
  active: boolean;
}

const EXCLUDED_DIRECTORIES = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  ".venv",
  "venv",
  "__pycache__",
]);

const EXCLUDED_FILE_NAMES = new Set([
  ".npmrc",
  ".pypirc",
  ".netrc",
  ".dockerconfigjson",
  "credentials",
  "credentials.json",
  "credentials.yaml",
  "secrets.json",
  "secrets.yaml",
  "service-account.json",
  "id_rsa",
  "id_dsa",
  "id_ed25519",
  "known_hosts",
]);

const EXCLUDED_EXTENSIONS = new Set([
  ".7z",
  ".a",
  ".avi",
  ".class",
  ".cer",
  ".crt",
  ".der",
  ".dll",
  ".dylib",
  ".eot",
  ".exe",
  ".gif",
  ".gz",
  ".ico",
  ".jar",
  ".jpeg",
  ".jpg",
  ".jks",
  ".key",
  ".mp3",
  ".mp4",
  ".o",
  ".p12",
  ".pfx",
  ".pem",
  ".pdf",
  ".png",
  ".so",
  ".secrets",
  ".tar",
  ".tif",
  ".tiff",
  ".ttf",
  ".wav",
  ".webm",
  ".webp",
  ".woff",
  ".woff2",
  ".zip",
]);

const STOP_WORDS = new Set([
  "about",
  "after",
  "does",
  "explain",
  "file",
  "find",
  "from",
  "give",
  "have",
  "into",
  "make",
  "show",
  "that",
  "this",
  "what",
  "where",
  "with",
]);

export function isExcludedPath(relativePath: string): boolean {
  const segments = relativePath.split("/").map((segment) => segment.toLowerCase());
  const filename = segments[segments.length - 1] ?? "";
  const extension = filename.includes(".")
    ? filename.slice(filename.lastIndexOf("."))
    : "";

  return (
    segments.some((segment) => EXCLUDED_DIRECTORIES.has(segment)) ||
    filename === ".env" ||
    filename.endsWith(".env") ||
    filename.startsWith(".env.") ||
    filename.startsWith(".env-") ||
    EXCLUDED_FILE_NAMES.has(filename) ||
    EXCLUDED_EXTENSIONS.has(extension) ||
    filename.endsWith(".private")
  );
}

export function getSearchTerms(question: string): string[] {
  const normalized = question
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase();
  return Array.from(
    new Set(normalized.match(/[a-z0-9][a-z0-9_.-]{2,}/g) ?? [])
  ).filter((term) => !STOP_WORDS.has(term));
}

export function getRelevanceScore(
  path: string,
  content: string,
  terms: string[],
  active: boolean
): number {
  const normalizedPath = path.toLowerCase();
  const normalizedContent = content.toLowerCase();
  let score = active ? 12 : 0;

  for (const term of terms) {
    if (normalizedPath.includes(term)) {
      score += 8;
    }
    if (normalizedContent.includes(term)) {
      score += 2;
    }
  }

  return score;
}

export function selectRelevantFiles(
  candidates: WorkspaceFile[],
  terms: string[],
  maxFiles: number,
  maxContextChars: number,
  maxSnippetChars: number
): Array<{ file: WorkspaceFile; snippet: string }> {
  const selected: Array<{ file: WorkspaceFile; snippet: string }> = [];
  let totalChars = 0;

  for (const file of candidates) {
    if (selected.length >= maxFiles) {
      break;
    }

    const snippet = extractRelevantSnippet(
      file.content,
      terms,
      maxSnippetChars
    );
    const remaining = maxContextChars - totalChars - file.path.length;
    if (remaining <= 0) {
      break;
    }

    const boundedSnippet =
      snippet.length > remaining
        ? snippet.slice(0, remaining) + "\n[Context truncated]"
        : snippet;
    selected.push({ file, snippet: boundedSnippet });
    totalChars += file.path.length + boundedSnippet.length;
  }

  return selected;
}

function extractRelevantSnippet(
  content: string,
  terms: string[],
  maxChars: number
): string {
  if (content.length <= maxChars) {
    return content;
  }

  const lines = content.split(/\r?\n/);
  const matchingLines = new Set<number>();
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].toLowerCase();
    if (terms.some((term) => line.includes(term))) {
      for (
        let contextLine = Math.max(0, index - 2);
        contextLine <= Math.min(lines.length - 1, index + 2);
        contextLine += 1
      ) {
        matchingLines.add(contextLine);
      }
    }
  }

  if (matchingLines.size === 0) {
    return lines.slice(0, 100).join("\n").slice(0, maxChars);
  }

  const excerpts: string[] = [];
  let excerpt = "";
  for (const index of Array.from(matchingLines).sort((a, b) => a - b)) {
    const nextLine = `${index + 1}: ${lines[index]}`;
    if (excerpt.length + nextLine.length + 1 > maxChars) {
      if (excerpt) {
        excerpts.push(excerpt);
      }
      excerpt = "";
      if (excerpts.join("\n...\n").length + nextLine.length > maxChars) {
        break;
      }
    }
    excerpt += `${excerpt ? "\n" : ""}${nextLine}`;
  }
  if (excerpt) {
    excerpts.push(excerpt);
  }

  return excerpts.join("\n...\n");
}

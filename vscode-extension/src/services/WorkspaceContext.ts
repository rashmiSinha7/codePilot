import * as vscode from "vscode";
import * as path from "path";
import {
  getRelevanceScore,
  getSearchTerms,
  isExcludedPath,
  selectRelevantFiles,
  type WorkspaceFile,
} from "./retrieval";

const MAX_FILES_TO_SCAN = 250;
const MAX_FILE_BYTES = 100_000;
const MAX_FILES_TO_SEND = 8;
const MAX_CONTEXT_CHARS = 30_000;
const MAX_SNIPPET_CHARS = 6_000;

const EXCLUDED_DIRECTORIES = [
  ".git",
  "node_modules",
  "dist",
  "build",
  "coverage",
  ".next",
  ".venv",
  "venv",
  "__pycache__",
];

export class WorkspaceContext {
  async getRelevantContext(question: string): Promise<string> {
    if (!vscode.workspace.isTrusted) {
      throw new Error("Trust this workspace before sending its code to CodePilot.");
    }

    const folders = vscode.workspace.workspaceFolders;
    if (!folders?.length) {
      throw new Error("Please open a project in VS Code.");
    }

    const terms = getSearchTerms(question);
    const activeDocument = vscode.window.activeTextEditor?.document;
    const activeUri =
      activeDocument && isInsideWorkspace(activeDocument.uri, folders)
        ? activeDocument.uri
        : undefined;

    const uris = await vscode.workspace.findFiles(
      "**/*",
      `**/{${EXCLUDED_DIRECTORIES.join(",")}}/**`,
      MAX_FILES_TO_SCAN
    );

    if (activeUri && !uris.some((uri) => uri.toString() === activeUri.toString())) {
      uris.unshift(activeUri);
    }

    const candidates: WorkspaceFile[] = [];
    for (const uri of uris) {
      const relativePath = vscode.workspace
        .asRelativePath(uri)
        .replace(/\\/g, "/");
      if (isExcludedPath(relativePath)) {
        continue;
      }

      const openDocument = vscode.workspace.textDocuments.find(
        (document) => document.uri.toString() === uri.toString()
      );
      let content: string;
      if (openDocument) {
        content = openDocument.getText();
        if (Buffer.byteLength(content, "utf8") > MAX_FILE_BYTES) {
          continue;
        }
      } else {
        const stat = await vscode.workspace.fs.stat(uri);
        if (stat.size > MAX_FILE_BYTES) {
          continue;
        }

        const bytes = await vscode.workspace.fs.readFile(uri);
        if (bytes.includes(0)) {
          continue;
        }
        content = new TextDecoder("utf-8").decode(bytes);
      }

      const isActive = uri.toString() === activeUri?.toString();
      const score = getRelevanceScore(relativePath, content, terms, isActive);
      if (score > 0) {
        candidates.push({ path: relativePath, content, score, active: isActive });
      }
    }

    candidates.sort((a, b) => b.score - a.score);
    const selected = selectRelevantFiles(
      candidates,
      terms,
      MAX_FILES_TO_SEND,
      MAX_CONTEXT_CHARS,
      MAX_SNIPPET_CHARS
    );
    if (selected.length === 0) {
      return "No relevant workspace files were found for this question.";
    }

    return selected
      .map(({ file, snippet }) => `FILE: ${file.path}\n\n${snippet}`)
      .join("\n\n---\n\n");
  }
}

function isInsideWorkspace(
  uri: vscode.Uri,
  folders: readonly vscode.WorkspaceFolder[]
): boolean {
  return (
    uri.scheme === "file" &&
    folders.some((folder) => {
      const relative = path.relative(folder.uri.fsPath, uri.fsPath);
      return (
        relative === "" ||
        (!path.isAbsolute(relative) &&
          relative !== ".." &&
          !relative.startsWith(`..${path.sep}`))
      );
    })
  );
}

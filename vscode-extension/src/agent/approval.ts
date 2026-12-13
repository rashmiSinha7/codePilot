import * as path from "path";
import * as vscode from "vscode";
import type { FileChange } from "../api/client";

function validatePath(root: string, relativePath: string): string {
  if (
    path.isAbsolute(relativePath) ||
    relativePath.includes("\0") ||
    relativePath.includes("..")
  ) {
    throw new Error(`Invalid file path: ${relativePath}`);
  }

  const target = path.resolve(root, relativePath);
  const relative = path.relative(root, target);

  if (
    relative === ".." ||
    relative.startsWith(".." + path.sep) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`File outside workspace: ${relativePath}`);
  }

  return target;
}

export async function approveChanges(changes: FileChange[]): Promise<void> {
  const workspace = vscode.workspace.workspaceFolders?.[0];
  if (!workspace) {
    throw new Error("Open a workspace first");
  }

  if (changes.length === 0) {
    vscode.window.showInformationMessage("No file changes proposed.");
    return;
  }

  const seenPaths = new Set<string>();
  const prepared: Array<{
    uri: vscode.Uri;
    oldContent: string;
    change: FileChange;
    preview: vscode.TextDocument;
  }> = [];

  for (const change of changes) {
    const normalizedPath = path.normalize(change.path);
    if (seenPaths.has(normalizedPath)) {
      throw new Error(`Duplicate proposed file path: ${change.path}`);
    }
    seenPaths.add(normalizedPath);

    const target = validatePath(workspace.uri.fsPath, change.path);
    const uri = vscode.Uri.file(target);
    let oldContent = "";

    try {
      oldContent = await vscode.workspace.fs.readFile(uri).then(
        (bytes) => new TextDecoder().decode(bytes)
      );
    } catch {
      // The file does not exist yet.
    }

    const preview = await vscode.workspace.openTextDocument({
      language: "plaintext",
      content: change.content,
    });

    prepared.push({ uri, oldContent, change, preview });
  }

  for (const item of prepared) {
    if (item.oldContent === "") {
      try {
        await vscode.workspace.fs.stat(item.uri);
      } catch {
        const emptyOriginal = await vscode.workspace.openTextDocument({
          language: "plaintext",
          content: "",
        });
        await vscode.commands.executeCommand(
          "vscode.diff",
          emptyOriginal.uri,
          item.preview.uri,
          `CodePilot: New file ${item.change.path}`
        );
        continue;
      }
    }

    const original = await vscode.workspace.openTextDocument(item.uri);
    await vscode.commands.executeCommand(
      "vscode.diff",
      original.uri,
      item.preview.uri,
      `CodePilot: ${item.change.path}`
    );
  }

  const answer = await vscode.window.showWarningMessage(
    `Apply ${prepared.length} proposed file change(s)?`,
    { modal: true },
    "Apply Changes"
  );

  if (answer !== "Apply Changes") {
    vscode.window.showInformationMessage(
      "Changes rejected. Your files were not modified."
    );
    return;
  }

  for (const item of prepared) {
    let currentContent = "";
    try {
      currentContent = await vscode.workspace.fs.readFile(item.uri).then(
        (bytes) => new TextDecoder().decode(bytes)
      );
    } catch {
      currentContent = "";
    }

    if (currentContent !== item.oldContent) {
      throw new Error(
        `File changed during review: ${item.change.path}. Request a new proposal.`
      );
    }
  }

  const edit = new vscode.WorkspaceEdit();
  for (const item of prepared) {
    let exists = true;
    try {
      await vscode.workspace.fs.stat(item.uri);
    } catch {
      exists = false;
      edit.createFile(item.uri, {
        overwrite: false,
        ignoreIfExists: false,
      });
    }

    if (exists) {
      const document = await vscode.workspace.openTextDocument(item.uri);
      const fullRange = new vscode.Range(
        document.positionAt(0),
        document.positionAt(document.getText().length)
      );
      edit.replace(item.uri, fullRange, item.change.content);
    } else {
      edit.replace(
        item.uri,
        new vscode.Range(
          new vscode.Position(0, 0),
          new vscode.Position(0, 0)
        ),
        item.change.content
      );
    }
  }

  const applied = await vscode.workspace.applyEdit(edit);
  if (!applied) {
    throw new Error("VS Code could not apply the changes.");
  }

  vscode.window.showInformationMessage(
    "CodePilot: Changes applied successfully."
  );
}

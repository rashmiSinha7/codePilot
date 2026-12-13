import * as vscode from "vscode";

import { ChatViewProvider } from "./providers/ChatViewProvider";

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      ChatViewProvider.viewType,
      new ChatViewProvider(context)
    )
  );

  const disposable = vscode.commands.registerCommand(
    "codepilot.ask",
    async () => {
      try {
        await vscode.commands.executeCommand(
          "workbench.view.extension.codepilot"
        );
      } catch (error) {
        vscode.window.showErrorMessage(`CodePilot: ${String(error)}`);
      }
    }
  );

  context.subscriptions.push(disposable);
}

export function deactivate(): void {}

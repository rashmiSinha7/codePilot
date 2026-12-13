import * as vscode from "vscode";
import { randomBytes } from "crypto";

import { approveChanges } from "../agent/approval";
import { askAgent } from "../api/client";
import { WorkspaceContext } from "../services/WorkspaceContext";

export class ChatViewProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "codepilot.chatView";
  private readonly workspaceContext = new WorkspaceContext();

  constructor(private readonly context: vscode.ExtensionContext) {}

  resolveWebviewView(webviewView: vscode.WebviewView): void {
    const webview = webviewView.webview;
    webview.options = {
      enableScripts: true,
      localResourceRoots: [],
    };
    webview.html = this.getHtml(webview);

    const messageListener = webview.onDidReceiveMessage(
      async (message: unknown) => {
        if (
          !message ||
          typeof message !== "object" ||
          !("command" in message) ||
          message.command !== "ask" ||
          !("prompt" in message) ||
          typeof message.prompt !== "string"
        ) {
          return;
        }

        const prompt = message.prompt.trim();
        if (!prompt) {
          return;
        }

        try {
          const context = await this.workspaceContext.getRelevantContext(prompt);
          const result = await askAgent(prompt, context);
          await webview.postMessage({
            command: "response",
            response: result.message,
            changeCount: result.changes.length,
            pendingApproval: result.changes.length > 0,
          });

          if (result.changes.length > 0) {
            await approveChanges(result.changes);
            await webview.postMessage({ command: "complete" });
          }
        } catch (error) {
          await webview.postMessage({
            command: "error",
            error: String(error),
          });
        }
      }
    );

    this.context.subscriptions.push(messageListener);
  }

  private getHtml(webview: vscode.Webview): string {
    const nonce = getNonce();
    const csp = [
      "default-src 'none'",
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `script-src 'nonce-${nonce}'`,
    ].join("; ");

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>CodePilot Chat</title>
  <style>
    body {
      color: var(--vscode-foreground);
      background: var(--vscode-sideBar-background);
      font-family: var(--vscode-font-family);
      font-size: var(--vscode-font-size);
      padding: 0 12px 12px;
    }
    h2 { font-size: 1.15em; }
    #messages {
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin: 14px 0;
    }
    .message {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
      padding: 9px;
      border-radius: 4px;
      background: var(--vscode-textBlockQuote-background);
    }
    .user { border-left: 2px solid var(--vscode-textLink-foreground); }
    .assistant { border-left: 2px solid var(--vscode-focusBorder); }
    .error { color: var(--vscode-errorForeground); }
    #prompt {
      box-sizing: border-box;
      width: 100%;
      min-height: 84px;
      resize: vertical;
      color: var(--vscode-input-foreground);
      background: var(--vscode-input-background);
      border: 1px solid var(--vscode-input-border, transparent);
      padding: 8px;
      font: inherit;
    }
    button {
      width: 100%;
      margin-top: 8px;
      padding: 6px;
      color: var(--vscode-button-foreground);
      background: var(--vscode-button-background);
      border: none;
      cursor: pointer;
    }
    button:hover { background: var(--vscode-button-hoverBackground); }
    button:disabled { opacity: 0.6; cursor: wait; }
    #status { min-height: 1.4em; opacity: 0.8; margin-top: 6px; }
  </style>
</head>
<body>
  <h2>CodePilot AI</h2>
  <div id="messages" role="log" aria-live="polite"></div>
  <form id="chat-form">
    <textarea id="prompt" placeholder="Ask about your code..." aria-label="Message"></textarea>
    <button id="send" type="submit">Send</button>
  </form>
  <div id="status" role="status"></div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    const form = document.getElementById("chat-form");
    const prompt = document.getElementById("prompt");
    const send = document.getElementById("send");
    const messages = document.getElementById("messages");
    const status = document.getElementById("status");

    function addMessage(text, kind) {
      const item = document.createElement("div");
      item.className = "message " + kind;
      item.textContent = text;
      messages.appendChild(item);
      item.scrollIntoView({ block: "nearest" });
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const value = prompt.value.trim();
      if (!value || send.disabled) return;
      addMessage(value, "user");
      prompt.value = "";
      send.disabled = true;
      status.textContent = "CodePilot is thinking...";
      vscode.postMessage({ command: "ask", prompt: value });
    });

    window.addEventListener("message", (event) => {
      const data = event.data;
      if (!data || typeof data !== "object") return;
      if (data.command === "response") {
        addMessage(
          String(data.response || "No response."),
          "assistant"
        );
        if (data.changeCount > 0) {
          addMessage(
            data.changeCount + " proposed change(s). Review the diff and approve before applying.",
            "assistant"
          );
        }
        if (data.pendingApproval) {
          status.textContent = "Review the proposed changes in the diff editor...";
        } else {
          status.textContent = "";
          send.disabled = false;
          prompt.focus();
        }
      } else if (data.command === "complete") {
        status.textContent = "";
        send.disabled = false;
        prompt.focus();
      } else if (data.command === "error") {
        addMessage(String(data.error || "Request failed."), "error");
        status.textContent = "";
        send.disabled = false;
      }
    });
  </script>
</body>
</html>`;
  }
}

function getNonce(): string {
  return randomBytes(16).toString("base64");
}

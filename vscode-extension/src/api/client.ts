import * as http from "http";

const BACKEND_REQUEST_TIMEOUT_MS = 330_000;

export interface FileChange {
  path: string;
  content: string;
  explanation: string;
}

export interface AgentResponse {
  message: string;
  changes: FileChange[];
  requires_approval: boolean;
}

export async function askAgent(
  message: string,
  workspaceContext: string
): Promise<AgentResponse> {
  const body = JSON.stringify({
    message,
    workspace_context: workspaceContext,
  });

  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: "127.0.0.1",
        port: 8000,
        path: "/api/agent/chat",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (response) => {
        let responseBody = "";
        response.setEncoding("utf8");

        response.on("data", (chunk) => {
          responseBody += chunk;
        });

        response.on("end", () => {
          if (response.statusCode && response.statusCode >= 400) {
            reject(
              new Error(
                `Backend error ${response.statusCode}: ${responseBody}`
              )
            );
            return;
          }

          try {
            resolve(JSON.parse(responseBody) as AgentResponse);
          } catch {
            reject(new Error("Backend returned invalid JSON"));
          }
        });
      }
    );

    request.setTimeout(BACKEND_REQUEST_TIMEOUT_MS, () => {
      request.destroy(new Error("Backend request timed out"));
    });
    request.on("error", reject);
    request.end(body);
  });
}

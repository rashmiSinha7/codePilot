# CodePilot AI

CodePilot AI is a VS Code extension and Python backend for an approval-first coding agent.

## Project structure

```text
codepilot-ai/
├── ai-backend/
├── vscode-extension/
└── database/schema.sql
```

## Start the backend

```bash
cd ai-backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
# Copy ../.env.example to .env only if you have not already configured it.
# Ollama must be running locally with the configured model available.
uvicorn app.main:app --reload --port 8000
```

The default provider is local Ollama (`qwen3.5:4b`), so no Hugging Face token is needed.
To use Hugging Face instead, set `LLM_PROVIDER=huggingface` and configure `HF_TOKEN`.

Open <http://127.0.0.1:8000/docs>.

## Build and run the extension

```bash
cd vscode-extension
npm install
npm run compile
code --extensionDevelopmentPath="$PWD"
open -na "Visual Studio Code" --args --extensionDevelopmentPath="$PWD"
```

Open a workspace in VS Code. Select the CodePilot icon in the Activity Bar to open **CodePilot Chat**, enter a prompt, and select **Send**. CodePilot finds relevant workspace snippets and sends them with the prompt to the local backend. Proposed file changes open in VS Code's diff editor and still require explicit approval.

CodePilot searches workspace files for question-related terms and sends a small set of matching snippets, rather than uploading the full project. It excludes common generated folders, environment files, private-key files, binary files, and files over 100 KB; it scans at most 250 files and caps the context sent at eight files and 30,000 characters. VS Code's configured file-search exclusions are applied. CodePilot also requires the workspace to be trusted before reading files.

The **CodePilot: Open Chat** command and `Cmd+Shift+I` shortcut also open the chat view. The agent proposes complete file replacements, displays diffs, and only modifies files after explicit approval.

import express from "express";
import { randomUUID } from "crypto";
import { platform } from "os";
import { execSync } from "child_process";
import dotenv from "dotenv";
import { ProxyAgent, setGlobalDispatcher } from "undici";

dotenv.config();

// Configure proxy for corporate networks
const proxyUrl =
  process.env.HTTPS_PROXY || process.env.HTTP_PROXY || process.env.http_proxy;
if (proxyUrl) {
  const dispatcher = new ProxyAgent(proxyUrl);
  setGlobalDispatcher(dispatcher);
}

const app = express();
app.use(express.json());
app.use(express.static("public"));

const BCAI_URL = "https://bcai-test.web.boeing.com/bcai-public-api/conversation";

const SYSTEM_PROMPT = `You are a CLI command translator. The user will describe what they want to do in natural language, and you must respond with the shell commands for ALL three shells: PowerShell, Linux (bash), and macOS (zsh/bash).

Rules:
- Respond in EXACTLY this JSON format, no other text:
  {"powershell": "command here", "linux": "command here", "mac": "command here"}
- No explanation, no markdown, no code fences — just the JSON object.
- If the request is ambiguous, pick the most common interpretation.
- If the request cannot be translated into a safe shell command, respond with: {"error": "reason"}
- Never produce commands that are destructive without the user explicitly asking (e.g., rm -rf /, format disk).
- If the command is identical across platforms, still include all three fields.`;

app.post("/api/translate", async (req, res) => {
  const { query } = req.body;

  if (!query) {
    return res.status(400).json({ error: "Query is required" });
  }

  const pat = process.env.UDAL_TEST_PAT;
  if (!pat) {
    return res.status(500).json({ error: "UDAL_TEST_PAT not configured" });
  }

  try {
    const response = await fetch(BCAI_URL, {
      method: "POST",
      headers: {
        accept: "application/json",
        Authorization: `basic ${pat}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: query },
        ],
        conversation_mode: ["non-rag"],
        conversation_guid: randomUUID(),
        conversation_source: "shell-ai-web",
        stream: false,
        skip_db_save: true,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      return res.status(response.status).json({ error: text });
    }

    const data = await response.json();
    const raw =
      data.choices?.[0]?.message?.content ||
      data.message?.content ||
      data.content ||
      data.response;

    if (!raw) {
      return res.status(500).json({ error: "Unexpected response format" });
    }

    try {
      const commands = JSON.parse(raw.trim());
      if (commands.error) {
        return res.status(400).json({ error: commands.error });
      }
      res.json({ commands });
    } catch {
      // Fallback if model didn't return valid JSON
      res.json({ commands: { powershell: raw.trim(), linux: raw.trim(), mac: raw.trim() } });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/execute", (req, res) => {
  const { command } = req.body;

  if (!command) {
    return res.status(400).json({ error: "Command is required" });
  }

  try {
    const output = execSync(command, {
      encoding: "utf-8",
      shell: platform() === "win32" ? "powershell.exe" : "/bin/bash",
      timeout: 15000,
    });
    res.json({ output: output || "(no output)" });
  } catch (err) {
    res.json({
      output: err.stdout || err.stderr || err.message,
      exitCode: err.status,
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Shell AI running at http://localhost:${PORT}`);
});

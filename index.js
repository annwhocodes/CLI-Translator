#!/usr/bin/env node

import readlineSync from "readline-sync";
import { execSync } from "child_process";
import { platform } from "os";
import { randomUUID } from "crypto";
import dotenv from "dotenv";

dotenv.config();

const BCAI_URL = "https://bcai-test.web.boeing.com/bcai-public-api/conversation";

const SYSTEM_PROMPT = `You are a CLI command translator. The user will describe what they want to do in natural language, and you must respond with ONLY the shell command that accomplishes it. 

Rules:
- Respond with ONLY the command, no explanation, no markdown, no code fences.
- Target shell: ${platform() === "win32" ? "PowerShell" : "bash"}
- If the request is ambiguous, pick the most common interpretation.
- If the request cannot be translated into a safe shell command, respond with: ERROR: <reason>
- Never produce commands that are destructive without the user explicitly asking (e.g., rm -rf /, format disk).`;

async function callBCAI(query) {
  const pat = process.env.UDAL_TEST_PAT;

  if (!pat) {
    console.error(
      "Error: UDAL_TEST_PAT environment variable is not set.\n" +
        "Add it to your .env file: UDAL_TEST_PAT=your-token-here"
    );
    process.exit(1);
  }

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
      conversation_source: "shell-ai-cli",
      stream: false,
      skip_db_save: true,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`BCAI API error (${response.status}): ${text}`);
  }

  const data = await response.json();

  // Extract the assistant's reply from the response
  const message =
    data.choices?.[0]?.message?.content ||
    data.message?.content ||
    data.content ||
    data.response;

  if (!message) {
    throw new Error("Unexpected response format: " + JSON.stringify(data));
  }

  return message.trim();
}

async function main() {
  const query = process.argv.slice(2).join(" ");

  if (!query) {
    console.log("Usage: shell-ai <natural language description>");
    console.log('Example: shell-ai "find all .js files modified in the last 7 days"');
    process.exit(0);
  }

  console.log(`\nTranslating: "${query}"\n`);

  try {
    const command = await callBCAI(query);

    if (command.startsWith("ERROR:")) {
      console.error(command);
      process.exit(1);
    }

    console.log(`Command: ${command}\n`);

    const answer = readlineSync.question("Run this command? [y/N/e(dit)] ");

    if (answer.toLowerCase() === "y") {
      console.log("\n--- Output ---");
      try {
        execSync(command, {
          encoding: "utf-8",
          stdio: "inherit",
          shell: platform() === "win32" ? "powershell.exe" : "/bin/bash",
        });
      } catch (err) {
        process.exit(err.status || 1);
      }
    } else if (answer.toLowerCase() === "e") {
      const edited = readlineSync.question("Edit command: ", {
        defaultInput: command,
      });
      console.log("\n--- Output ---");
      try {
        execSync(edited, {
          encoding: "utf-8",
          stdio: "inherit",
          shell: platform() === "win32" ? "powershell.exe" : "/bin/bash",
        });
      } catch (err) {
        process.exit(err.status || 1);
      }
    } else {
      console.log("Cancelled.");
    }
  } catch (err) {
    console.error("Error:", err.message);
    process.exit(1);
  }
}

main();

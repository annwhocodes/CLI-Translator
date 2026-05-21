const chatArea = document.getElementById("chatArea");
const inputForm = document.getElementById("inputForm");
const queryInput = document.getElementById("queryInput");
const sendBtn = document.getElementById("sendBtn");

function addMessage(content, type) {
  const msg = document.createElement("div");
  msg.className = `message ${type}`;
  msg.innerHTML = `<div class="message-content">${content}</div>`;
  chatArea.appendChild(msg);
  chatArea.scrollTop = chatArea.scrollHeight;
  return msg;
}

function addCommandMessage(commands) {
  const msg = document.createElement("div");
  msg.className = "message bot";

  const id = "cmd-" + Date.now();

  msg.innerHTML = `
    <div class="message-content">
      <div class="tab-bar">
        <button class="tab active" data-tab="${id}" data-shell="powershell">⊞ PowerShell</button>
        <button class="tab" data-tab="${id}" data-shell="linux">🐧 Linux</button>
        <button class="tab" data-tab="${id}" data-shell="mac">🍎 macOS</button>
      </div>
      <div class="command-block" id="${id}">${escapeHtml(commands.powershell)}</div>
      <div class="command-actions">
        <button class="btn-run" id="${id}-run">▶ Run</button>
        <button class="btn-copy" id="${id}-copy">📋 Copy</button>
      </div>
    </div>
  `;

  chatArea.appendChild(msg);
  chatArea.scrollTop = chatArea.scrollHeight;

  // Store commands data
  const commandBlock = document.getElementById(id);
  commandBlock.dataset.powershell = commands.powershell;
  commandBlock.dataset.linux = commands.linux;
  commandBlock.dataset.mac = commands.mac;
  commandBlock.dataset.active = "powershell";

  // Tab switching
  msg.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const shell = tab.dataset.shell;
      const block = document.getElementById(tab.dataset.tab);

      // Update active tab
      msg.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");

      // Update command display
      block.textContent = block.dataset[shell];
      block.dataset.active = shell;
    });
  });

  // Run button
  document.getElementById(`${id}-run`).addEventListener("click", () => {
    const active = commandBlock.dataset.active;
    const cmd = commandBlock.dataset[active];
    runCommand(cmd);
  });

  // Copy button
  document.getElementById(`${id}-copy`).addEventListener("click", () => {
    const active = commandBlock.dataset.active;
    const cmd = commandBlock.dataset[active];
    copyCommand(cmd);
  });
}

function addOutputMessage(output, exitCode) {
  const status = exitCode ? `<span style="color:#ff5252">(exit code: ${exitCode})</span>` : "";
  const msg = document.createElement("div");
  msg.className = "message bot";
  msg.innerHTML = `
    <div class="message-content">
      Output: ${status}
      <div class="output-block">${escapeHtml(output)}</div>
    </div>
  `;
  chatArea.appendChild(msg);
  chatArea.scrollTop = chatArea.scrollHeight;
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

async function runCommand(command) {
  addMessage(`Running: <code>${escapeHtml(command)}</code>`, "user");
  const loading = addMessage('<div class="loading"></div>', "bot");

  try {
    const res = await fetch("/api/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command }),
    });
    const data = await res.json();
    loading.remove();
    addOutputMessage(data.output, data.exitCode);
  } catch (err) {
    loading.remove();
    addMessage(`Error: ${err.message}`, "bot");
  }
}

async function copyCommand(command) {
  try {
    await navigator.clipboard.writeText(command);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = command;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    document.body.removeChild(textarea);
  }
}

inputForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const query = queryInput.value.trim();
  if (!query) return;

  addMessage(escapeHtml(query), "user");
  queryInput.value = "";
  sendBtn.disabled = true;

  const loading = addMessage('<div class="loading"></div>', "bot");

  try {
    const res = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const data = await res.json();
    loading.remove();

    if (data.error) {
      addMessage(`Error: ${escapeHtml(data.error)}`, "bot");
    } else {
      addCommandMessage(data.commands);
    }
  } catch (err) {
    loading.remove();
    addMessage(`Error: ${err.message}`, "bot");
  }

  sendBtn.disabled = false;
  queryInput.focus();
});

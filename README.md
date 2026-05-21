# shell-ai

A CLI helper that translates natural language into shell commands using Google Gemini.

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file with your Gemini API key:

```
GEMINI_API_KEY=your-key-here
```

## Usage

```bash
node index.js "your natural language description"
```

### Examples

```bash
node index.js "find all .js files modified in the last 7 days"
node index.js "show disk usage sorted by size"
node index.js "compress the logs folder into a tar.gz"
node index.js "list all running node processes"
node index.js "rename all .txt files to .md in current directory"
```

## How it works

1. You describe what you want in plain English
2. The tool sends your description to Gemini and gets back a shell command
3. It shows you the command and asks for confirmation
4. You can:
   - Press `y` to run it
   - Press `e` to edit the command before running
   - Press `N` (or anything else) to cancel

## Options

The tool auto-detects your OS and generates commands for:
- **PowerShell** on Windows
- **bash** on macOS/Linux

## Global install (optional)

```bash
npm link
```

Then use it anywhere:

```bash
shell-ai "what ports are currently in use"
```

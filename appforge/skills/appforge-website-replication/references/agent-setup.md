# Agent setup and no-key workflow

## What is required

The skill uses capabilities already provided by the agent:
- A model that can follow multi-step instructions.
- Read/write access to the user's project directory.
- Browser automation or a browser connected through MCP.
- A terminal/build runner for local project checks, when available.

The skill itself requires no AppForge API key and makes no provider API calls.

The model still needs to be available. This can be through a signed-in coding-agent subscription, a local model server, or another arrangement supported by the chosen agent. If the agent has no browser or file access, the skill cannot manufacture those permissions.

## Install the skill

Extract the complete appforge-website-replication folder into the skills directory supported by the agent.

Common examples:
- Codex CLI: user-level ~/.agents/skills/ or project-level .agents/skills/.
- Claude Code: user-level ~/.claude/skills/ or project-level .claude/skills/.
- Other clients: follow their current Agent Skills documentation.

Restart or refresh the agent if its skill discovery process requires it. Confirm that the agent lists the skill before beginning the task.

## Connect Craft Anything (optional)

Craft Anything is an optional local inspection and project engine. It is not required for the skill to work.

If installed:
1. Check the installed CLI version.
2. Run its setup instructions.
3. Connect the local MCP server to the coding agent.
4. Inspect the exposed tool list.
5. Use only the website, evidence, project, build, and comparison tools required for the current task.

The standard upstream entry points are:
- craft-anything-cli setup
- craft-anything-cli commands
- craft-anything-cli mcp
- craft-anything-cli mcp --all-tools

The exact configuration file and command location vary by operating system and agent. Follow the official setup guide for the installed release.

## If Craft Anything is unavailable

Use the agent's native browser and coding tools. If Playwright is already installed, the optional script can capture a read-only audit:

~~~sh
node scripts/audit-site.mjs https://example.com ./reference-study --allow-origin=https://cdn.example.com
~~~

The script requires Playwright to be installed in the environment. Do not install packages or browser binaries without user approval. It captures one page at three widths, records first-fold and full-page screenshots, and blocks cross-origin resources by default. Add only explicitly approved public HTTPS asset origins with --allow-origin; each origin is DNS-checked and pinned. Run it for each authorized route and keep each output in a separate directory.

If there is no browser automation, ask the user to provide screenshots or connect a browser tool. Do not infer invisible states from a single screenshot.

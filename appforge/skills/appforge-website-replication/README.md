# AppForge Website Replication Skill

A portable Agent Skills package for evidence-based website reconstruction.

## What it does

The skill teaches a compatible AI coding agent to inspect an authorized reference website, document its layout and interactions, build an independent implementation, compare the result at desktop/tablet/mobile widths, and refine concrete differences.

It follows the Craft Anything workflow pattern — Study, Build, Check, Ready — while keeping AppForge's own instructions, templates, and validation criteria.

## No API key required

The package does not call the AppForge API and contains no API key. It works with the browser, terminal, filesystem, and coding-agent tools already available to the AI agent. The model itself still needs to be available through a signed-in agent subscription or a local model. A skill cannot add browser access to an agent that has no browser tools.

## Install

1. Download and extract the ZIP.
2. Keep the complete appforge-website-replication folder intact.
3. Place it in a skills directory supported by your agent.

Common locations:

- Codex CLI: ~/.agents/skills/appforge-website-replication/ or project-local .agents/skills/appforge-website-replication/.
- Claude Code: ~/.claude/skills/appforge-website-replication/ or project-local .claude/skills/appforge-website-replication/.
- Other agents: use the Agent Skills discovery directory documented by that product.

If your agent does not support Agent Skills, attach the full folder or paste SKILL.md into its context and make the references/ folder available.

## Start a task

Give the agent a request such as:

> Use the AppForge Website Replication skill to study and rebuild this website: https://example.com. Create an independent implementation in the current project, preserve existing work, and verify the result at desktop, tablet, and mobile sizes. Do not use paid API keys.

Then answer any permission or scope question it asks.

## Optional Craft Anything integration

If Craft Anything is installed locally, connect its CLI/MCP tools to the agent. The skill will discover the tools exposed by that installed release and use the relevant website, evidence, project, build, and comparison tools. See references/tool-catalog.md.

Without Craft Anything, use the agent's native browser tools or the included Playwright audit script. The skill remains usable; available evidence and automation depth depend on the agent's tools.

## Package contents

- SKILL.md — activation metadata and core workflow.
- references/ — detailed operating manuals, the full upstream 311-tool index, tool mapping, safety rules, QA and report templates.
- scripts/audit-site.mjs — optional read-only Playwright audit for one authorized public page.

## Important limits

This is an independent AppForge skill, not the Craft Anything application or its Rust engine. It does not bypass authentication, restrictions, or licensing. It does not guarantee that a website can be inspected or reproduced in full.

---
title: MCP Server and Vue Component Docs for Coding Agents
description: Connect your coding agent to Manga UI with the MCP server, a reusable skill, llms.txt, and component metadata with Vue examples.
---

# For agents

This kit is written agent-first: everything an agent needs is generated from the component sources and published in machine-readable form.

| What | Where |
|---|---|
| Index of the kit | [`/llms.txt`](/llms.txt) |
| Every API and example in one file | [`/llms-full.txt`](/llms-full.txt) |
| Machine-readable API (props, events, slots, exposed, tokens, demos) | [`/meta.json`](/meta.json), also `node_modules/vue-manga-ui/dist/meta.json` |
| MCP server | `vue-manga-ui-mcp` bin in the package |
| Skill | `skills/vue-manga-ui/SKILL.md` in the repo and the package |

## MCP server

Zero dependencies, stdio. Tools: `list_components`, `get_component { name }` (accepts `MButton`, `m-button` or `button`), `get_setup` (install, registration, all `--m-*` tokens).

Claude Code:

```sh
claude mcp add vue-manga-ui -- npx -y -p vue-manga-ui vue-manga-ui-mcp
```

Any MCP client (`.mcp.json` / `mcp.json`):

```json
{
  "mcpServers": {
    "vue-manga-ui": { "command": "npx", "args": ["-y", "-p", "vue-manga-ui", "vue-manga-ui-mcp"] }
  }
}
```

## Skill

```sh
npx skills add TAZAQ/manga-ui
```

or copy `skills/vue-manga-ui/` into your agent's skills folder (`~/.claude/skills/` for Claude Code). It tells the agent to look the API up first, wire the components in with `v-model` and native forms, and use the exported effects for custom elements.

## Working on the kit itself

The repo has an `AGENTS.md` (conventions), a project `.mcp.json`, and contributor skills in `.claude/skills/` (`add-component`, `release`). Decisions and known limits are GitHub issues labeled `note`.

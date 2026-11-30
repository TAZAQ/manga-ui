# For agents

This kit is written agent-first: everything an agent needs is generated from the component sources and published in machine-readable form.

| What | Where |
|---|---|
| Index of the kit | [`/llms.txt`](/llms.txt) |
| Every API and example in one file | [`/llms-full.txt`](/llms-full.txt) |
| Machine-readable API (props, events, slots, exposed, tokens, demos) | [`/meta.json`](/meta.json), also `node_modules/manga-vfx-ui/dist/meta.json` |
| MCP server | `manga-vfx-ui-mcp` bin in the package |
| Skill | `skills/manga-vfx-ui/SKILL.md` in the repo and the package |

## MCP server

Zero dependencies, stdio. Tools: `list_components`, `get_component { name }` (accepts `MButton`, `m-button` or `button`), `get_setup` (install, registration, all `--m-*` tokens).

Claude Code:

```sh
claude mcp add manga-vfx-ui -- npx -y -p github:TAZAQ/manga-vfx-ui-kit manga-vfx-ui-mcp
```

Any MCP client (`.mcp.json` / `mcp.json`):

```json
{
  "mcpServers": {
    "manga-vfx-ui": { "command": "npx", "args": ["-y", "-p", "manga-vfx-ui", "manga-vfx-ui-mcp"] }
  }
}
```

## Skill

```sh
npx skills add TAZAQ/manga-vfx-ui-kit
```

or copy `skills/manga-vfx-ui/` into your agent's skills folder (`~/.claude/skills/` for Claude Code). It tells the agent to look the API up first, wire the components in with `v-model` and native forms, and use the exported effects for custom elements.

## Working on the kit itself

The repo has an `AGENTS.md` (conventions), a project `.mcp.json`, and contributor skills in `.claude/skills/` (`add-component`, `release`). Decisions and known limits are GitHub issues labelled `note`.

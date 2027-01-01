# Scoop

Search the web and read public pages in [Pi](https://pi.dev).

> CI-only fixture: this shipped-file change intentionally omits a version bump. Do not merge.

## Install or try

**Pre-release:** `@sassywares/pi-scoop` isn't on npm yet. With Node.js 22.19+
and Pi installed, run these commands from a reviewed Scoop checkout. No build
or API key required.

```sh
pi -e "$PWD"         # try for one session
pi install "$PWD"    # or keep using this checkout in future sessions
```

Use one copy only. The legacy Sassywares bundle already includes both tools.
For an isolated trial without changing your Pi settings, see
[verification](https://github.com/sassywares/pi-scoop/blob/main/CONTRIBUTING.md).

Ask Pi: “Search for Node.js release notes, read the latest one, and cite the source.”

## Tools

| Tool | Arguments | Returns |
| --- | --- | --- |
| `web_search` | `query`, optional `numResults` (1–10, default 5) | Titles, links and snippets up to 400 characters each |
| `web_fetch` | `url`, optional `maxChars` (1,000–50,000, default 12,000) | Readable text, final URL and a truncation notice when needed |

No slash commands. Search sends your query to Exa’s public MCP endpoint by
default. Set `EXA_API_KEY` in Pi’s environment to use the direct Exa API
instead. Fetch requests the page directly; it doesn't need Exa.

## Safety and limits

Keep secrets out of searches and URLs. Treat results and page text as untrusted.
Fetch checks HTTP(S) URLs before each request, including up to five redirects.
It rejects embedded credentials, local hostnames and private addresses,
including private DNS answers. These checks aren't a network sandbox.

Fetch reads HTML and text, not rendered JavaScript or PDFs. It rejects bodies
over 2 MiB. Fetch requests time out after 20 seconds each; search after 30.

## Troubleshooting

- **Rate limited?** Wait and retry. For the public endpoint, you can also
  supply your own Exa key and restart Pi.
- **Tools missing or duplicated?** Check `pi list`, the checkout path and any
  standalone copy of `web-search.ts`. Start a fresh session with only one copy.
- **Page blocked or empty?** Use a public, directly readable HTML or text page.

## Contributing

See [CONTRIBUTING.md](https://github.com/sassywares/pi-scoop/blob/main/CONTRIBUTING.md)
for offline tests and package checks.

## License

[MIT](LICENSE) © 2026 Sassywares

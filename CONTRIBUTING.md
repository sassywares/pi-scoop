# Verify Scoop

Work from this repository alone. Use Node.js 22.19+ (the minimum for Pi
1.12.0), npm and `tar`. Pi supplies the two imports at runtime; following the
[Pi package guide](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/packages.md#declare-dependencies),
Scoop declares both as `*` peers. There is no build.

## Offline checks

For a one-time setup with registry access, install the tested peers locally:

```sh
npm install --no-save --package-lock=false --ignore-scripts @earendil-works/pi-coding-agent@1.12.0 typebox@1.3.27
```

Then run:

```sh
npm --offline test
npm --offline run smoke
```

The unit tests call both tool definitions with stubbed DNS and HTTP. The smoke
can also run **without** `node_modules` if a trusted `pi` is on `PATH` or
`PI_CLI` is the absolute path of Pi’s JavaScript CLI entry point. It packs
Scoop, checks the actual archive listing and manifest, extracts it, then runs
`pi install` on that local package. A temporary observer reads Pi’s tool list
at session start in RPC mode. No prompt is sent. A warning about no available
models is expected in the empty home.

The smoke discards the temporary home, agent settings and installation, and
leaves the verified `.tgz` in this directory. It prints the archive SHA-256.
Only `package.json`, `README.md`, `LICENSE` and `extensions/web-search.ts`
belong in the archive.

## Optional interactive check

With a trusted Pi executable and a POSIX shell, run from the checkout after
`npm run smoke`. This uses the extracted package, not the checkout:

```sh
(
  set -eu
  scratch=$(mktemp -d)
  trap 'rm -rf "$scratch"' EXIT
  version=$(node -p "require('./package.json').version")
  tar -xzf "sassywares-pi-scoop-${version}.tgz" -C "$scratch"
  cd "$scratch"
  export HOME="$scratch" PI_CODING_AGENT_DIR="$scratch/agent"
  pi install ./package
  pi --no-session
)
```

Interactive prompts need a model; use only an authorized test environment.
Ask Pi to fetch `https://example.org/` and confirm readable text, then ask it
to fetch `http://127.0.0.1/` and confirm refusal. Do not load the legacy
bundle alongside Scoop. Neither fetch needs an Exa key.

## Extraction baseline

Scoop starts at `0.1.0`, independent of the legacy bundle’s version.
The source was the local `sassywares/sassy-pi-extensions` checkout at
commit `4965f509f1844ebe93dedee65e4c6493020a676a` (bundle `0.4.10`).
Only these Git blobs were copied. Both matched the source working tree
byte for byte. The source `NOTICE` concerns other extensions, not Scoop.

| Path | SHA-256 at extraction |
| --- | --- |
| `extensions/web-search.ts` | `2594631acf1773683fb228c19d28569e7aa6280094338dc594ea8d739bdce410` |
| `LICENSE` | `3582d89c649cdd7b7eacd8e25e40548f42003825c341d026f306c58db4af7471` |

Compare with `shasum -a 256 extensions/web-search.ts LICENSE`. The original
checkout is not a build, test or runtime dependency.

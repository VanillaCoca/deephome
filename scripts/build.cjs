const { spawnSync } = require("node:child_process");

const args = process.argv.slice(2);
const bundlerSelected = args.some(arg => ["--webpack", "--turbopack", "--turbo"].includes(arg));

// On Windows the Turbopack PostCSS worker can exit before its IPC socket connects.
if (process.platform === "win32" && !bundlerSelected) args.unshift("--webpack");

const next = require.resolve("next/dist/bin/next");
const result = spawnSync(process.execPath, [next, "build", ...args], { stdio: "inherit" });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;

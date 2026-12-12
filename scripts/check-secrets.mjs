import { spawnSync } from "node:child_process";

// Git's extended regular expressions are intentionally restricted to known
// credential formats. No matched lines, filenames or hashes reach CI output.
const pattern = [
  "gh[pousr]_[A-Za-z0-9]{30,}",
  "github_pat_[A-Za-z0-9_]{50,}",
  "sb_secret_[A-Za-z0-9_-]{20,}",
  "(AKIA|ASIA)[A-Z0-9]{16}",
  "xox[baprs]-[0-9A-Za-z-]{16,}",
  "-----BEGIN (RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----",
].join("|");

const tree = spawnSync("git", ["grep", "-I", "-q", "-E", "-e", pattern, "HEAD"], { stdio: "ignore" });
const history = spawnSync("git", ["log", "--all", "-1", "--format=%H", "--no-notes", "-G", pattern], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "ignore"],
});

if (![0, 1].includes(tree.status) || history.status !== 0) {
  console.error("Credential scan could not complete.");
  process.exitCode = 2;
} else if (tree.status === 0 || history.stdout.trim()) {
  console.error("Credential pattern detected in tracked files or reachable Git history.");
  process.exitCode = 1;
} else {
  console.log("Credential pattern scan passed.");
}

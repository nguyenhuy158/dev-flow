import { run } from "herdr";
import { exec } from "./log.js";
import { HC, ENV, SENDER_ENV, SPACE_LABEL, TAB_LABEL, APP_LABEL, SESSION_LABEL, NEW_TAB_PREFIX, NEW_TAB_ID_BYTES, READY_POLL_MS, READY_TIMEOUT_MS, READY_STATUSES, AGENT_BINARIES } from "./config.js";

const randomHex = (bytes) => Array.from({ length: bytes * 2 }, () => Math.floor(Math.random() * 16).toString(16)).join("");

export const newTabId = () => NEW_TAB_PREFIX + randomHex(NEW_TAB_ID_BYTES);

export function targetsFor(pane, spaces) {
  const local = spaces.filter((space) => !space.machine);
  const home = local.find((space) => space.tabs.some((tab) => tab.id === pane.tab));
  if (!home) return [];
  const newTabs = [home, ...local.filter((space) => space !== home)].map((space) => ({ kind: "tab", space }));
  const joins = local.flatMap((space) => space.tabs.filter((tab) => tab.id !== pane.tab).map((tab) => ({ kind: "join", space, tab })));
  return [...newTabs, ...joins];
}

const shellQuote = (word) => `'${word.replaceAll("'", "'\\''")}'`;

const keptFlags = (argv, resumeWords) => {
  const kept = [];
  for (let i = 1; i < argv.length; i++) {
    if (resumeWords.includes(argv[i])) i++;
    else if (!resumeWords.some((word) => argv[i].startsWith(`${word}=`))) kept.push(argv[i]);
  }
  return kept;
};

const hcJson = async (args) => {
  const result = await exec(HC, [...args, "--json"]);
  if (result.code !== 0) throw new Error(result.stderr.trim() || `hc ${args[0]} failed`);
  return JSON.parse(result.stdout);
};

export async function resumePlan(address) {
  const info = await hcJson(["get", address]);
  const agent = AGENT_BINARIES[info.labels?.[APP_LABEL]];
  const session = info.labels?.[SESSION_LABEL];
  const running = info.foreground;
  if (!agent || !session || !running || running.pid === info.pid) return null;
  const words = [agent.bin, ...agent.resumeFlag, session, ...keptFlags(running.argv, agent.resumeWords)];
  return { agent, session, cwd: running.cwd || info.cwd, command: words.map(shellQuote).join(" ") };
}

const pause = (ms) => exec("sleep", [String(ms / 1000)]);

const waitReady = async (address, agent) => {
  for (let waited = 0; waited < READY_TIMEOUT_MS; waited += READY_POLL_MS) {
    await pause(READY_POLL_MS);
    const info = await hcJson(["get", address]);
    if (info.state !== "live") return false;
    const agentUp = info.foreground?.argv?.[0]?.includes(agent.bin);
    if (agentUp && READY_STATUSES.includes(info.status?.state)) return true;
  }
  return false;
};

export async function resumeElsewhere(plan, spaceId, tabId, oldPane) {
  const started = await hcJson(["run", "--bg", "--keep", "--no-parent", "--no-notify", "--cwd", plan.cwd, "--label", `${SPACE_LABEL}=${spaceId}`, "--label", `${TAB_LABEL}=${tabId}`]);
  const address = started.address;
  const sent = await exec(ENV, ["-u", SENDER_ENV, HC, "send", address, plan.command]);
  if (sent.code !== 0) throw new Error(`${address} opened but the resume command was not typed: ${sent.stderr.trim()}`);
  if (!(await waitReady(address, plan.agent))) throw new Error(`${plan.agent.bin} in ${address} did not come up; the old pane stays open`);
  run("pane.close", { pane: oldPane });
  run("pane.focus", { terminal: address });
  return address;
}

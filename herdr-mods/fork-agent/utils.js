import { exec } from "./log.js";
import { HELPER, HANDOFF_DIR, PYTHON, HC, APP_LABEL, SESSION_LABEL, AGENTS, HANDOFF_PROMPT } from "./config.js";

export const agentOf = (app) => AGENTS.find((agent) => agent.app === app);

export const sourceOf = (terminal) => {
  const agent = agentOf(terminal?.labels?.[APP_LABEL]);
  const session = terminal?.labels?.[SESSION_LABEL];
  return agent && session ? { agent, session } : null;
};

const keptFlags = (argv, resumeWords) => {
  const kept = [];
  for (let i = 1; i < argv.length; i++) {
    if (resumeWords.includes(argv[i])) i++;
    else kept.push(argv[i]);
  }
  return kept;
};

const runHelper = async (...args) => (await exec(PYTHON, [HELPER, ...args])).stdout.trim();

const runningFlags = async (address, source) => {
  const info = JSON.parse((await exec(HC, ["get", address, "--json"])).stdout);
  return info.foreground ? keptFlags(info.foreground.argv, source.agent.resumeWords) : [];
};

export async function forkArgv(address, source, target) {
  if (target.app === source.agent.app) {
    if (target.app === "omp") return [target.bin, ...target.fork(await runHelper("omp-copy", source.session))];
    const flags = target.app === "claude-code" ? await runningFlags(address, source) : [];
    return [target.bin, ...target.fork(source.session), ...flags];
  }
  const path = await runHelper("handoff", source.agent.app, source.session, HANDOFF_DIR);
  return [target.bin, HANDOFF_PROMPT(source.agent.name, path)];
}

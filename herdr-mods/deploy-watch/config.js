import { appHome } from "herdr";

const COMMAND = ["python3", `${appHome()}/mods/deploy-watch/deploy_watch.py`];

export const OVERLAY = {
  id: "deploy-watch",
  title: "Deploy watch",
  hint: "Latest release per service · rocket asks the release bot and shows its plan before you confirm",
  command: COMMAND,
  empty: "No release run found",
};

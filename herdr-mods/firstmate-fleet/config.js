import { appHome } from "herdr";

const ID = "firstmate-fleet";
const ROOT = appHome();

export const OVERLAY = {
  id: ID,
  title: "Firstmate Fleet",
  hint: "Quyết định đang chờ · Đang làm · Đã xong",
  command: ["python3", `${ROOT}/mods/${ID}/fleet.py`, `${ROOT}/data/${ID}/homes.json`],
  autoRefresh: true,
  empty: "Chưa cấu hình Firstmate home",
};

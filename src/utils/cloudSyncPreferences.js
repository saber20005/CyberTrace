import { auth } from "../firebase.js";
const KEY = "cybertrace_cloud_sync_opt_in";
export function cloudSyncEnabled(uid) {
  try { return localStorage.getItem(KEY + ":" + encodeURIComponent(uid)) === "yes"; } catch { return false; }
}
export function enableCloudSync(uid) {
  if (!auth.currentUser || auth.currentUser.uid !== uid) throw new Error("تغيّر الحساب.");
  localStorage.setItem(KEY + ":" + encodeURIComponent(uid), "yes");
}

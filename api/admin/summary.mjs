import process from "node:process";
import { verifyAdminToken, readBearerToken } from "../_lib/firebaseToken.mjs";
import { createAdminAccountCheck } from "../_lib/adminAccount.mjs";

export const makeAdminSummaryHandler = ({ env = process.env, fetcher = fetch, verify = verifyAdminToken } = {}) => async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("Vercel-CDN-Cache-Control", "no-store");
  res.setHeader("CDN-Cache-Control", "no-store");
  res.setHeader("Vary", "Authorization");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "method_not_allowed" });
  }
  const token = readBearerToken(req.headers?.authorization);
  if (!token) return res.status(401).json({ error: "unauthorized" });
  let identity;
  try { identity = await verify(token); }
  catch { return res.status(401).json({ error: "unauthorized" }); }
  if (!identity.admin) return res.status(403).json({ error: "forbidden" });
  try {
    if (env.VERCEL_ENV !== "production") throw Error("not-production");
    const { isCurrent } = await createAdminAccountCheck({ request: req, env, fetcher, token, uid: identity.uid });
    if (!await isCurrent()) return res.status(403).json({ error: "forbidden" });
  } catch {
    return res.status(503).json({ error: "admin_authorization_unavailable", metrics: null });
  }
  // Fail closed: CyberTrace scores are browser-local and cannot be treated as verified platform statistics.
  return res.status(200).json({
    status: "data_source_not_configured",
    metrics: null,
    message: "Verified admin access; trusted aggregate data is not yet available."
  });
};

export default makeAdminSummaryHandler();

import process from "node:process";
import { API, json, createAdminAccountCheck } from "../_lib/adminAccount.mjs";
import { buildCatalogOverview } from "../_lib/adminCatalog.mjs";
import { verifyAdminToken, readBearerToken } from "../_lib/firebaseToken.mjs";
import { readAuthAccountMetrics } from "../_lib/authMetrics.mjs";

const ammanDay = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Amman",year:"numeric",month:"2-digit",day:"2-digit"});
const iso = value => {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return undefined;
  const d = new Date(Number(value));
  return Number.isFinite(d.getTime()) ? d.toISOString() : undefined;
};
export function makeAuthMetricsHandler({env=process.env,fetcher=fetch,verify=verifyAdminToken}={}) {
  let cache, pending;
  return async function handler(req,res) {
    res.setHeader("Cache-Control","private, no-store, max-age=0");
    res.setHeader("Vercel-CDN-Cache-Control","no-store");
    res.setHeader("CDN-Cache-Control","no-store");
    res.setHeader("Vary","Authorization");
    res.setHeader("X-Content-Type-Options","nosniff");
    if (req.method !== "GET") {res.setHeader("Allow","GET");return res.status(405).json({error:"method_not_allowed"});}
    const token = readBearerToken(req.headers?.authorization);
    if (!token) return res.status(401).json({error:"unauthorized"});
    let identity;
    try {identity=await verify(token);} catch {return res.status(401).json({error:"unauthorized"});}
    if (identity.admin !== true) return res.status(403).json({error:"forbidden"});
    if (env.VERCEL_ENV !== "production" || env.ADMIN_AUTH_METRICS_ENABLED !== "true")
      return res.status(200).json({status:"data_source_not_configured",metrics:null});
    try {
      const { headers, isCurrent: currentAdmin } = await createAdminAccountCheck({ request: req, env, fetcher, token, uid: identity.uid });
      if(!await currentAdmin())return res.status(403).json({error:"forbidden"});
      const reply=metrics=>({status:"ready",metrics,catalog:buildCatalogOverview()});
      if(cache && Date.now()<cache.expires && ammanDay.format(Date.now())===ammanDay.format(Date.parse(cache.metrics.asOf)))
        return res.status(200).json(reply(cache.metrics));
      pending ??= readAuthAccountMetrics(async (size,token) => {
        const query = new URLSearchParams({maxResults:String(size),fields:"nextPageToken,users(localId,disabled,createdAt,lastLoginAt,providerUserInfo(providerId))"});
        if (token) query.set("nextPageToken",token);
        const result=await json(API+"batchGet?"+query,{headers},fetcher);
        if (result.users !== undefined && !Array.isArray(result.users)) throw Error("invalid-page");
        return {users:(result.users ?? []).map(u=>({uid:u.localId,disabled:u.disabled,
          metadata:{creationTime:iso(u.createdAt),lastSignInTime:iso(u.lastLoginAt)},
          providerData:u.providerUserInfo??[]})),pageToken:result.nextPageToken};
      }).then(metrics=>{cache={metrics,expires:Date.now()+60000};return metrics;}).finally(()=>{pending=undefined;});
      const metrics=await pending;
      if(!await currentAdmin())return res.status(403).json({error:"forbidden"});
      if(ammanDay.format(Date.now())!==ammanDay.format(Date.parse(metrics.asOf))){cache=undefined;throw Error("stale-day");}
      return res.status(200).json(reply(metrics));
    } catch {return res.status(503).json({error:"metrics_unavailable",metrics:null});}
  };
}
export default makeAuthMetricsHandler();

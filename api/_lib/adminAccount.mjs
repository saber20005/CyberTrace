import { Buffer } from "node:buffer";

const PROJECT = "cybertrace-48ab0";
const SCOPE = "https://www.googleapis.com/auth/cloud-platform";
export const API = "https://identitytoolkit.googleapis.com/v1/projects/" + PROJECT + "/accounts:";
export async function json(url, options = {}, fetcher = fetch) {
  const response = await fetcher(url, {...options, signal: AbortSignal.timeout(7000)});
  if (!response.ok) throw Error("upstream-failed");
  return response.json();
}
async function accessToken(subject, env, fetcher) {
  const audience = env.ADMIN_METRICS_WIF_AUDIENCE;
  const serviceAccount = env.ADMIN_METRICS_SERVICE_ACCOUNT;
  if (!/^\/\/iam\.googleapis\.com\/projects\/\d+\/locations\/global\/workloadIdentityPools\/[a-z0-9-]+\/providers\/[a-z0-9-]+$/.test(audience ?? "") ||
      !/^[a-z0-9-]+@cybertrace-48ab0\.iam\.gserviceaccount\.com$/.test(serviceAccount ?? "") ||
      typeof subject !== "string" || !subject) throw Error("wif-not-configured");
  const sts = await json("https://sts.googleapis.com/v1/token", {
    method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({audience,grant_type:"urn:ietf:params:oauth:grant-type:token-exchange",
      requested_token_type:"urn:ietf:params:oauth:token-type:access_token",
      subject_token_type:"urn:ietf:params:oauth:token-type:jwt",subject_token:subject,scope:SCOPE})
  },fetcher);
  if (!sts.access_token) throw Error("sts-failed");
  const credential = await json("https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/"+encodeURIComponent(serviceAccount)+":generateAccessToken", {
    method:"POST",headers:{Authorization:"Bearer "+sts.access_token,"Content-Type":"application/json"},
    body:JSON.stringify({scope:[SCOPE],lifetime:"600s"})
  },fetcher);
  if (!credential.accessToken) throw Error("credential-failed");
  return credential.accessToken;
}

// Called only after verifying the Firebase ID token and its project.
export async function createAdminAccountCheck({ request, env, fetcher, token, uid }) {
  const credential = await accessToken(request.headers["x-vercel-oidc-token"], env, fetcher);
  const headers = { Authorization: "Bearer " + credential, "Content-Type": "application/json" };
  const authTime = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")).auth_time;
  const isCurrent = async () => {
    const lookup = await json(API + "lookup?fields=users(localId,disabled,customAttributes,validSince)", {
      method: "POST", headers, body: JSON.stringify({ localId: [uid] })
    }, fetcher);
    const current = lookup.users?.[0];
    const validSince = Number(current?.validSince);
    return lookup.users?.length === 1 && current?.localId === uid && current.disabled !== true &&
      JSON.parse(current.customAttributes || "{}").admin === true &&
      typeof current.validSince === "string" && /^\d+$/.test(current.validSince) &&
      Number.isSafeInteger(validSince) && validSince >= 0 && Number.isSafeInteger(authTime) && authTime > validSince;
  };
  return { headers, isCurrent };
}

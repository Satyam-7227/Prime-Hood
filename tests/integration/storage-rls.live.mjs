#!/usr/bin/env node
/**
 * Controlled Production Supabase Storage Integration Test Suite
 *
 * Verifies live `storage.objects` RLS policies (010_storage_policies.sql) on
 * `product-assets` and `customer-memories` using 7 disposable `.invalid` users
 * and uniquely prefixed test objects, with guaranteed `try / finally` cleanup.
 *
 * Safeguards:
 * - Refuses to execute against live Supabase unless `--execute-live` is passed.
 * - Never logs passwords, service-role keys, DB credentials, JWTs, or TOTP secrets.
 * - Cleans up all test objects, `user_roles`, `public.users`, and `auth.users`
 *   in `finally`, even if setup or a middle scenario fails, then verifies 0 remain.
 *
 * Usage (from repository root `D:\Prime Hood`):
 *   node tests/integration/storage-rls.live.mjs --execute-live
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../..");
const ENV_PATH = path.join(REPO_ROOT, "apps", "web", ".env.local");
const WEB_PKG_JSON = path.join(REPO_ROOT, "apps", "web", "package.json");
const PSQL_PATH = "C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe";

const requireFromWeb = createRequire(WEB_PKG_JSON);
const { createClient } = requireFromWeb("@supabase/supabase-js");

// Minimal valid 1x1 transparent PNG (67 bytes)
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64"
);

// Alternate valid 1x1 black PNG for update/overwrite checks
const ALT_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64"
);

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Missing env file at ${filePath}`);
  }
  const env = {};
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    env[key] = val;
  }
  return env;
}

function redactError(err) {
  const msg = err instanceof Error ? err.message : String(err);
  return msg
    .replace(/sb_(secret|publishable)_[A-Za-z0-9_-]+/g, "[REDACTED_KEY]")
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "[REDACTED_DB_URI]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED_JWT]");
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RUN_ID_RE = /^storage-it-\d+-[0-9a-f]{8}$/;

function assertUuid(value, label) {
  assert.ok(typeof value === "string" && UUID_RE.test(value), `Invalid UUID for ${label}: ${value}`);
  return value;
}

function assertScopedStorageKey(bucket, key, { runId, productPrefix, allowedAuthIds }) {
  assert.ok(RUN_ID_RE.test(runId), `Unsafe runId format: ${runId}`);
  assert.ok(typeof key === "string" && key.length > 0, `Empty Storage key for ${bucket}`);
  assert.ok(
    !key.startsWith("/") && !key.includes("..") && !key.includes("*") && !key.includes("%"),
    `Unsafe Storage key pattern for ${bucket}: ${key}`
  );

  if (bucket === "product-assets") {
    assert.ok(
      key.startsWith(`${productPrefix}/`),
      `Scope guard blocked product-assets operation outside run prefix (${productPrefix}/): ${key}`
    );
    return key;
  }

  if (bucket === "customer-memories") {
    const firstSegment = key.split("/")[0];
    assert.ok(
      allowedAuthIds.includes(firstSegment),
      `Scope guard blocked customer-memories operation outside disposable user IDs: ${key}`
    );
    assert.ok(
      key.includes(runId),
      `Scope guard blocked customer-memories operation missing runId (${runId}): ${key}`
    );
    return key;
  }

  throw new Error(`Scope guard rejected unexpected bucket: ${bucket}`);
}

function assertScopedIdSet(ids, allowedSet, label) {
  assert.ok(Array.isArray(ids) && ids.length > 0, `Expected non-empty ${label} list`);
  for (const id of ids) {
    assertUuid(id, label);
    assert.ok(allowedSet.includes(id), `Scope guard blocked ${label} outside disposable registry: ${id}`);
  }
  return ids;
}

function formatStorageError(err) {
  if (!err || typeof err !== "object") return String(err);
  const parts = [];
  if (err.name) parts.push(`name=${err.name}`);
  if (err.status !== undefined) parts.push(`status=${err.status}`);
  if (err.statusCode !== undefined) parts.push(`statusCode=${err.statusCode}`);
  if (err.code !== undefined) parts.push(`code=${err.code}`);
  parts.push(`message="${redactError(err.message ?? err)}"`);
  return parts.join(" ");
}

function classifyStorageDenialError(err, contextMsg, { allowNotFound = false } = {}) {
  assert.ok(err, `${contextMsg}: expected Storage error, got ${err}`);

  const msg = redactError(err.message ?? String(err));
  const httpStatus = typeof err.status === "number" ? err.status : null;
  const apiStatusCode = err.statusCode != null ? String(err.statusCode) : "";
  const errCode = err.code != null ? String(err.code) : "";
  const details = formatStorageError(err);

  // Reject transport / network failures (must NOT count as authorization denial)
  const isNetworkFailure =
    err.name === "StorageUnknownError" ||
    (httpStatus === null && !/^\d{3}$/.test(apiStatusCode)) ||
    /fetch failed|econnrefused|enotfound|eai_again|etimedout|econnreset|socket|network/i.test(msg);
  assert.ok(!isNetworkFailure, `${contextMsg}: unexpected NETWORK/UNKNOWN error (${details})`);

  // Reject 5xx server failures (must NOT count as RLS denial)
  const isServerFailure =
    (httpStatus !== null && httpStatus >= 500) || /^5\d\d$/.test(apiStatusCode);
  assert.ok(!isServerFailure, `${contextMsg}: unexpected SERVER 5xx error (${details})`);

  const isExplicitAuthOrRls =
    httpStatus === 401 ||
    httpStatus === 403 ||
    apiStatusCode === "401" ||
    apiStatusCode === "403" ||
    errCode === "42501" ||
    (httpStatus === 400 &&
      /row-level security|violates.*policy|unauthorized|forbidden|permission denied|insufficient|invalid jwt|jwt|auth/i.test(
        msg
      ));

  const isRlsHiddenNotFound =
    allowNotFound &&
    (httpStatus === 404 ||
      apiStatusCode === "404" ||
      (httpStatus === 400 && /not[_ ]?found/i.test(msg)));

  assert.ok(
    isExplicitAuthOrRls || isRlsHiddenNotFound,
    `${contextMsg}: error was NOT an expected 401/403/RLS denial (${details})`
  );

  const kind = isExplicitAuthOrRls ? "401/403/RLS" : "404-RLS-HIDDEN";
  console.log(`  [DENIED:${kind}] ${contextMsg}: ${details}`);
  return { kind, details };
}

function decodeBase32(base32) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const cleaned = base32.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of cleaned) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateTotp(secretBase32, timestampMs = Date.now()) {
  const key = decodeBase32(secretBase32);
  const step = Math.floor(timestampMs / 1000 / 30);
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hmac = crypto.createHmac("sha1", key).update(counter).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1_000_000).padStart(6, "0");
}

function runReadOnlyDbQuery(dbUrl, sql) {
  if (!fs.existsSync(PSQL_PATH)) {
    throw new Error(`psql.exe not found at ${PSQL_PATH}`);
  }
  const parsed = new URL(dbUrl);
  const pgEnv = {
    ...process.env,
    PGHOST: parsed.hostname,
    PGPORT: parsed.port || "5432",
    PGDATABASE: parsed.pathname.replace(/^\//, "") || "postgres",
    PGUSER: decodeURIComponent(parsed.username),
    PGPASSWORD: decodeURIComponent(parsed.password),
    PGSSLMODE: "require",
    PGCLIENTENCODING: "UTF8",
  };
  return execFileSync(
    PSQL_PATH,
    ["-At", "-F", "|", "-v", "ON_ERROR_STOP=1", "-c", sql],
    { env: pgEnv, encoding: "utf8" }
  ).trim();
}

function newStatelessClient(supabaseUrl, key) {
  return createClient(supabaseUrl, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

async function resolvePublicUserId(adminDb, authUserId) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await adminDb
      .from("users")
      .select("id")
      .eq("auth_user_id", authUserId)
      .maybeSingle();
    if (error) {
      throw new Error(`Failed resolving public.users row: ${error.message}`);
    }
    if (data?.id) return data.id;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for public.users profile for auth user ${authUserId}`);
}

async function upgradeClientToAal2(client, label) {
  const { data: enrollData, error: enrollErr } = await client.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: `it-totp-${label}`,
  });
  assert.equal(enrollErr, null, `${label}: mfa.enroll failed: ${enrollErr?.message}`);
  assert.ok(enrollData?.id && enrollData?.totp?.secret, `${label}: missing TOTP enrollment data`);

  // Avoid 30-second boundary rollover
  const secInStep = Math.floor(Date.now() / 1000) % 30;
  if (secInStep >= 27) {
    await new Promise((r) => setTimeout(r, (31 - secInStep) * 1000));
  }

  const code = generateTotp(enrollData.totp.secret);
  const { error: verifyErr } = await client.auth.mfa.challengeAndVerify({
    factorId: enrollData.id,
    code,
  });
  assert.equal(verifyErr, null, `${label}: mfa.challengeAndVerify failed: ${verifyErr?.message}`);

  const { data: aalData, error: aalErr } =
    await client.auth.mfa.getAuthenticatorAssuranceLevel();
  assert.equal(aalErr, null, `${label}: getAuthenticatorAssuranceLevel failed: ${aalErr?.message}`);
  assert.equal(
    aalData?.currentLevel,
    "aal2",
    `${label}: expected AAL2 after TOTP verification, got ${aalData?.currentLevel}`
  );
}

async function listKeysRecursively(adminDb, bucket, prefix) {
  const found = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const { data, error } = await adminDb.storage
      .from(bucket)
      .list(prefix, { limit, offset });
    if (error) {
      throw new Error(
        `listKeysRecursively(${bucket}, ${prefix}) failed: ${formatStorageError(error)}`
      );
    }
    if (!Array.isArray(data) || data.length === 0) break;

    for (const entry of data) {
      const fullPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      // Storage virtual folder entries have id === null / undefined
      if (entry.id == null) {
        const nested = await listKeysRecursively(adminDb, bucket, fullPath);
        found.push(...nested);
      } else {
        found.push(fullPath);
      }
    }

    if (data.length < limit) break;
    offset += limit;
  }

  return found;
}

async function assertDeniedWrite(promise, contextMsg) {
  const { data, error } = await promise;
  assert.equal(
    data,
    null,
    `${contextMsg}: expected null data on denied write, got ${JSON.stringify(data)}`
  );
  return classifyStorageDenialError(error, contextMsg, { allowNotFound: false });
}

async function assertDeniedRead(promise, contextMsg, verifyExistsFn) {
  if (verifyExistsFn) {
    await verifyExistsFn();
  }
  const { data, error } = await promise;
  assert.equal(
    data,
    null,
    `${contextMsg}: expected null data on denied read`
  );
  return classifyStorageDenialError(error, contextMsg, { allowNotFound: true });
}

async function assertDeniedList(promise, contextMsg, verifyFolderNonEmptyFn) {
  await verifyFolderNonEmptyFn();
  const { data, error } = await promise;
  if (error) {
    return classifyStorageDenialError(error, contextMsg, { allowNotFound: false });
  }
  assert.ok(
    Array.isArray(data),
    `${contextMsg}: Storage error was null but list data was ${data === null ? "null" : typeof data}`
  );
  assert.equal(
    data.length,
    0,
    `${contextMsg}: unauthorized list exposed ${data.length} object(s): ${data.map((d) => d.name).join(",")}`
  );
  console.log(
    `  [DENIED:RLS-FILTERED-LIST] ${contextMsg}: error=null data=[] (verified legitimate owner lists non-empty folder)`
  );
  return { kind: "RLS-FILTERED-LIST", details: "error=null data=[]" };
}

async function assertDeniedDelete(promise, contextMsg, verifyIntactFn) {
  const { data, error } = await promise;
  if (error) {
    const res = classifyStorageDenialError(error, contextMsg, { allowNotFound: true });
    await verifyIntactFn();
    return res;
  }
  assert.ok(
    Array.isArray(data),
    `${contextMsg}: Storage error was null but delete data was ${data === null ? "null" : typeof data}`
  );
  assert.equal(
    data.length,
    0,
    `${contextMsg}: unauthorized delete removed ${data.length} object(s): ${JSON.stringify(data)}`
  );
  await verifyIntactFn();
  console.log(
    `  [DENIED:RLS-FILTERED-DELETE] ${contextMsg}: error=null data=[] (verified target object remains intact & downloadable)`
  );
  return { kind: "RLS-FILTERED-DELETE", details: "error=null data=[]" };
}

async function assertDeniedPublicHttp(url, contextMsg) {
  let res;
  try {
    res = await fetch(url);
  } catch (networkErr) {
    assert.fail(`${contextMsg}: unexpected network error during HTTP check: ${redactError(networkErr)}`);
  }
  const bodyText = redactError(await res.text());
  assert.ok(res.status < 500, `${contextMsg}: unexpected server ${res.status} error: ${bodyText}`);
  assert.notEqual(res.status, 200, `${contextMsg}: private object unexpectedly served at HTTP 200`);
  assert.ok(
    [400, 401, 403, 404].includes(res.status),
    `${contextMsg}: unexpected HTTP ${res.status} (expected 400/401/403/404): ${bodyText}`
  );
  console.log(`  [DENIED:HTTP-${res.status}] ${contextMsg}: ${bodyText}`);
}

async function assertDeniedPostgrestWrite(promise, contextMsg) {
  const { error, status, statusText } = await promise;
  assert.ok(error, `${contextMsg}: expected PostgREST error, got status=${status ?? "n/a"}`);
  const msg = redactError(error.message ?? String(error));
  const isNetwork =
    status == null ||
    /fetch failed|econnrefused|enotfound|eai_again|etimedout|socket|network/i.test(msg);
  assert.ok(!isNetwork, `${contextMsg}: unexpected network error (${msg})`);
  assert.ok(status < 500, `${contextMsg}: unexpected server ${status} (${statusText}): ${msg}`);
  const isAuthOrPriv =
    status === 401 ||
    status === 403 ||
    error.code === "42501" ||
    /permission denied|row-level security|insufficient|unauthorized/i.test(msg);
  assert.ok(
    isAuthOrPriv,
    `${contextMsg}: unexpected PostgREST failure status=${status} code=${error.code}: ${msg}`
  );
  console.log(
    `  [DENIED:POSTGREST] ${contextMsg}: status=${status} code=${error.code ?? "n/a"} message="${msg}"`
  );
}

async function run() {
  if (!process.argv.includes("--execute-live")) {
    console.log("SAFEGUARD: `--execute-live` flag not provided. No production calls made.");
    console.log("To run against the linked Supabase project after approval:");
    console.log("  node tests/integration/storage-rls.live.mjs --execute-live");
    process.exit(0);
  }

  const env = parseEnvFile(ENV_PATH);
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  const dbUrl = env.SUPABASE_DB_URL;

  assert.ok(supabaseUrl, "NEXT_PUBLIC_SUPABASE_URL is required");
  assert.ok(anonKey, "NEXT_PUBLIC_SUPABASE_ANON_KEY is required");
  assert.ok(serviceKey, "SUPABASE_SERVICE_ROLE_KEY is required");
  assert.ok(dbUrl, "SUPABASE_DB_URL is required");

  const runId = `storage-it-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
  const productPrefix = `_integration_tests/${runId}`;

  console.log(`=== PRIME.HOOD Live Storage Integration Suite (${runId}) ===`);

  const adminDb = newStatelessClient(supabaseUrl, serviceKey);
  const anonClient = newStatelessClient(supabaseUrl, anonKey);

  // Cleanup registry — populated BEFORE mutations so partial failures clean up completely
  const registry = {
    authUserIds: [],
    profileIds: [],
    roleIds: [],
    productAssetKeys: new Set(),
    customerMemoryKeys: new Set(),
  };

  const actorSpecs = [
    { key: "custA", label: "cust-a", role: null, targetStatus: "active" },
    { key: "custB", label: "cust-b", role: null, targetStatus: "active" },
    // Seeded while temporarily active so custSusp genuinely owns an existing private object before suspension
    { key: "custSusp", label: "cust-susp", role: null, targetStatus: "suspended" },
    { key: "staffInv", label: "staff-inv", role: "inventory", targetStatus: "active" },
    { key: "staffContent", label: "staff-content", role: "content", targetStatus: "active" },
    { key: "staffAdmin", label: "staff-admin", role: "admin", targetStatus: "active" },
    { key: "staffOwner", label: "staff-owner", role: "owner", targetStatus: "active" },
  ];

  const actors = {};
  const results = [];
  let primaryError = null;
  let cleanupErrors = [];
  const leftovers = [];

  const scopeCheck = (bucket, key) =>
    assertScopedStorageKey(bucket, key, {
      runId,
      productPrefix,
      allowedAuthIds: registry.authUserIds,
    });

  async function verifyObjectBytes(client, bucket, key, expectedBytes, contextMsg) {
    scopeCheck(bucket, key);
    const { data, error } = await client.storage.from(bucket).download(key);
    assert.equal(error, null, `${contextMsg}: expected readable object (${formatStorageError(error)})`);
    assert.ok(data, `${contextMsg}: missing Blob payload from storage download`);
    const actualBytes = Buffer.from(await data.arrayBuffer());
    assert.ok(actualBytes.equals(expectedBytes), `${contextMsg}: object byte content mismatch`);
  }

  async function verifyOwnerSeesFile(client, folder, filename, contextMsg) {
    const ownerAuthId = folder.split("/")[0];
    assert.ok(
      registry.authUserIds.includes(ownerAuthId),
      `Scope guard blocked list folder outside disposable users: ${folder}`
    );
    const { data, error } = await client.storage.from("customer-memories").list(folder, { limit: 100 });
    assert.equal(error, null, `${contextMsg}: owner list failed (${formatStorageError(error)})`);
    assert.ok(
      Array.isArray(data) && data.some((item) => item.name === filename),
      `${contextMsg}: expected owner to see "${filename}" in ${folder}`
    );
  }

  function recordResult(num, title, status, detail = "") {
    results.push({ num, title, status, detail });
    console.log(`[${status}] Scenario ${num}: ${title}${detail ? ` — ${detail}` : ""}`);
  }

  try {
    // ── Setup 7 disposable .invalid accounts + public.users + user_roles ─────
    console.log("Provisioning 7 disposable test users (@storage-test.invalid)...");
    for (const spec of actorSpecs) {
      const email = `it-${runId}-${spec.label}@storage-test.invalid`;
      const password = `Ph!${crypto.randomBytes(18).toString("base64url")}9a`;

      const { data: created, error: createErr } = await adminDb.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { name: `IT ${spec.label}` },
      });
      assert.equal(createErr, null, `createUser(${spec.label}) failed: ${createErr?.message}`);
      const authId = assertUuid(created.user.id, `authUserId(${spec.label})`);
      registry.authUserIds.push(authId);

      const profileId = assertUuid(
        await resolvePublicUserId(adminDb, authId),
        `profileId(${spec.label})`
      );
      registry.profileIds.push(profileId);

      const client = newStatelessClient(supabaseUrl, anonKey);
      const { error: signInErr } = await client.auth.signInWithPassword({ email, password });
      assert.equal(signInErr, null, `signInWithPassword(${spec.label}) failed: ${signInErr?.message}`);

      actors[spec.key] = {
        ...spec,
        email,
        authId,
        profileId,
        roleId: null,
        client,
      };
    }

    // Assign staff roles referencing public.users.id (after owner profile exists for assigned_by)
    const ownerProfileId = actors.staffOwner.profileId;
    for (const key of ["staffInv", "staffContent", "staffAdmin", "staffOwner"]) {
      const actor = actors[key];
      const { data: roleRow, error: roleErr } = await adminDb
        .from("user_roles")
        .insert({
          user_id: actor.profileId,
          role: actor.role,
          assigned_by: ownerProfileId,
        })
        .select("id")
        .single();
      assert.equal(roleErr, null, `assign role(${actor.role}) failed: ${roleErr?.message}`);
      actor.roleId = assertUuid(roleRow.id, `roleId(${actor.role})`);
      registry.roleIds.push(actor.roleId);
    }

    // Seed keys used across scenarios (every key verified within run prefix / disposable user IDs)
    const publicSampleKey = scopeCheck("product-assets", `${productPrefix}/sample-public.png`);
    const contentUploadKey = scopeCheck("product-assets", `${productPrefix}/content-upload.png`);
    const invBlockedKey = scopeCheck("product-assets", `${productPrefix}/inv-blocked.png`);
    const adminAal1Key = scopeCheck("product-assets", `${productPrefix}/admin-aal1-blocked.png`);
    const adminAal2Key = scopeCheck("product-assets", `${productPrefix}/admin-aal2.png`);
    const ownerAal1Key = scopeCheck("product-assets", `${productPrefix}/owner-aal1-blocked.png`);
    const ownerAal2Key = scopeCheck("product-assets", `${productPrefix}/owner-aal2.png`);

    const custADirectKey = scopeCheck(
      "customer-memories",
      `${actors.custA.authId}/stories/${runId}-direct.png`
    );
    const custAAnonKey = scopeCheck(
      "customer-memories",
      `${actors.custA.authId}/stories/${runId}-anon.png`
    );
    const custABadPathKey = scopeCheck(
      "customer-memories",
      `${actors.custA.authId}/${runId}-missing-category.png`
    );
    const custASignedKey = scopeCheck(
      "customer-memories",
      `${actors.custA.authId}/stories/${runId}-signed.png`
    );
    const custBPrivateKey = scopeCheck(
      "customer-memories",
      `${actors.custB.authId}/stories/${runId}-private-b.png`
    );
    const custAIntrudeKey = scopeCheck(
      "customer-memories",
      `${actors.custB.authId}/stories/${runId}-intrude.png`
    );
    const custSuspPreKey = scopeCheck(
      "customer-memories",
      `${actors.custSusp.authId}/stories/${runId}-pre-susp.png`
    );
    const custSuspKey = scopeCheck(
      "customer-memories",
      `${actors.custSusp.authId}/stories/${runId}-susp.png`
    );

    for (const k of [
      publicSampleKey,
      contentUploadKey,
      invBlockedKey,
      adminAal1Key,
      adminAal2Key,
      ownerAal1Key,
      ownerAal2Key,
    ]) {
      registry.productAssetKeys.add(scopeCheck("product-assets", k));
    }
    for (const k of [
      custADirectKey,
      custAAnonKey,
      custABadPathKey,
      custASignedKey,
      custBPrivateKey,
      custAIntrudeKey,
      custSuspPreKey,
      custSuspKey,
    ]) {
      registry.customerMemoryKeys.add(scopeCheck("customer-memories", k));
    }

    // Seed custSusp's pre-existing private file while active, then immediately suspend custSusp
    {
      const { error: preErr } = await actors.custSusp.client.storage
        .from("customer-memories")
        .upload(custSuspPreKey, TINY_PNG, { contentType: "image/png", upsert: false });
      assert.equal(preErr, null, `custSusp pre-suspension upload failed: ${preErr?.message}`);
      await verifyObjectBytes(
        actors.custSusp.client,
        "customer-memories",
        custSuspPreKey,
        TINY_PNG,
        "custSusp pre-suspension owner download"
      );

      assertScopedIdSet([actors.custSusp.profileId], registry.profileIds, "suspend profile");
      const { error: suspErr } = await adminDb
        .from("users")
        .update({ status: "suspended" })
        .eq("id", actors.custSusp.profileId);
      assert.equal(suspErr, null, `suspend custSusp failed: ${suspErr?.message}`);

      const { data: suspRow, error: suspCheckErr } = await adminDb
        .from("users")
        .select("status")
        .eq("id", actors.custSusp.profileId)
        .single();
      assert.equal(suspCheckErr, null, `confirm custSusp status failed: ${suspCheckErr?.message}`);
      assert.equal(suspRow?.status, "suspended", "Expected custSusp status to be suspended");
    }

    console.log("Provisioned 7 disposable users, assigned 4 staff roles, and seeded pre-suspension state.");

    // ── Scenario 3 & 1: Content staff upload + Anonymous public read ─────────
    {
      const { error: upErr } = await actors.staffContent.client.storage
        .from("product-assets")
        .upload(scopeCheck("product-assets", publicSampleKey), TINY_PNG, {
          contentType: "image/png",
          upsert: false,
        });
      assert.equal(upErr, null, `content upload publicSampleKey failed: ${upErr?.message}`);

      const publicHttpUrl = `${supabaseUrl}/storage/v1/object/public/product-assets/${publicSampleKey}`;
      const httpRes = await fetch(publicHttpUrl);
      assert.equal(httpRes.status, 200, `Expected HTTP 200 for public product-assets, got ${httpRes.status}`);
      const fetchedBytes = Buffer.from(await httpRes.arrayBuffer());
      assert.ok(fetchedBytes.equals(TINY_PNG), "Fetched public PNG bytes do not match uploaded bytes");

      await verifyObjectBytes(
        anonClient,
        "product-assets",
        publicSampleKey,
        TINY_PNG,
        "anon public product-assets SDK download"
      );

      recordResult(1, "Anonymous user can read a product-assets public object", "PASS");
    }

    // Seed Customer A file first via Customer A so Scenario 2 can verify anon blocked against live object
    {
      const { error: upAErr } = await actors.custA.client.storage
        .from("customer-memories")
        .upload(scopeCheck("customer-memories", custADirectKey), TINY_PNG, {
          contentType: "image/png",
          upsert: false,
        });
      assert.equal(upAErr, null, `custA direct upload failed: ${upAErr?.message}`);
    }

    // ── Scenario 2: Anonymous user cannot list or download customer-memories ──
    {
      await assertDeniedList(
        anonClient.storage.from("customer-memories").list(`${actors.custA.authId}/stories`),
        "anon list custA customer-memories folder",
        () =>
          verifyOwnerSeesFile(
            actors.custA.client,
            `${actors.custA.authId}/stories`,
            `${runId}-direct.png`,
            "custA folder control check for anon list"
          )
      );

      await assertDeniedRead(
        anonClient.storage.from("customer-memories").download(custADirectKey),
        "anon customer-memories download",
        () =>
          verifyObjectBytes(
            actors.custA.client,
            "customer-memories",
            custADirectKey,
            TINY_PNG,
            "custA object existence check for anon download"
          )
      );

      await assertDeniedWrite(
        anonClient.storage
          .from("customer-memories")
          .upload(scopeCheck("customer-memories", custAAnonKey), TINY_PNG, {
            contentType: "image/png",
          }),
        "anon customer-memories upload"
      );

      await assertDeniedPublicHttp(
        `${supabaseUrl}/storage/v1/object/public/customer-memories/${custADirectKey}`,
        "anon HTTP /public/ fetch on private customer-memories object"
      );

      recordResult(2, "Anonymous user cannot list or download customer-memories objects", "PASS");
    }

    // ── Scenario 3: Content staff upload, update, delete on product-assets ────
    {
      const scopedContentKey = scopeCheck("product-assets", contentUploadKey);
      const { error: insErr } = await actors.staffContent.client.storage
        .from("product-assets")
        .upload(scopedContentKey, TINY_PNG, { contentType: "image/png", upsert: false });
      assert.equal(insErr, null, `content staff insert failed: ${insErr?.message}`);

      const { error: updErr } = await actors.staffContent.client.storage
        .from("product-assets")
        .update(scopedContentKey, ALT_PNG, { contentType: "image/png" });
      assert.equal(updErr, null, `content staff update failed: ${updErr?.message}`);

      const { data: remData, error: remErr } = await actors.staffContent.client.storage
        .from("product-assets")
        .remove([scopedContentKey]);
      assert.equal(remErr, null, `content staff remove failed: ${remErr?.message}`);
      assert.equal(remData?.length, 1, "Expected content staff remove to delete 1 object");

      recordResult(3, "Authorized content staff can manage product assets", "PASS");
    }

    // ── Scenario 4: Inventory-only staff cannot upload, update, or delete ─────
    {
      // Upgrade inventory staff to AAL2 as well so denial proves role check, not missing MFA
      await upgradeClientToAal2(actors.staffInv.client, "staffInv");

      await assertDeniedWrite(
        actors.staffInv.client.storage
          .from("product-assets")
          .upload(scopeCheck("product-assets", invBlockedKey), TINY_PNG, {
            contentType: "image/png",
            upsert: false,
          }),
        "inventory upload"
      );

      await assertDeniedWrite(
        actors.staffInv.client.storage
          .from("product-assets")
          .upload(scopeCheck("product-assets", publicSampleKey), ALT_PNG, {
            contentType: "image/png",
            upsert: true,
          }),
        "inventory upsert overwrite"
      );

      await assertDeniedWrite(
        actors.staffInv.client.storage
          .from("product-assets")
          .update(scopeCheck("product-assets", publicSampleKey), ALT_PNG, {
            contentType: "image/png",
          }),
        "inventory update"
      );

      await assertDeniedDelete(
        actors.staffInv.client.storage
          .from("product-assets")
          .remove([scopeCheck("product-assets", publicSampleKey)]),
        "inventory staff remove product-assets",
        () =>
          verifyObjectBytes(
            anonClient,
            "product-assets",
            publicSampleKey,
            TINY_PNG,
            "publicSampleKey intact after inventory remove attempt"
          )
      );

      recordResult(4, "Inventory-only staff cannot upload, update, or delete product assets", "PASS");
    }

    // ── Scenario 5: Owner/Admin blocked at AAL1, allowed at AAL2 ─────────────
    {
      for (const [roleLabel, actor, aal1Key, aal2Key] of [
        ["admin", actors.staffAdmin, adminAal1Key, adminAal2Key],
        ["owner", actors.staffOwner, ownerAal1Key, ownerAal2Key],
      ]) {
        const { data: preAal } = await actor.client.auth.mfa.getAuthenticatorAssuranceLevel();
        assert.equal(preAal?.currentLevel, "aal1", `${roleLabel}: expected initial AAL1`);

        await assertDeniedWrite(
          actor.client.storage
            .from("product-assets")
            .upload(scopeCheck("product-assets", aal1Key), TINY_PNG, {
              contentType: "image/png",
              upsert: false,
            }),
          `${roleLabel} AAL1 upload`
        );
        await assertDeniedWrite(
          actor.client.storage
            .from("product-assets")
            .update(scopeCheck("product-assets", publicSampleKey), ALT_PNG, {
              contentType: "image/png",
            }),
          `${roleLabel} AAL1 update`
        );
        await assertDeniedDelete(
          actor.client.storage
            .from("product-assets")
            .remove([scopeCheck("product-assets", publicSampleKey)]),
          `${roleLabel} AAL1 remove product-assets`,
          () =>
            verifyObjectBytes(
              anonClient,
              "product-assets",
              publicSampleKey,
              TINY_PNG,
              `publicSampleKey intact after ${roleLabel} AAL1 remove`
            )
        );

        await upgradeClientToAal2(actor.client, roleLabel);

        const scopedAal2Key = scopeCheck("product-assets", aal2Key);
        const { error: up2Err } = await actor.client.storage
          .from("product-assets")
          .upload(scopedAal2Key, TINY_PNG, { contentType: "image/png", upsert: false });
        assert.equal(up2Err, null, `${roleLabel} AAL2 upload failed: ${up2Err?.message}`);

        const { error: upd2Err } = await actor.client.storage
          .from("product-assets")
          .update(scopedAal2Key, ALT_PNG, { contentType: "image/png" });
        assert.equal(upd2Err, null, `${roleLabel} AAL2 update failed: ${upd2Err?.message}`);

        const { data: rem2Data, error: rem2Err } = await actor.client.storage
          .from("product-assets")
          .remove([scopedAal2Key]);
        assert.equal(rem2Err, null, `${roleLabel} AAL2 remove failed: ${rem2Err?.message}`);
        assert.equal(rem2Data?.length, 1, `${roleLabel} AAL2 expected 1 deleted object`);
      }

      recordResult(5, "Owner/admin blocked at AAL1 and allowed at AAL2 on product-assets", "PASS");
    }

    // ── Scenario 6: Customer A reads own private file & rejects invalid path ──
    {
      await verifyOwnerSeesFile(
        actors.custA.client,
        `${actors.custA.authId}/stories`,
        `${runId}-direct.png`,
        "custA own folder list"
      );

      await verifyObjectBytes(
        actors.custA.client,
        "customer-memories",
        custADirectKey,
        TINY_PNG,
        "custA own file download"
      );

      await assertDeniedWrite(
        actors.custA.client.storage
          .from("customer-memories")
          .upload(scopeCheck("customer-memories", custABadPathKey), TINY_PNG, {
            contentType: "image/png",
          }),
        "custA upload missing category folder"
      );

      recordResult(6, "Customer A can upload and read their own private file", "PASS");
    }

    // ── Scenario 7: Customer A cannot read/overwrite/delete Customer B file ────
    {
      const { error: upBErr } = await actors.custB.client.storage
        .from("customer-memories")
        .upload(scopeCheck("customer-memories", custBPrivateKey), TINY_PNG, {
          contentType: "image/png",
          upsert: false,
        });
      assert.equal(upBErr, null, `custB upload failed: ${upBErr?.message}`);

      await assertDeniedList(
        actors.custA.client.storage
          .from("customer-memories")
          .list(`${actors.custB.authId}/stories`),
        "custA list custB private folder",
        () =>
          verifyOwnerSeesFile(
            actors.custB.client,
            `${actors.custB.authId}/stories`,
            `${runId}-private-b.png`,
            "custB folder control check for custA list"
          )
      );

      await assertDeniedRead(
        actors.custA.client.storage.from("customer-memories").download(custBPrivateKey),
        "custA download custB file",
        () =>
          verifyObjectBytes(
            actors.custB.client,
            "customer-memories",
            custBPrivateKey,
            TINY_PNG,
            "custB object existence check for custA download"
          )
      );

      await assertDeniedWrite(
        actors.custA.client.storage
          .from("customer-memories")
          .upload(scopeCheck("customer-memories", custAIntrudeKey), TINY_PNG, {
            contentType: "image/png",
          }),
        "custA upload into custB folder"
      );

      await assertDeniedWrite(
        actors.custA.client.storage
          .from("customer-memories")
          .upload(scopeCheck("customer-memories", custBPrivateKey), ALT_PNG, {
            contentType: "image/png",
            upsert: true,
          }),
        "custA overwrite custB file via upsert"
      );

      await assertDeniedWrite(
        actors.custA.client.storage
          .from("customer-memories")
          .update(scopeCheck("customer-memories", custBPrivateKey), ALT_PNG, {
            contentType: "image/png",
          }),
        "custA overwrite custB file via update"
      );

      await assertDeniedWrite(
        actors.custA.client.storage
          .from("customer-memories")
          .update(scopeCheck("customer-memories", custADirectKey), ALT_PNG, {
            contentType: "image/png",
          }),
        "custA client UPDATE on own customer-memories object (must be disabled)"
      );

      await assertDeniedDelete(
        actors.custA.client.storage
          .from("customer-memories")
          .remove([scopeCheck("customer-memories", custBPrivateKey)]),
        "custA remove custB private file",
        () =>
          verifyObjectBytes(
            actors.custB.client,
            "customer-memories",
            custBPrivateKey,
            TINY_PNG,
            "custB private file intact after custA attack"
          )
      );

      recordResult(7, "Customer A cannot read, overwrite, or delete Customer B file", "PASS");
    }

    // ── Scenario 8: Suspended customers cannot upload or delete private files ─
    {
      await assertDeniedWrite(
        actors.custSusp.client.storage
          .from("customer-memories")
          .upload(scopeCheck("customer-memories", custSuspKey), TINY_PNG, {
            contentType: "image/png",
            upsert: false,
          }),
        "suspended customer upload"
      );

      // Suspended owner must NOT be able to delete their own pre-existing private file,
      // and the file must remain intact and readable by its legitimate owner (custSusp).
      await assertDeniedDelete(
        actors.custSusp.client.storage
          .from("customer-memories")
          .remove([scopeCheck("customer-memories", custSuspPreKey)]),
        "suspended customer remove own pre-existing private file",
        () =>
          verifyObjectBytes(
            actors.custSusp.client,
            "customer-memories",
            custSuspPreKey,
            TINY_PNG,
            "custSusp pre-existing file remains intact & accessible to legitimate owner"
          )
      );

      // Suspended customer also cannot delete another user's private file
      await assertDeniedDelete(
        actors.custSusp.client.storage
          .from("customer-memories")
          .remove([scopeCheck("customer-memories", custBPrivateKey)]),
        "suspended customer remove custB private file",
        () =>
          verifyObjectBytes(
            actors.custB.client,
            "customer-memories",
            custBPrivateKey,
            TINY_PNG,
            "custB private file remains intact after suspended customer remove attempt"
          )
      );

      await assertDeniedPostgrestWrite(
        actors.custSusp.client
          .from("users")
          .update({ status: "active" })
          .eq("auth_user_id", actors.custSusp.authId),
        "suspended customer self-reactivation update on public.users"
      );

      const { data: stillSusp, error: stillSuspErr } = await adminDb
        .from("users")
        .select("status")
        .eq("id", actors.custSusp.profileId)
        .single();
      assert.equal(stillSuspErr, null, `verify suspended status failed: ${stillSuspErr?.message}`);
      assert.equal(stillSusp?.status, "suspended", "custSusp status changed unexpectedly");

      recordResult(
        8,
        "Suspended customers cannot upload or delete existing private objects (owner read intact)",
        "PASS"
      );
    }

    // ── Scenario 9: Direct vs createSignedUploadUrl owner_id behavior ────────
    {
      const scopedSignedKey = scopeCheck("customer-memories", custASignedKey);
      const { data: signedMeta, error: signErr } = await adminDb.storage
        .from("customer-memories")
        .createSignedUploadUrl(scopedSignedKey);
      assert.equal(signErr, null, `createSignedUploadUrl failed: ${signErr?.message}`);
      assert.ok(signedMeta?.token, "Missing signed upload token");

      const { error: upSignedErr } = await actors.custA.client.storage
        .from("customer-memories")
        .uploadToSignedUrl(scopedSignedKey, signedMeta.token, TINY_PNG, {
          contentType: "image/png",
        });
      assert.equal(upSignedErr, null, `uploadToSignedUrl failed: ${upSignedErr?.message}`);

      const sqlOwnerCheck =
        `SELECT name || '=' || COALESCE(owner_id, '<NULL>') ` +
        `FROM storage.objects WHERE bucket_id = 'customer-memories' ` +
        `AND name IN ('${custADirectKey}', '${custASignedKey}') ORDER BY name;`;
      const ownerRows = runReadOnlyDbQuery(dbUrl, sqlOwnerCheck).split(/\r?\n/).filter(Boolean);
      const ownerMap = Object.fromEntries(ownerRows.map((r) => r.split("=")));

      assert.equal(
        ownerMap[custADirectKey],
        actors.custA.authId,
        `Expected direct upload owner_id=${actors.custA.authId}, got ${ownerMap[custADirectKey]}`
      );
      const signedOwnerState =
        ownerMap[custASignedKey] === "<NULL>"
          ? "NULL"
          : ownerMap[custASignedKey] === actors.custA.authId
            ? "matches custA authId"
            : ownerMap[custASignedKey];

      // Customer A MUST be able to download and delete BOTH direct and signed uploads
      await verifyObjectBytes(
        actors.custA.client,
        "customer-memories",
        custASignedKey,
        TINY_PNG,
        "custA download signed upload"
      );

      // Customer B MUST still be blocked from signed upload
      await assertDeniedRead(
        actors.custB.client.storage.from("customer-memories").download(custASignedKey),
        "custB download custA signed upload",
        () =>
          verifyObjectBytes(
            actors.custA.client,
            "customer-memories",
            custASignedKey,
            TINY_PNG,
            "custA signed upload existence check"
          )
      );

      const { data: remDirect, error: remDirectErr } = await actors.custA.client.storage
        .from("customer-memories")
        .remove([scopeCheck("customer-memories", custADirectKey)]);
      assert.equal(remDirectErr, null, `custA remove direct upload failed: ${remDirectErr?.message}`);
      assert.equal(remDirect?.length, 1, "custA could not delete direct upload");

      const { data: remSigned, error: remSignedErr } = await actors.custA.client.storage
        .from("customer-memories")
        .remove([scopedSignedKey]);
      assert.equal(remSignedErr, null, `custA remove signed upload failed: ${remSignedErr?.message}`);
      assert.equal(remSigned?.length, 1, "custA could not delete signed upload");

      recordResult(
        9,
        "Verified owner_id behavior for direct vs createSignedUploadUrl uploads",
        "PASS",
        `direct owner_id=custA, signed owner_id=${signedOwnerState}; owner read+delete succeeded on both`
      );
    }
  } catch (err) {
    primaryError = err;
    console.error(`[FAIL] Test suite error: ${redactError(err)}`);
  } finally {
    console.log("Running guaranteed cleanup...");

    // 1. Sweep & remove all product-assets objects under this runId prefix
    try {
      const sweptProd = await listKeysRecursively(adminDb, "product-assets", productPrefix);
      const allProdKeys = [...new Set([...registry.productAssetKeys, ...sweptProd])].map((k) =>
        scopeCheck("product-assets", k)
      );
      if (allProdKeys.length > 0) {
        const { error: remProdErr } = await adminDb.storage
          .from("product-assets")
          .remove(allProdKeys);
        if (remProdErr) cleanupErrors.push(`product-assets remove: ${formatStorageError(remProdErr)}`);
      }
    } catch (e) {
      cleanupErrors.push(`product-assets cleanup: ${redactError(e)}`);
    }

    // 2. Sweep & remove all customer-memories objects under disposable user IDs
    try {
      const sweptMem = [];
      for (const authId of registry.authUserIds) {
        assertUuid(authId, "cleanup authUserId");
        sweptMem.push(...(await listKeysRecursively(adminDb, "customer-memories", authId)));
      }
      const allMemKeys = [...new Set([...registry.customerMemoryKeys, ...sweptMem])].map((k) =>
        scopeCheck("customer-memories", k)
      );
      if (allMemKeys.length > 0) {
        const { error: remMemErr } = await adminDb.storage
          .from("customer-memories")
          .remove(allMemKeys);
        if (remMemErr) {
          cleanupErrors.push(`customer-memories remove: ${formatStorageError(remMemErr)}`);
        }
      }
    } catch (e) {
      cleanupErrors.push(`customer-memories cleanup: ${redactError(e)}`);
    }

    // 3. Remove disposable user_roles FIRST (prevents assigned_by FK block when deleting owner)
    if (registry.profileIds.length > 0) {
      try {
        const scopedProfiles = assertScopedIdSet(
          registry.profileIds,
          registry.profileIds,
          "cleanup profileIds"
        );
        const { error: r1 } = await adminDb
          .from("user_roles")
          .delete()
          .in("user_id", scopedProfiles);
        if (r1) cleanupErrors.push(`user_roles delete by user_id: ${r1.message}`);

        const { error: r2 } = await adminDb
          .from("user_roles")
          .delete()
          .in("assigned_by", scopedProfiles);
        if (r2) cleanupErrors.push(`user_roles delete by assigned_by: ${r2.message}`);
      } catch (e) {
        cleanupErrors.push(`user_roles cleanup: ${redactError(e)}`);
      }
    }

    // 4. Delete all disposable auth.users (cascades public.users)
    for (const authId of registry.authUserIds) {
      try {
        assertUuid(authId, "deleteUser authId");
        const { error: delUserErr } = await adminDb.auth.admin.deleteUser(authId);
        if (delUserErr && !/not found/i.test(delUserErr.message)) {
          cleanupErrors.push(`deleteUser(${authId}): ${delUserErr.message}`);
        }
      } catch (e) {
        cleanupErrors.push(`deleteUser(${authId}): ${redactError(e)}`);
      }
    }

    // 5. Post-cleanup verification: collect exact category + non-secret identifier for anything remaining
    const seenLeftovers = new Set();
    const addLeftover = (category, identifier) => {
      const key = `${category}|${identifier}`;
      if (!seenLeftovers.has(key)) {
        seenLeftovers.add(key);
        leftovers.push({ category, identifier });
      }
    };

    try {
      const remProdAfter = await listKeysRecursively(adminDb, "product-assets", productPrefix);
      for (const k of remProdAfter) {
        addLeftover("storage.objects (product-assets)", `product-assets/${k}`);
      }

      for (const authId of registry.authUserIds) {
        const remMemAfter = await listKeysRecursively(adminDb, "customer-memories", authId);
        for (const k of remMemAfter) {
          addLeftover("storage.objects (customer-memories)", `customer-memories/${k}`);
        }
      }

      if (registry.profileIds.length > 0) {
        const { data: rolesByUser, error: rChk1 } = await adminDb
          .from("user_roles")
          .select("id, user_id, role")
          .in("user_id", registry.profileIds);
        if (rChk1) {
          cleanupErrors.push(`post-cleanup user_roles check: ${rChk1.message}`);
        } else {
          for (const r of rolesByUser ?? []) {
            addLeftover("user_roles", `id=${r.id} role=${r.role} user_id=${r.user_id}`);
          }
        }

        const { data: rolesByAssigner, error: rChk2 } = await adminDb
          .from("user_roles")
          .select("id, user_id, role, assigned_by")
          .in("assigned_by", registry.profileIds);
        if (rChk2) {
          cleanupErrors.push(`post-cleanup user_roles assigned_by check: ${rChk2.message}`);
        } else {
          for (const r of rolesByAssigner ?? []) {
            addLeftover(
              "user_roles",
              `id=${r.id} role=${r.role} user_id=${r.user_id} assigned_by=${r.assigned_by}`
            );
          }
        }

        const { data: profilesLeft, error: pChk } = await adminDb
          .from("users")
          .select("id, auth_user_id, email")
          .in("id", registry.profileIds);
        if (pChk) {
          cleanupErrors.push(`post-cleanup public.users check: ${pChk.message}`);
        } else {
          for (const u of profilesLeft ?? []) {
            addLeftover("public.users", `id=${u.id} auth_user_id=${u.auth_user_id} email=${u.email}`);
          }
        }
      }

      assert.ok(RUN_ID_RE.test(runId), `Unsafe runId during verification: ${runId}`);
      const safeAuthIds = registry.authUserIds.map((id) => assertUuid(id, "verify authId"));
      const safeProfileIds = registry.profileIds.map((id) => assertUuid(id, "verify profileId"));
      const safeRoleIds = registry.roleIds.map((id) => assertUuid(id, "verify roleId"));

      const sqlOrNull = (arr) =>
        arr.length > 0
          ? arr.map((id) => `'${id}'`).join(",")
          : "'00000000-0000-0000-0000-000000000000'";
      const authIdSql = sqlOrNull(safeAuthIds);
      const profileIdSql = sqlOrNull(safeProfileIds);
      const roleIdSql = sqlOrNull(safeRoleIds);

      const objRows = runReadOnlyDbQuery(
        dbUrl,
        `SELECT bucket_id || '|' || bucket_id || '/' || name || ' (id=' || id || ', owner_id=' || COALESCE(owner_id, '<NULL>') || ')' ` +
          `FROM storage.objects ` +
          `WHERE (bucket_id = 'product-assets' AND name LIKE '${productPrefix}/%') ` +
          `   OR (bucket_id = 'customer-memories' AND (split_part(name, '/', 1) IN (${authIdSql}) OR name LIKE '%${runId}%')) ` +
          `ORDER BY bucket_id, name;`
      )
        .split(/\r?\n/)
        .filter(Boolean);
      for (const line of objRows) {
        const sepIdx = line.indexOf("|");
        const bucketId = line.slice(0, sepIdx);
        const ident = line.slice(sepIdx + 1);
        addLeftover(`storage.objects (${bucketId})`, ident);
      }

      const roleRows = runReadOnlyDbQuery(
        dbUrl,
        `SELECT 'id=' || id || ' role=' || role || ' user_id=' || user_id || ' assigned_by=' || COALESCE(assigned_by::text, '<NULL>') ` +
          `FROM public.user_roles ` +
          `WHERE user_id IN (${profileIdSql}) OR assigned_by IN (${profileIdSql}) OR id IN (${roleIdSql}) ` +
          `ORDER BY id;`
      )
        .split(/\r?\n/)
        .filter(Boolean);
      for (const ident of roleRows) {
        addLeftover("user_roles", ident);
      }

      const userRows = runReadOnlyDbQuery(
        dbUrl,
        `SELECT 'id=' || id || ' auth_user_id=' || COALESCE(auth_user_id::text, '<NULL>') || ' email=' || COALESCE(email, '<NULL>') ` +
          `FROM public.users ` +
          `WHERE id IN (${profileIdSql}) OR auth_user_id IN (${authIdSql}) OR email LIKE 'it-${runId}-%@storage-test.invalid' ` +
          `ORDER BY id;`
      )
        .split(/\r?\n/)
        .filter(Boolean);
      for (const ident of userRows) {
        addLeftover("public.users", ident);
      }

      const authRows = runReadOnlyDbQuery(
        dbUrl,
        `SELECT 'id=' || id || ' email=' || COALESCE(email, '<NULL>') ` +
          `FROM auth.users ` +
          `WHERE id IN (${authIdSql}) OR email LIKE 'it-${runId}-%@storage-test.invalid' ` +
          `ORDER BY id;`
      )
        .split(/\r?\n/)
        .filter(Boolean);
      for (const ident of authRows) {
        addLeftover("auth.users", ident);
      }
    } catch (e) {
      cleanupErrors.push(`post-cleanup verification: ${redactError(e)}`);
    }
  }

  console.log(`\nSummary: ${results.length}/9 scenarios completed.`);

  if (leftovers.length > 0) {
    console.error(
      `\n[FAIL] CLEANUP INCOMPLETE — MANUAL CLEANUP REQUIRED (${leftovers.length} leftover artifact(s)):`
    );
    for (const item of leftovers) {
      console.error(`  - [${item.category}] ${item.identifier}`);
    }
  }

  if (cleanupErrors.length > 0) {
    console.error(
      `\n[FAIL] CLEANUP ERRORS DETECTED — MANUAL CLEANUP REQUIRED (${cleanupErrors.length}):`
    );
    for (const errMsg of cleanupErrors) {
      console.error(`  - ${errMsg}`);
    }
  }

  if (leftovers.length > 0 || cleanupErrors.length > 0) {
    console.error("\nSUITE STATUS: FAILED (MANUAL CLEANUP REQUIRED)");
    process.exit(1);
  }

  console.log(
    "Cleanup verified: 0 storage.objects, 0 user_roles, 0 public.users, 0 auth.users remain."
  );

  if (primaryError) {
    console.error("\nSUITE STATUS: FAILED");
    process.exit(1);
  }

  console.log("\nSUITE STATUS: PASSED");
}

run().catch((err) => {
  console.error(`Fatal error: ${redactError(err)}`);
  process.exit(1);
});

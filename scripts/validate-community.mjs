#!/usr/bin/env node
// Copyright (c) 2026 许强 (Xu Qiang). All rights reserved.
// Author: 许强 (Xu Qiang)
// SPDX-FileCopyrightText: 2026 许强 (Xu Qiang)
// SPDX-License-Identifier: LicenseRef-Xirang-Proprietary-1.0
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const FOUNDATION_PACKAGES = new Set([
  "corporate",
  "party",
  "item-master",
  "uom",
  "geo",
  "erp-settings",
  "phone",
]);

export const BUILTIN_CONTRACT_PACKAGES = new Set([
  "call",
  "connectortrial-contract",
  "field-contract",
  "gl-contract",
  "lead-contract",
  "messaging-contract",
  "plan-contract",
  "stock-contract",
]);

const ED25519_SPKI_PREFIX = Buffer.from("302a300506032b6570032100", "hex");
const FORBIDDEN_LICENSE_RE = new RegExp("SPDX-License-Identifier:\\s*(?:Apa" + "che-2\\.0|MIT|BSD|GPL)", "i");
const FORBIDDEN_AGENT_RE = new RegExp("Anthr" + "opic|Clau" + "de(?:\\s+Code|-3|-4)", "i");

function unquote(raw) {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return s.slice(1, -1);
  }
  return s;
}

export function parseSimpleYaml(text) {
  const root = {};
  let currentKey = null;
  let currentMode = null;

  for (const rawLine of text.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const indent = rawLine.match(/^\s*/)[0].length;

    if (indent === 0) {
      const m = trimmed.match(/^([A-Za-z0-9_.-]+):(?:\s*(.*))?$/);
      if (!m) continue;
      const [, key, rest = ""] = m;
      const val = rest.trim();
      if (val === "") {
        currentKey = key;
        currentMode = null;
        root[key] = null;
      } else if (val === "[]") {
        root[key] = [];
        currentKey = null;
        currentMode = null;
      } else if (val === "{}") {
        root[key] = {};
        currentKey = null;
        currentMode = null;
      } else if (val.startsWith("[") && val.endsWith("]")) {
        const inner = val.slice(1, -1).trim();
        root[key] = inner ? inner.split(",").map((x) => unquote(x)) : [];
        currentKey = null;
        currentMode = null;
      } else {
        root[key] = unquote(val);
        currentKey = null;
        currentMode = null;
      }
      continue;
    }

    if (!currentKey) continue;
    if (trimmed.startsWith("- ")) {
      if (currentMode !== "array") {
        root[currentKey] = [];
        currentMode = "array";
      }
      const itemText = trimmed.slice(2).trim();
      if (itemText.startsWith("{") && itemText.endsWith("}")) {
        const obj = {};
        for (const part of itemText.slice(1, -1).split(",")) {
          const idx = part.indexOf(":");
          if (idx > 0) {
            obj[part.slice(0, idx).trim()] = unquote(part.slice(idx + 1));
          }
        }
        root[currentKey].push(obj);
      } else if (itemText.includes(": ")) {
        const idx = itemText.indexOf(": ");
        root[currentKey].push({ [itemText.slice(0, idx).trim()]: unquote(itemText.slice(idx + 2)) });
      } else {
        root[currentKey].push(unquote(itemText));
      }
    } else {
      const m = trimmed.match(/^([A-Za-z0-9_.-]+):(?:\s*(.*))?$/);
      if (m) {
        if (currentMode === null) {
          root[currentKey] = {};
          currentMode = "object";
        }
        if (currentMode === "object") {
          const [, subKey, subRest = ""] = m;
          const subVal = subRest.trim();
          if (subVal.startsWith("[") && subVal.endsWith("]")) {
            const inner = subVal.slice(1, -1).trim();
            root[currentKey][subKey] = inner ? inner.split(",").map((x) => unquote(x)) : [];
          } else if (subVal !== "") {
            root[currentKey][subKey] = unquote(subVal);
          }
        }
      }
    }
  }
  return root;
}

export function deriveEd25519Fingerprint(pubBase64Url) {
  const normalized = String(pubBase64Url || "").trim().replace(/=+$/, "");
  const raw = Buffer.from(normalized, "base64url");
  if (raw.length !== 32) {
    throw new Error(`Ed25519 public key must decode to 32 bytes (got ${raw.length})`);
  }
  const spki = Buffer.concat([ED25519_SPKI_PREFIX, raw]);
  const keyObj = crypto.createPublicKey({ key: spki, format: "der", type: "spki" });
  if (keyObj.asymmetricKeyType !== "ed25519") {
    throw new Error(`Unexpected asymmetric key type: ${keyObj.asymmetricKeyType}`);
  }
  const digestHex = crypto.createHash("sha256").update(raw).digest("hex");
  return `ed25519:sha256:${digestHex.slice(0, 32)}`;
}

function requiredPkgId(reqSpec) {
  const s = String(reqSpec || "").trim();
  const at = s.indexOf("@");
  return at > 0 ? s.slice(0, at).trim() : s;
}

function walkFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === ".git" || ent.name === "node_modules") continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkFiles(full, out);
    } else if (ent.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function checkCopyrightHeader(relPath, content, errors) {
  const ext = path.extname(relPath);
  if (![".yaml", ".yml", ".mjs", ".js", ".sh"].includes(ext)) return;
  const prefix = ext === ".mjs" || ext === ".js" ? "//" : "#";
  let lines = content.split(/\r?\n/);
  if (lines[0]?.startsWith("#!")) {
    lines = lines.slice(1);
  }
  const expected = [
    `${prefix} Copyright (c) 2026 许强 (Xu Qiang). All rights reserved.`,
    `${prefix} Author: 许强 (Xu Qiang)`,
    `${prefix} SPDX-FileCopyrightText: 2026 许强 (Xu Qiang)`,
    `${prefix} SPDX-License-Identifier: LicenseRef-Xirang-Proprietary-1.0`,
  ];
  for (let i = 0; i < expected.length; i++) {
    if (lines[i] !== expected[i]) {
      errors.push(`${relPath}: missing or malformed 4-line proprietary copyright header at line ${i + 1}`);
      break;
    }
  }
}

export function validateCommunity({ rootDir, checkOnly = false } = {}) {
  const errors = [];
  const allFiles = walkFiles(rootDir);

  for (const full of allFiles) {
    const rel = path.relative(rootDir, full).replace(/\\/g, "/");
    const ext = path.extname(rel);
    if ([".yaml", ".yml", ".mjs", ".js", ".sh", ".json", ".md"].includes(ext)) {
      const content = fs.readFileSync(full, "utf8");
      checkCopyrightHeader(rel, content, errors);
      if (FORBIDDEN_LICENSE_RE.test(content)) {
        errors.push(`${rel}: contains forbidden open-source SPDX license grant`);
      }
      const isLegalDoc = ["LICENSE", "COPYRIGHT", "TRADEMARKS.md", "README.md"].includes(rel) || rel.endsWith("/LICENSE");
      if (!isLegalDoc && FORBIDDEN_AGENT_RE.test(content)) {
        errors.push(`${rel}: contains forbidden third-party AI vendor reference`);
      }
    }
  }

  const packagesDir = path.join(rootDir, "packages");
  const contractPackages = new Set(BUILTIN_CONTRACT_PACKAGES);
  const communityPackages = [];
  const globalPackageOwners = new Map();

  if (fs.existsSync(packagesDir)) {
    const entries = fs.readdirSync(packagesDir, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();

    for (const dirName of entries) {
      const manifestPath = path.join(packagesDir, dirName, "package.yaml");
      if (!fs.existsSync(manifestPath)) {
        errors.push(`packages/${dirName}: missing package.yaml`);
        continue;
      }
      const doc = parseSimpleYaml(fs.readFileSync(manifestPath, "utf8"));
      const pkgId = doc.id;
      if (!pkgId || pkgId !== dirName) {
        errors.push(`packages/${dirName}/package.yaml: id "${pkgId}" must match directory name "${dirName}"`);
        continue;
      }
      if (globalPackageOwners.has(pkgId)) {
        errors.push(`Duplicate package id "${pkgId}" across ${globalPackageOwners.get(pkgId)} and packages/${dirName}`);
      }
      globalPackageOwners.set(pkgId, `packages/${dirName}`);

      const isContractPkg = pkgId.endsWith("-contract") || BUILTIN_CONTRACT_PACKAGES.has(pkgId);
      if (isContractPkg) {
        contractPackages.add(pkgId);
      }
      const requires = Array.isArray(doc.requires) ? doc.requires : [];
      communityPackages.push({
        id: pkgId,
        kind: isContractPkg ? "contract" : "application",
        version: String(doc.version || ""),
        title: String(doc.title || pkgId),
        description: String(doc.description || ""),
        distribution: "community_source",
        pricing: "free",
        requires,
        path: `packages/${dirName}`,
      });
    }
  }

  for (const pkg of communityPackages) {
    for (const req of pkg.requires) {
      const depId = requiredPkgId(req);
      if (!FOUNDATION_PACKAGES.has(depId) && !contractPackages.has(depId)) {
        errors.push(
          `${pkg.path}/package.yaml: illegal horizontal business dependency "${req}" (packages may only require foundation master-data or *-contract packages)`,
        );
      }
    }
    if (pkg.kind === "application") {
      const lockPath = path.join(rootDir, pkg.path, "package.lock.json");
      const tryPath = path.join(rootDir, pkg.path, "try.yaml");
      if (!fs.existsSync(lockPath)) {
        errors.push(`${pkg.path}: community application package must include package.lock.json`);
      }
      if (!fs.existsSync(tryPath)) {
        errors.push(`${pkg.path}: community application package must include try.yaml`);
      }
    }
  }

  const registryDir = path.join(rootDir, "registry");
  const vendors = [];
  const marketplaceListings = [];
  const trustedVendorKeys = {};

  if (!fs.existsSync(registryDir)) {
    errors.push("Missing registry/ directory");
  } else {
    const vendorDirs = fs.readdirSync(registryDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name !== "schema")
      .map((e) => e.name)
      .sort();

    for (const vDir of vendorDirs) {
      const vendorYamlPath = path.join(registryDir, vDir, "vendor.yaml");
      if (!fs.existsSync(vendorYamlPath)) {
        errors.push(`registry/${vDir}: missing vendor.yaml`);
        continue;
      }
      const vDoc = parseSimpleYaml(fs.readFileSync(vendorYamlPath, "utf8"));
      if (vDoc.schema !== "xirang.registry-vendor/1") {
        errors.push(`registry/${vDir}/vendor.yaml: schema must be "xirang.registry-vendor/1"`);
      }
      if (vDoc.vendorId !== vDir) {
        errors.push(`registry/${vDir}/vendor.yaml: vendorId "${vDoc.vendorId}" must match directory "${vDir}"`);
      }
      if (!["official", "verified_isv", "community"].includes(vDoc.tier)) {
        errors.push(`registry/${vDir}/vendor.yaml: invalid tier "${vDoc.tier}"`);
      }
      if (!["active", "suspended", "revoked"].includes(vDoc.status)) {
        errors.push(`registry/${vDir}/vendor.yaml: invalid status "${vDoc.status}"`);
      }

      try {
        const derivedFp = deriveEd25519Fingerprint(vDoc.publicKeyEd25519);
        if (derivedFp !== vDoc.keyFingerprint) {
          errors.push(
            `registry/${vDir}/vendor.yaml: keyFingerprint mismatch (declared ${vDoc.keyFingerprint}, derived ${derivedFp})`,
          );
        } else if (vDoc.status === "active") {
          trustedVendorKeys[vDoc.vendorId] = [vDoc.publicKeyEd25519];
        }
      } catch (err) {
        errors.push(`registry/${vDir}/vendor.yaml: invalid publicKeyEd25519: ${err.message}`);
      }

      vendors.push({
        vendorId: vDoc.vendorId,
        displayName: vDoc.displayName,
        legalEntity: vDoc.legalEntity,
        tier: vDoc.tier,
        status: vDoc.status,
        publicKeyEd25519: vDoc.publicKeyEd25519,
        keyFingerprint: vDoc.keyFingerprint,
        homepage: vDoc.homepage,
      });

      const listingFiles = fs.readdirSync(path.join(registryDir, vDir))
        .filter((f) => f.endsWith(".yaml") && f !== "vendor.yaml")
        .sort();

      for (const lFile of listingFiles) {
        const relListing = `registry/${vDir}/${lFile}`;
        const lDoc = parseSimpleYaml(fs.readFileSync(path.join(registryDir, vDir, lFile), "utf8"));
        const expectedId = lFile.replace(/\.yaml$/, "");

        if (lDoc.schema !== "xirang.registry-listing/1") {
          errors.push(`${relListing}: schema must be "xirang.registry-listing/1"`);
        }
        if (lDoc.id !== expectedId) {
          errors.push(`${relListing}: id "${lDoc.id}" must match filename "${expectedId}"`);
        }
        if (lDoc.vendor !== vDir) {
          errors.push(`${relListing}: vendor "${lDoc.vendor}" must match directory "${vDir}"`);
        }
        if (globalPackageOwners.has(lDoc.id)) {
          errors.push(
            `${relListing}: package id "${lDoc.id}" violates Single-Source-of-Truth (already defined in ${globalPackageOwners.get(lDoc.id)})`,
          );
        }
        globalPackageOwners.set(lDoc.id, relListing);

        if (lDoc.distribution === "host_entitled") {
          if (vDoc.tier !== "official") {
            errors.push(`${relListing}: distribution "host_entitled" is reserved for official publisher tier`);
          }
          if (!Array.isArray(lDoc.entitlementTokens) || lDoc.entitlementTokens.length === 0) {
            errors.push(`${relListing}: host_entitled listing must declare entitlementTokens`);
          }
        } else if (lDoc.distribution === "vendor_plic") {
          if (lDoc.pricing !== "paid") {
            errors.push(`${relListing}: vendor_plic listing must declare pricing "paid"`);
          }
        } else if (lDoc.distribution === "vendor_free") {
          if (lDoc.pricing !== "free") {
            errors.push(`${relListing}: vendor_free listing must declare pricing "free"`);
          }
        } else {
          errors.push(`${relListing}: unknown distribution "${lDoc.distribution}"`);
        }

        const requires = Array.isArray(lDoc.requires) ? lDoc.requires : [];
        for (const req of requires) {
          const depId = requiredPkgId(req);
          if (!FOUNDATION_PACKAGES.has(depId) && !contractPackages.has(depId)) {
            errors.push(
              `${relListing}: illegal horizontal business dependency "${req}" (listings may only require foundation master-data or *-contract packages)`,
            );
          }
        }

        if (!lDoc.artifact || !/^[0-9a-f]{64}$/.test(String(lDoc.artifact.sha256 || ""))) {
          errors.push(`${relListing}: artifact.sha256 must be a lowercase 64-char SHA-256 hex digest`);
        }

        marketplaceListings.push({
          id: lDoc.id,
          vendor: lDoc.vendor,
          version: lDoc.version,
          minXirangVersion: lDoc.minXirangVersion,
          title: lDoc.title,
          titleZh: lDoc.titleZh,
          summary: lDoc.summary,
          distribution: lDoc.distribution,
          pricing: lDoc.pricing,
          entitlementTokens: Array.isArray(lDoc.entitlementTokens) ? lDoc.entitlementTokens : [],
          domains: Array.isArray(lDoc.domains) ? lDoc.domains : [],
          industries: Array.isArray(lDoc.industries) ? lDoc.industries : [],
          requires,
          optionalContracts: Array.isArray(lDoc.optionalContracts) ? lDoc.optionalContracts : [],
          artifact: lDoc.artifact,
          vendorKeyFingerprint: vDoc.keyFingerprint,
        });
      }
    }
  }

  // Verify root catalog.json & compiled artifacts/*.json integrity if present
  const catalogPath = path.join(rootDir, "catalog.json");
  if (fs.existsSync(catalogPath)) {
    try {
      const cat = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
      if (cat.version !== 1 || !Array.isArray(cat.packages)) {
        errors.push("catalog.json: must carry version: 1 and packages array");
      } else {
        for (const entry of cat.packages) {
          const artFile = path.join(rootDir, "artifacts", `${entry.id}.json`);
          if (!fs.existsSync(artFile)) {
            errors.push(`catalog.json: missing compiled artifact artifacts/${entry.id}.json`);
            continue;
          }
          const actualSha = "sha256:" + crypto.createHash("sha256").update(fs.readFileSync(artFile)).digest("hex");
          if (entry.sha256 !== actualSha) {
            errors.push(`catalog.json: sha256 drift for ${entry.id} (catalog ${entry.sha256} vs artifact ${actualSha})`);
          }
        }
      }
    } catch (err) {
      errors.push(`catalog.json: invalid JSON (${err.message})`);
    }
  }

  const indexPayload = {
    schema: "xirang.community-index/1",
    vendors,
    communityPackages,
    marketplaceListings,
  };
  const indexJson = JSON.stringify(indexPayload, null, 2) + "\n";
  const vendorKeysJson = JSON.stringify(trustedVendorKeys, null, 2) + "\n";

  const indexFile = path.join(registryDir, "index.json");
  const vendorKeysFile = path.join(registryDir, "vendor-keys.json");

  if (errors.length === 0) {
    if (checkOnly) {
      const curIndex = fs.existsSync(indexFile) ? fs.readFileSync(indexFile, "utf8") : "";
      const curKeys = fs.existsSync(vendorKeysFile) ? fs.readFileSync(vendorKeysFile, "utf8") : "";
      if (curIndex !== indexJson) {
        errors.push("registry/index.json is out of date; run node scripts/validate-community.mjs");
      }
      if (curKeys !== vendorKeysJson) {
        errors.push("registry/vendor-keys.json is out of date; run node scripts/validate-community.mjs");
      }
    } else {
      fs.writeFileSync(indexFile, indexJson, "utf8");
      fs.writeFileSync(vendorKeysFile, vendorKeysJson, "utf8");
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    stats: {
      vendors: vendors.length,
      communityPackages: communityPackages.length,
      marketplaceListings: marketplaceListings.length,
      trustedKeys: Object.keys(trustedVendorKeys).length,
    },
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const checkOnly = process.argv.includes("--check");
  const res = validateCommunity({ rootDir, checkOnly });
  if (!res.ok) {
    console.error("xirang-community validation failed:");
    for (const err of res.errors) console.error(`  - ${err}`);
    process.exit(1);
  }
  console.log(
    `xirang-community validated (${checkOnly ? "check" : "generated"}): ${res.stats.vendors} vendors, ${res.stats.communityPackages} packages/*, ${res.stats.marketplaceListings} registry listings.`,
  );
}

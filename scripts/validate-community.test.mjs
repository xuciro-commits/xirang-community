// Copyright (c) 2026 许强 (Xu Qiang). All rights reserved.
// Author: 许强 (Xu Qiang)
// SPDX-FileCopyrightText: 2026 许强 (Xu Qiang)
// SPDX-License-Identifier: LicenseRef-Xirang-Proprietary-1.0
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { deriveEd25519Fingerprint, validateCommunity } from "./validate-community.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function copyRepoFixture() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "xirang-community-test-"));
  fs.cpSync(REPO_ROOT, tmp, {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}.git`),
  });
  return tmp;
}

test("repository passes community dual-directory validation & Ed25519 fingerprint check", () => {
  assert.equal(
    deriveEd25519Fingerprint("AKoVT5fy2CbC5OfaHkLcXBjmnv4w0qtJo7lJHjI7NPQ"),
    "ed25519:sha256:bac46e6508016f7b19eed2d9b99320bd",
  );
  const res = validateCommunity({ rootDir: REPO_ROOT, checkOnly: true });
  assert.equal(res.ok, true, `Expected 0 errors, got: ${res.errors.join("; ")}`);
  assert.equal(res.stats.vendors, 2);
  assert.equal(res.stats.communityPackages, 9);
  assert.equal(res.stats.marketplaceListings, 7);
});

test("rejects forged vendor Ed25519 keyFingerprint", () => {
  const tmp = copyRepoFixture();
  try {
    const vFile = path.join(tmp, "registry/harbor-isv/vendor.yaml");
    const tampered = fs
      .readFileSync(vFile, "utf8")
      .replace(/ed25519:sha256:[0-9a-f]{32}/, "ed25519:sha256:00000000000000000000000000000000");
    fs.writeFileSync(vFile, tampered, "utf8");
    const res = validateCommunity({ rootDir: tmp, checkOnly: false });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("keyFingerprint mismatch")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("rejects horizontal business-package-to-business-package coupling", () => {
  const tmp = copyRepoFixture();
  try {
    const lFile = path.join(tmp, "registry/harbor-isv/customs-declaration-pro.yaml");
    const coupled = fs
      .readFileSync(lFile, "utf8")
      .replace("  - gl-contract@^0.1.3", "  - accounting@^0.6.12");
    fs.writeFileSync(lFile, coupled, "utf8");
    const res = validateCommunity({ rootDir: tmp, checkOnly: false });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("illegal horizontal business dependency")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test("rejects duplicate package ID across packages/ and registry/ (Single Source of Truth)", () => {
  const tmp = copyRepoFixture();
  try {
    const src = path.join(tmp, "registry/harbor-isv/hs-tariff-lookup.yaml");
    const dup = path.join(tmp, "registry/harbor-isv/expense-book.yaml");
    const text = fs.readFileSync(src, "utf8").replace("id: hs-tariff-lookup", "id: expense-book");
    fs.writeFileSync(dup, text, "utf8");
    const res = validateCommunity({ rootDir: tmp, checkOnly: false });
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("violates Single-Source-of-Truth")));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

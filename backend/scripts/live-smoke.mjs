// Live end-to-end API smoke test.
//
// Hits the running backend over HTTP with the exact request shapes the
// frontend uses, and reports any non-2xx response.
//
// Usage:
//   node scripts/live-smoke.mjs                       # against http://localhost:8080
//   BASE=http://localhost:8080 node scripts/live-smoke.mjs
//
// Requires the backend to be running with a seeded database.

const BASE = (process.env.BASE || 'http://localhost:8080').replace(/\/$/, '');
const API = `${BASE}/api/v1`;
const PIN = process.env.DEMO_PIN || '123456';

let pass = 0;
let fail = 0;
const failures = [];

async function call(method, path, { token, body, query, expect = [200, 201, 204], label, accept } = {}) {
  const url = new URL(API + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
  }
  const headers = { Accept: accept || 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const name = label || `${method} ${path}`;
  try {
    const res = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { /* non-json */ }

    if (expect.includes(res.status)) {
      pass++;
      console.log(`  ✓ ${String(res.status).padEnd(3)} ${name}`);
      return json;
    }

    fail++;
    const detail = json?.message || json?.code || text?.slice(0, 220) || '(empty body)';
    failures.push(`${name} → HTTP ${res.status}: ${detail}`);
    console.log(`  ✗ ${String(res.status).padEnd(3)} ${name}  — ${detail}`);
    return json;
  } catch (err) {
    fail++;
    failures.push(`${name} → ${err.message}`);
    console.log(`  ✗ ERR ${name}  — ${err.message}`);
    return null;
  }
}

async function login(email, pin = PIN) {
  const res = await call('POST', '/auth/login', {
    body: { email, pin },
    expect: [200],
    label: `POST /auth/login (${email})`,
  });
  return res?.data?.access_token ?? null;
}

// ─────────────────────────────────────────────────────────────
// 1. Auth
// ─────────────────────────────────────────────────────────────
console.log('\n── Auth ──');
const ROLES = {
  farmer: 'abhishekh942005@gmail.com',
  agent: 'abhay26112010@gmail.com',
  nodal: 'nodal.agrisafe@gmail.com',
  testing: 'rajushrma80806415@gmail.com',
  supplier: 'abhay20101126@gmail.com',
  manufacturer: 'abhaysharma26112010@gmail.com',
  distributor: 'ramprasadramshiromansharma1958@gmail.com',
  retailer: 'abhishekhiitjee2023@gmail.com',
  government: 'batsy894@gmail.com',
};

const tokens = {};
for (const [role, email] of Object.entries(ROLES)) {
  tokens[role] = await login(email);
}

/** Current holder issues a transfer OTP; receiver verifies it before QR scans count. */
async function issueAndVerifyOtp(carrierToken, receiverToken, objectId, objectType = 'BUNDLE') {
  const issued = await call('POST', '/transfers/otp', {
    token: carrierToken,
    body: { receiverUuid: '', objectType, objectIds: [objectId] },
  });
  const otp = issued?.data?.otp;
  if (!otp) return false;
  await call('POST', '/transfers/verify-otp', {
    token: receiverToken,
    body: { otp, objectId },
    expect: [200],
    label: `POST /transfers/verify-otp (${objectId})`,
  });
  return true;
}

const badLogin = await fetch(`${API}/auth/login`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'abhishekh942005@gmail.com', pin: '999999' }),
});
if (badLogin.status === 401) {
  pass++;
  console.log('  ✓ 401 POST /auth/login (wrong pin rejected)');
} else {
  fail++;
  failures.push(`POST /auth/login wrong pin → HTTP ${badLogin.status} (expected 401)`);
  console.log(`  ✗ ${badLogin.status} POST /auth/login (wrong pin) — expected 401`);
}

await call('POST', '/auth/otp/send', {
  body: { email: 'abhishekh942005@gmail.com' },
  auth: false,
  label: 'POST /auth/otp/send',
});
await call('POST', '/auth/otp/send-signup', {
  body: { email: 'smoke.test@agrisafe.local' },
  auth: false,
  label: 'POST /auth/otp/send-signup',
});

// ─────────────────────────────────────────────────────────────
// 2. Farmer
// ─────────────────────────────────────────────────────────────
console.log('\n── Farmer ──');
const farmerLots = await call('GET', '/farmer/lots', {
  token: tokens.farmer,
  query: { page: 0, size: 20 },
});
const existingLotId = farmerLots?.data?.content?.[0]?.lotId;

const products = await call('GET', '/products', { token: tokens.farmer });
const productId = products?.data?.content?.[0]?.id ?? products?.data?.[0]?.id;
const productVarieties = productId
  ? await call('GET', `/products/${productId}/varieties`, { token: tokens.farmer })
  : null;
const varietyId = productVarieties?.data?.[0]?.id;

let createdLotId = null;
if (productId) {
  const created = await call('POST', '/farmer/lots', {
    token: tokens.farmer,
    body: {
      productId,
      ...(varietyId ? { varietyId } : {}),
      quantity: 42.5,
      unit: 'Kg',
      latitude: 19.076,
      longitude: 72.8777,
      originAddress: 'Smoke Test Village',
      estimatedValue: 1200,
      notes: 'live smoke test lot',
    },
    expect: [200, 201],
  });
  createdLotId = created?.data?.lotId ?? null;
}

const lotToRead = createdLotId || existingLotId;
if (lotToRead) {
  await call('GET', `/lots/${lotToRead}`, { token: tokens.farmer });
  await call('GET', `/lots/${lotToRead}/trace`, { token: tokens.farmer });
}
await call('GET', '/farmer/complaints', { token: tokens.farmer });
await call('POST', '/farmer/complaints', {
  token: tokens.farmer,
  body: { category: 'PAYMENT_ISSUE', description: 'Live smoke test complaint' },
  expect: [200, 201],
});

// ─────────────────────────────────────────────────────────────
// 3. Collecting agent / nodal
// ─────────────────────────────────────────────────────────────
console.log('\n── Collecting agent ──');
const available = await call('GET', '/agents/lots/available', {
  token: tokens.agent,
  query: { page: 0, size: 20 },
});
// Only CREATED lots can be accepted; the rest are already collected.
const collectable = (available?.data?.content || []).filter((l) => l.status === 'CREATED');
const availableLotId = collectable[0]?.lotId;

if (availableLotId) {
  await call('GET', `/agents/lots/${availableLotId}`, { token: tokens.agent });
  await call('POST', `/agents/lots/${availableLotId}/accept`, {
    token: tokens.agent,
    query: { latitude: 19.076, longitude: 72.8777 },
    expect: [200, 201],
  });
} else {
  console.log('  · no CREATED lot assigned to the agent — accept path not exercised');
}
await call('GET', '/nodal-centers/lots/SMOKE-LOT/packages', {
  token: tokens.agent,
  expect: [200, 404],
});

// ─────────────────────────────────────────────────────────────
// 4. Supplier
// ─────────────────────────────────────────────────────────────
console.log('\n── Supplier ──');
await call('GET', '/suppliers/assignments', {
  token: tokens.supplier,
  query: { page: 0, size: 20 },
});
await call('GET', '/suppliers/packages/available', {
  token: tokens.supplier,
  query: { page: 0, size: 20 },
});
await call('GET', '/suppliers/bundles', { token: tokens.supplier });
await call('GET', '/suppliers/distributors', { token: tokens.supplier });

// ─────────────────────────────────────────────────────────────
// 5. Manufacturer
// ─────────────────────────────────────────────────────────────
console.log('\n── Manufacturer ──');
const mfgLots = await call('GET', '/manufacturers/lots', { token: tokens.manufacturer });
const mfgList = mfgLots?.data?.content || mfgLots?.data || [];

// Prefer a lot that still accepts new bundles; otherwise manufacture a fresh
// one from a PACKAGED input lot so the whole path is exercised.
let mfgLotId = mfgList.find(
  (l) => l.status === 'PROCESSED' || l.status === 'MANUFACTURER_TEST_PASSED',
)?.manufacturerLotId;

const farmerAll = await call('GET', '/farmer/lots', {
  token: tokens.farmer,
  query: { page: 0, size: 50 },
});
const packagedLot = (farmerAll?.data?.content || []).find((l) => l.status === 'PACKAGED');

if (!mfgLotId && packagedLot && productId) {
  const created = await call('POST', '/manufacturers/lots', {
    token: tokens.manufacturer,
    query: { latitude: 19.076, longitude: 72.8777 },
    body: {
      productId: packagedLot.productId ?? productId,
      inputLotIds: [packagedLot.lotId],
      productionQuantity: 100,
      unit: 'Kg',
      facilityName: 'Smoke Test Mill',
      notes: 'live smoke test production lot',
    },
    expect: [200, 201],
  });
  mfgLotId = created?.data?.manufacturerLotId ?? null;
}

if (mfgLotId) {
  await call('GET', `/manufacturers/lots/${mfgLotId}`, { token: tokens.manufacturer });
  await call('POST', `/manufacturers/lots/${mfgLotId}/bundles`, {
    token: tokens.manufacturer,
    query: { bundleType: 'CARTON', bundleCount: 2 },
    expect: [200, 201],
  });
}

// ─────────────────────────────────────────────────────────────
// 5b. Nodal center → packages → testing
// ─────────────────────────────────────────────────────────────
console.log('\n── Nodal center / packaging ──');
let splitLotId = null;
const nodalLots = await call('GET', '/farmer/lots', {
  token: tokens.farmer,
  query: { page: 0, size: 50 },
});
const atNodal = (nodalLots?.data?.content || []).find(
  (l) => l.status === 'AT_NODAL_CENTER',
);
if (atNodal) {
  await call('GET', `/nodal-centers/lots/${atNodal.lotId}/packaging-plan`, { token: tokens.agent });
  const pkgs = await call('POST', `/nodal-centers/lots/${atNodal.lotId}/split`, {
    token: tokens.agent,
    body: { quantities: [10], packageType: 'STANDARD' },
    expect: [200, 201, 400],
  });
  const pkgId = pkgs?.data?.[0]?.packageId;
  if (pkgId) {
    splitLotId = pkgId;
    await call('GET', `/nodal-centers/lots/${atNodal.lotId}/packages`, { token: tokens.agent });
  }
}

// ─────────────────────────────────────────────────────────────
// 6. Distributor
// ─────────────────────────────────────────────────────────────
console.log('\n── Distributor ──');
const distBundles = await call('GET', '/distributors/bundles/available', {
  token: tokens.distributor,
});
const distBundleId = distBundles?.data?.[0]?.bundleId;
if (distBundleId) {
  await issueAndVerifyOtp(tokens.manufacturer, tokens.distributor, distBundleId);
  await call('POST', `/distributors/bundles/${distBundleId}/receive`, {
    token: tokens.distributor,
    query: { latitude: 19.076, longitude: 72.8777 },
    expect: [200, 201],
  });
  await call('POST', `/distributors/bundles/${distBundleId}/verify`, {
    token: tokens.distributor,
    expect: [200, 201],
  });
}

// ─────────────────────────────────────────────────────────────
// 7. Retailer
// ─────────────────────────────────────────────────────────────
console.log('\n── Retailer ──');
const retBundles = await call('GET', '/retailers/bundles', { token: tokens.retailer });
const retBundleId = retBundles?.data?.[0]?.bundleId;
if (retBundleId) {
  await issueAndVerifyOtp(tokens.distributor, tokens.retailer, retBundleId);
  await call('POST', `/retailers/bundles/${retBundleId}/receive`, {
    token: tokens.retailer,
    query: { latitude: 19.076, longitude: 72.8777 },
    expect: [200, 201],
  });
}
await call('GET', '/retailers/complaints', { token: tokens.retailer });
await call('POST', '/retailers/complaints', {
  token: tokens.retailer,
  body: { category: 'QUALITY_ISSUE', description: 'Live smoke test retailer complaint' },
  expect: [200, 201],
});

// ─────────────────────────────────────────────────────────────
// 8. Government
// ─────────────────────────────────────────────────────────────
console.log('\n── Government ──');
const flags = await call('GET', '/government/flags', {
  token: tokens.government,
  query: { page: 0, size: 50 },
});
const flagId = flags?.data?.content?.[0]?.flagId;
if (flagId) {
  await call('POST', `/government/flags/${flagId}/resolve`, {
    token: tokens.government,
    query: { resolution: 'Resolved by live smoke test' },
    expect: [200, 201],
  });
}

// ─────────────────────────────────────────────────────────────
// 9. Testing
// ─────────────────────────────────────────────────────────────
console.log('\n── Testing ──');
// /testing/** requires ROLE_TESTING_AGENT or ROLE_GOVERNMENT_EMPLOYEE.
const testPackageId = splitLotId || 'SMOKE-PKG';
await call('GET', `/testing/packages/${testPackageId}/results`, {
  token: tokens.government,
  expect: [200, 404],
});
await call('POST', '/testing/submit', {
  token: tokens.government,
  body: {
    packageId: testPackageId,
    testProfileId: 1,
    measuredValue: '3.5',
    unit: '%',
  },
  expect: [200, 201, 400, 404],
});
await call('GET', '/testing/packages/SMOKE-PKG/results', {
  token: tokens.agent,
  expect: [403],
  label: 'GET /testing/packages/... as COLLECTING_AGENT (must be 403)',
});

// ─────────────────────────────────────────────────────────────
// 10. Consumer (public) + QR
// ─────────────────────────────────────────────────────────────
console.log('\n── Consumer / QR (public) ──');
const qrToken = process.env.QR_TOKEN || existingLotId || 'QR-96C5013C-787';
await call('GET', `/public/products/${qrToken}`, { auth: false });
await call('GET', `/public/products/${qrToken}/trace`, { auth: false });
// Consumer verification is read-only: the same token must work forever.
if (existingLotId) {
  await call('GET', `/public/products/${existingLotId}`, {
    auth: false,
    label: 'GET /public/products/{lotId} (consumer read 1)',
  });
  await call('GET', `/public/products/${existingLotId}`, {
    auth: false,
    label: 'GET /public/products/{lotId} (consumer read 2 - unlimited)',
  });
}
await call('GET', `/qr/${qrToken}`, { token: tokens.farmer, expect: [200, 404] });
await call('GET', `/qr/${qrToken}/image`, {
  token: tokens.farmer,
  accept: 'image/png,image/*;q=0.8,*/*;q=0.5',
  expect: [200, 404],
});
await call('GET', `/qr/${qrToken}/image`, {
  token: tokens.farmer,
  accept: 'application/json',
  expect: [406],
  label: 'GET /qr/.../image with Accept: application/json (must be 406)',
});

// ─────────────────────────────────────────────────────────────
// 11. Participant wallet linking
//
// A participant publishes their own public Polygon address, which becomes
// the on-chain counterparty for every custody event they are part of.
// ─────────────────────────────────────────────────────────────
console.log('\n── Wallet linking ──');
const walletState = await call('GET', '/users/wallet', { token: tokens.farmer });
if (walletState?.data?.counterpartyMode !== 'RELAYER_FALLBACK') {
  console.log(`  ✗ expected RELAYER_FALLBACK before linking, got ${walletState?.data?.counterpartyMode}`);
  failures.push(`Wallet counterpartyMode before linking = ${walletState?.data?.counterpartyMode}`);
  fail++;
}

// EIP-55 test vectors — the first is a valid checksum, the second has one
// character's case flipped and must be rejected.
const VALID_ADDRESS = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed';
const BAD_CHECKSUM = '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAeD';

await call('PUT', '/users/wallet', {
  token: tokens.farmer,
  body: { walletAddress: VALID_ADDRESS },
  expect: [200],
  label: 'PUT /users/wallet (valid EIP-55 address)',
});

const linked = await call('GET', '/users/wallet', { token: tokens.farmer });
if (linked?.data?.counterpartyMode !== 'WALLET' || !linked?.data?.walletAddress) {
  console.log(`  ✗ wallet was not linked: ${JSON.stringify(linked?.data)}`);
  failures.push('Wallet was not linked after a successful PUT');
  fail++;
}

await call('PUT', '/users/wallet', {
  token: tokens.farmer,
  body: { walletAddress: BAD_CHECKSUM },
  expect: [400],
  label: 'PUT /users/wallet (bad EIP-55 checksum must be 400)',
});

await call('PUT', '/users/wallet', {
  token: tokens.farmer,
  body: { walletAddress: 'not-an-address' },
  expect: [400],
  label: 'PUT /users/wallet (malformed address must be 400)',
});

await call('DELETE', '/users/wallet', {
  token: tokens.farmer,
  expect: [200],
  label: 'DELETE /users/wallet',
});

// ─────────────────────────────────────────────────────────────
// 11. End-to-end chain walk
//
//   farmer creates lot → agent accepts → agent packages →
//   supplier receives → manufacturer builds lot → bundles →
//   manufacturer dispatches directly to distributor →
//   distributor receives & verifies → distributor dispatches directly →
//   retailer receives
//
// This is the path that proves the desks actually hand work over.
// ─────────────────────────────────────────────────────────────
console.log('\n── End-to-end chain walk ──');
const chain = { ok: true };

if (!productId) {
  console.log('  · skipped — no product id available');
} else {
  // 1. Farmer creates the lot
  const lot = await call('POST', '/farmer/lots', {
    token: tokens.farmer,
    body: {
      productId,
      quantity: 75,
      unit: 'Kg',
      latitude: 19.076,
      longitude: 72.8777,
      originAddress: 'Chain walk origin',
      estimatedValue: 900,
    },
    expect: [200, 201],
  });
  const chainLotId = lot?.data?.lotId;
  chain.ok = chain.ok && Boolean(chainLotId);

  // 2. The lot must show up on the agent's collection desk
  const desk = await call('GET', '/agents/lots/available', {
    token: tokens.agent,
    query: { page: 0, size: 50 },
  });
  const onDesk = (desk?.data?.content || []).find((l) => l.lotId === chainLotId);
  chain.ok = chain.ok && Boolean(onDesk);
  if (!onDesk) {
    console.log(`  ✗ new lot ${chainLotId} did NOT appear on the agent's collection desk`);
    failures.push(`Agent collection desk did not show newly created lot ${chainLotId}`);
    fail++;
  }

  // 3. Agent accepts it
  if (onDesk) {
    await call('POST', `/agents/lots/${chainLotId}/accept`, {
      token: tokens.agent,
      query: { latitude: 19.076, longitude: 72.8777 },
      expect: [200, 201],
      label: `POST /agents/lots/${chainLotId}/accept`,
    });
  }

  // 3b. Unified load OTP: agent issues ONE code for the whole vehicle,
  //     the nodal centre verifies it once.
  if (onDesk) {
    const issued = await call('POST', '/agents/trips/current/issue-otp', {
      token: tokens.agent,
      expect: [200, 201],
      label: 'POST /agents/trips/current/issue-otp',
    });
    const tripId = issued?.data?.tripId;
    const otp = issued?.data?.otp;
    if (tripId && otp) {
      await call('POST', `/agents/trips/${tripId}/verify-otp`, {
        token: tokens.nodal,
        body: { otp },
        expect: [200, 201],
        label: `POST /agents/trips/${tripId}/verify-otp`,
      });

      // 3c. Nodal centre scan-receives the lot (agent QR).
      const acceptedLot = await call('GET', `/lots/${chainLotId}`, { token: tokens.nodal });
      const agentQrId = acceptedLot?.data?.qrId;
      await call('POST', `/lots/${chainLotId}/receive-at-nodal`, {
        token: tokens.nodal,
        query: {
          latitude: 19.076,
          longitude: 72.8777,
          qrId: agentQrId,
        },
        expect: [200, 201],
        label: `POST /lots/${chainLotId}/receive-at-nodal`,
      });
    }
  }

  // 3d. Nodal centre sets the destination manufacturer plant for the lot
  //     (sub-lots inherit it when generated).
  let destMfrUuid = null;
  {
    const mfrs = await call('GET', '/suppliers/manufacturers', { token: tokens.supplier });
    const destMfr = (mfrs?.data || []).find((m) => (m.email || '').includes('abhaysharma'));
    destMfrUuid = destMfr?.uuid ?? null;
    await call('POST', `/lots/${chainLotId}/destination`, {
      token: tokens.nodal,
      query: { manufacturerUuid: destMfrUuid },
      expect: [200, 201],
      label: `POST /lots/${chainLotId}/destination`,
    });
  }

  // 4. Packages can only be generated after receipt (AT_NODAL_CENTER)
  const pkgs = await call('POST', `/nodal-centers/lots/${chainLotId}/split`, {
    token: tokens.agent,
    body: { quantities: [25], packageType: 'STANDARD' },
    expect: [200, 201],
    label: `POST /nodal-centers/lots/${chainLotId}/split`,
  });
  const chainPkgId = pkgs?.data?.[0]?.packageId;

  // 4b. Packed lots desk shows the lot with its child package QRs.
  await call('GET', '/nodal-centers/packed-lots', {
    token: tokens.agent,
    label: 'GET /nodal-centers/packed-lots',
  });

  // 4c. The testing bench must record a PASS before the package may leave
  if (chainPkgId) {
    const pkgDetail = await call('GET', `/nodal-centers/packages/${chainPkgId}`, { token: tokens.agent });
    const pkgQrId = pkgDetail?.data?.qrId;
    await call('POST', '/testing/submit', {
      token: tokens.testing,
      body: {
        packageId: chainPkgId,
        testProfileId: 1,
        measuredValue: '10',
        unit: '%',
        mandatory: true,
        qrId: pkgQrId,
        latitude: 19.076,
        longitude: 72.8777,
      },
      expect: [200, 201],
      label: `POST /testing/submit (${chainPkgId})`,
    });
  }

  // 5. Supplier takes the package
  if (chainPkgId) {
    const pickup = await call('GET', '/suppliers/packages/available', {
      token: tokens.supplier,
      query: { page: 0, size: 50 },
    });
    const waiting = (pickup?.data?.content || []).find((p) => p.packageId === chainPkgId);
    if (!waiting) {
      console.log(`  ✗ package ${chainPkgId} was NOT listed as available for the supplier`);
      failures.push(`Supplier available list did not show package ${chainPkgId}`);
      fail++;
    }
    await call('POST', `/suppliers/packages/${chainPkgId}/receive`, {
      token: tokens.supplier,
      query: { latitude: 19.076, longitude: 72.8777 },
      expect: [200, 201],
      label: `POST /suppliers/packages/${chainPkgId}/receive`,
    });
    const afterReceive = await call('GET', '/suppliers/assignments', {
      token: tokens.supplier,
      query: { page: 0, size: 50 },
    });
    const nowHeld = (afterReceive?.data?.content || []).find((p) => p.packageId === chainPkgId);
    if (!nowHeld) {
      console.log(`  ✗ package ${chainPkgId} did NOT appear on the supplier's desk after receipt`);
      failures.push(`Supplier desk did not show package ${chainPkgId} after receipt`);
      fail++;
    }
    const stillAvailable = await call('GET', '/suppliers/packages/available', {
      token: tokens.supplier,
      query: { page: 0, size: 50 },
    });
    if ((stillAvailable?.data?.content || []).some((p) => p.packageId === chainPkgId)) {
      console.log(`  ✗ package ${chainPkgId} is still listed as available after receipt`);
      failures.push(`Package ${chainPkgId} remained in the available list after receipt`);
      fail++;
    }

    // 5b. Supplier dispatches to the plant; the plant receives by scanning.
    await call('POST', `/suppliers/packages/${chainPkgId}/dispatch`, {
      token: tokens.supplier,
      query: { manufacturerUuid: destMfrUuid, latitude: 19.076, longitude: 72.8777 },
      expect: [200, 201],
      label: `POST /suppliers/packages/${chainPkgId}/dispatch`,
    });
    await issueAndVerifyOtp(tokens.supplier, tokens.manufacturer, chainPkgId, 'PACKAGE');
    const atPlant = await call('GET', `/manufacturers/packages/${chainPkgId}`, {
      token: tokens.manufacturer,
    });
    await call('POST', `/manufacturers/packages/${chainPkgId}/receive`, {
      token: tokens.manufacturer,
      query: { latitude: 19.076, longitude: 72.8777, qrId: atPlant?.data?.qrId },
      expect: [200, 201],
      label: `POST /manufacturers/packages/${chainPkgId}/receive`,
    });
  }

  // 6. Manufacturer turns the supplier-held package into a production lot + bundles
  const mfg = await call('POST', '/manufacturers/lots', {
    token: tokens.manufacturer,
    query: { latitude: 19.076, longitude: 72.8777 },
    body: {
      productId,
      inputLotIds: [chainPkgId || chainLotId],
      productionQuantity: 60,
      unit: 'Kg',
      facilityName: 'Chain Walk Mill',
    },
    expect: [200, 201],
    label: `POST /manufacturers/lots (from ${chainPkgId || chainLotId})`,
  });
  const chainMfgId = mfg?.data?.manufacturerLotId;
  let chainBundleId = null;
  if (chainMfgId) {
    const made = await call('POST', `/manufacturers/lots/${chainMfgId}/bundles`, {
      token: tokens.manufacturer,
      query: { bundleType: 'CARTON', bundleCount: 1 },
      expect: [200, 201],
      label: `POST /manufacturers/lots/${chainMfgId}/bundles`,
    });
    chainBundleId = made?.data?.[0]?.bundleId;
  }

  // 7. Manufacturer dispatches the bundle directly to a distribution centre
  if (chainBundleId) {
    const dispatched = await call('POST', `/manufacturers/bundles/${chainBundleId}/dispatch`, {
      token: tokens.manufacturer,
      query: { latitude: 19.076, longitude: 72.8777 },
      expect: [200, 201],
      label: `POST /manufacturers/bundles/${chainBundleId}/dispatch`,
    });
    const distributorUuid = dispatched?.data?.currentCustodianUuid;

    // 7b. It appears in transit on the distributor's desk
    const distDesk = await call('GET', '/distributors/bundles/available', { token: tokens.distributor });
    const onDistDesk = (distDesk?.data || []).find((b) => b.bundleId === chainBundleId);
    if (!onDistDesk) {
      console.log(`  ✗ bundle ${chainBundleId} did NOT appear on distributor ${distributorUuid}'s desk`);
      failures.push(`Distributor desk did not show bundle ${chainBundleId}`);
      fail++;
    }

    // 7c. Distributor verifies the manufacturer's OTP and scans it in
    await issueAndVerifyOtp(tokens.manufacturer, tokens.distributor, chainBundleId);
    await call('POST', `/distributors/bundles/${chainBundleId}/receive`, {
      token: tokens.distributor,
      query: { latitude: 19.076, longitude: 72.8777 },
      expect: [200, 201],
      label: `POST /distributors/bundles/${chainBundleId}/receive (direct)`,
    });
    await call('POST', `/distributors/bundles/${chainBundleId}/verify`, {
      token: tokens.distributor,
      expect: [200, 201],
      label: `POST /distributors/bundles/${chainBundleId}/verify`,
    });
  }

  // 8. Distributor dispatches the bundle directly to the retailer
  if (chainBundleId) {
    const retailers = await call('GET', '/distributors/retailers', { token: tokens.distributor });
    const retUuid = (retailers?.data || []).find((r) => r.email === ROLES.retailer)?.uuid
      || (retailers?.data || [])[0]?.uuid;
    const released = await call('POST', `/distributors/bundles/${chainBundleId}/dispatch/${retUuid}`, {
      token: tokens.distributor,
      query: { latitude: 19.076, longitude: 72.8777 },
      expect: [200, 201],
      label: `POST /distributors/bundles/${chainBundleId}/dispatch/{retailer}`,
    });
    const custodian = released?.data?.currentCustodianUuid;
    if (custodian !== retUuid) {
      console.log(`  ✗ bundle ${chainBundleId} custodian is ${custodian}, expected retailer ${retUuid}`);
      failures.push(`Direct dispatch left bundle ${chainBundleId} with ${custodian}`);
      fail++;
    }

    // 8b. The retailer sees it and accepts it with the distributor's OTP
    const retailDesk = await call('GET', '/retailers/bundles', { token: tokens.retailer });
    const visible = (retailDesk?.data || []).find((b) => b.bundleId === chainBundleId);
    if (!visible) {
      console.log(`  ✗ bundle ${chainBundleId} did NOT appear on the retailer's desk`);
      failures.push(`Retailer desk did not show bundle ${chainBundleId}`);
      fail++;
    }
    await issueAndVerifyOtp(tokens.distributor, tokens.retailer, chainBundleId);
    await call('POST', `/retailers/bundles/${chainBundleId}/receive`, {
      token: tokens.retailer,
      query: { latitude: 19.076, longitude: 72.8777 },
      expect: [200, 201],
      label: `POST /retailers/bundles/${chainBundleId}/receive`,
    });
  }
}

// ─────────────────────────────────────────────────────────────
// Summary
// ─────────────────────────────────────────────────────────────
console.log('\n════════════════════════════════════════');
console.log(`  passed : ${pass}`);
console.log(`  failed : ${fail}`);
console.log('════════════════════════════════════════');
if (failures.length) {
  console.log('\nFailures:');
  for (const f of failures) console.log('  • ' + f);
}
process.exit(fail ? 1 : 0);


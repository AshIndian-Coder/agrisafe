/**
 * TypeScript types that mirror the Spring Boot backend DTOs exactly.
 * No invented fields. No fake data. Backend is the source of truth.
 */

// ─── Enums (mirroring backend enums) ───

export type UserRole =
  | 'ROLE_FARMER'
  | 'ROLE_COLLECTING_AGENT'
  | 'ROLE_TESTING_AGENT'
  | 'ROLE_NODAL_CENTER_AGENT'
  | 'ROLE_SUPPLIER'
  | 'ROLE_MANUFACTURER_EMPLOYEE'
  | 'ROLE_DISTRIBUTOR_EMPLOYEE'
  | 'ROLE_RETAILER'
  | 'ROLE_GOVERNMENT_EMPLOYEE'
  | 'ROLE_GOVERNMENT_INVESTIGATOR'
  | 'ROLE_SYSTEM_ADMIN';

export type UserType =
  | 'FARMER'
  | 'COLLECTING_AGENT'
  | 'TESTING_AGENT'
  | 'NODAL_CENTER_AGENT'
  | 'SUPPLIER'
  | 'MANUFACTURER_EMPLOYEE'
  | 'DISTRIBUTOR_EMPLOYEE'
  | 'RETAILER'
  | 'GOVERNMENT_EMPLOYEE'
  | 'GOVERNMENT_INVESTIGATOR'
  | 'SYSTEM_ADMIN';

export type LotStatus =
  | 'CREATED'
  | 'ACCEPTED'
  | 'AT_NODAL_CENTER'
  | 'PACKAGED'
  | 'IN_TRANSIT'
  | 'AT_SUPPLIER'
  | 'TESTING'
  | 'TEST_PASSED'
  | 'TEST_FAILED'
  | 'AT_MANUFACTURER'
  | 'PROCESSED'
  | 'MANUFACTURER_TEST_PASSED'
  | 'MANUFACTURER_TEST_FAILED'
  | 'BUNDLED'
  | 'AT_DISTRIBUTOR'
  | 'DISTRIBUTOR_VERIFIED'
  | 'AT_RETAILER'
  | 'READY_FOR_SALE'
  | 'SOLD'
  | 'QUARANTINED'
  | 'REJECTED'
  | 'RECALLED'
  | 'SUSPENDED';

export type QrStatus = 'ACTIVE' | 'CONSUMED' | 'EXPIRED' | 'REVOKED' | 'SUSPENDED';

export type TestResult = 'PASS' | 'FAIL' | 'HOLD' | 'PENDING' | 'NOT_TESTED';

export type FlagSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

// ─── API Envelope ───

export interface ApiResponse<T> {
  success: boolean;
  status: number;
  code?: string;
  message?: string;
  data: T;
  traceId?: string;
}

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  empty: boolean;
}

// ─── Auth ───

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user_uuid: string;
  user_name: string;
  user_type: string;
  role: string;
  organization_id?: number;
}

export interface LoginRequest {
  identity: string;
  pin: string;
}

export interface FarmerRegistrationRequest {
  aadhaarReference: string;
  otp: string;
  pin: string;
}

export interface PfRegistrationRequest {
  pfReference: string;
  aadhaarReference: string;
  otp: string;
  pin: string;
  userType: string;
  functionalType?: string;
}

export interface EmployeeRegistrationRequest {
  employeeId: string;
  aadhaarReference: string;
  organizationId: number;
  otp: string;
  pin: string;
  userType: string;
  functionalType?: string;
}

export interface RetailerRegistrationRequest {
  gstNumber: string;
  aadhaarReference: string;
  otp: string;
  pin: string;
}

// ─── Lot ───

export interface Lot {
  lotId: string;
  farmerUuid: string;
  productId: number;
  varietyId?: number;
  quantity: number;
  unit?: string;
  status: LotStatus;
  originLatitude?: number;
  originLongitude?: number;
  originAddress?: string;
  estimatedValue?: number;
  currentCustodianUuid?: string;
  currentCustodianRole?: string;
  qrId?: string;
  acceptedAt?: string;
  createdAt: string;
  updatedAt?: string;
  recalled: boolean;
  notes?: string;
}

export interface LotCreateRequest {
  productId: number;
  varietyId?: number;
  quantity: number;
  unit?: string;
  latitude?: number;
  longitude?: number;
  originAddress?: string;
  estimatedValue?: number;
  notes?: string;
}

// ─── Package ───

export interface Package {
  packageId: string;
  lotId: string;
  quantity: number;
  unit?: string;
  packageType?: string;
  status: LotStatus;
  currentCustodianUuid?: string;
  currentCustodianRole?: string;
  qrId?: string;
  testingStatus?: string;
  quarantined: boolean;
  recalled: boolean;
  notes?: string;
  createdAt: string;
}

export interface PackageSplitRequest {
  quantities: number[];
  packageType?: string;
  notes?: string;
}

// ─── Bundle ───

export interface Bundle {
  bundleId: string;
  manufacturerLotId: string;
  bundleType: string;
  quantity: number;
  unit: string;
  status: LotStatus;
  currentCustodianUuid?: string;
  currentCustodianRole?: string;
  qrId?: string;
  recalled: boolean;
  quarantined: boolean;
  retailerReceived: boolean;
  distributorVerified: boolean;
  notes?: string;
  createdAt: string;
}

// ─── Testing ───

export interface TestSubmitRequest {
  packageId: string;
  testProfileId: number;
  testDefinitionId?: number;
  standardRequirementId?: number;
  measuredValue: string;
  unit?: string;
  mandatory?: boolean;
  qrId?: string;
}

export interface TestResultResponse {
  testRecordId: string;
  objectType: string;
  objectId: string;
  testProfileId: number;
  testDefinitionId?: number;
  testerUuid: string;
  measurementSource: string;
  measuredValue: string;
  unit?: string;
  result: TestResult;
  standardName?: string;
  minThreshold?: string;
  maxThreshold?: string;
  mandatory: boolean;
  testedAt: string;
  anomalyFlag: boolean;
}

// ─── Manufacturer ───

export interface ManufacturerLot {
  manufacturerLotId: string;
  productId: number;
  manufacturerEmployeeUuid: string;
  productionQuantity: number;
  unit?: string;
  facilityName?: string;
  status: LotStatus;
  testingStatus?: string;
  qrId?: string;
  inputLotIds: string[];
  recalled: boolean;
  notes?: string;
  createdAt: string;
  bundles?: ManufacturerBundle[];
}

export interface ManufacturerBundle {
  bundleId: string;
  bundleType: string;
  quantity: number;
  unit: string;
  qrId: string;
  status: LotStatus;
  createdAt: string;
}

export interface ManufacturerLotCreateRequest {
  productId: number;
  inputLotIds: string[];
  productionQuantity: number;
  unit?: string;
  facilityName?: string;
  notes?: string;
}

// ─── Products ───

export interface Product {
  id: number;
  productCode: string;
  productName: string;
  category?: string;
  subCategory?: string;
  defaultUnit?: string;
  requiresPackaging?: boolean;
  requiresManufacturing?: boolean;
  fssaiApplicable?: boolean;
  regulatoryStandardType?: string;
  description?: string;
  active?: boolean;
}

export interface ProductVariety {
  id: number;
  varietyCode?: string;
  varietyName: string;
  active?: boolean;
}

// ─── Consumer / Public ───

/**
 * On-chain anchoring state of the verified batch.
 *
 * - `ANCHORED` — a confirmed transaction exists on Polygon Amoy.
 * - `QUEUED` — the anchor is waiting for a retry (chain was unreachable).
 * - `NOT_ANCHORED` — no anchor exists yet.
 * - `DISABLED` — on-chain anchoring is switched off on the server.
 */
export type BlockchainStatus = 'ANCHORED' | 'QUEUED' | 'NOT_ANCHORED' | 'DISABLED';

export interface ProductVerification {
  verificationStatus: string;
  productName?: string;
  manufacturer?: string;
  manufacturedAt?: string;
  qualityStatus?: string;
  traceabilityComplete: boolean;
  retailerReceived: boolean;
  recalled: boolean;
  reason?: string;
  traceEventCount: number;
  /** Truthful on-chain anchoring state — independent of the paper trail. */
  blockchainStatus?: BlockchainStatus;
  /** Transaction hash of the anchor, when there is one. */
  blockchainTxHash?: string;
}

// ─── Flags / Government ───

export interface Flag {
  id: number;
  flagType?: string;
  type?: string;
  severity?: string;
  entityType?: string;
  entityId?: string;
  status: string;
  description?: string;
  reason?: string;
  resolution?: string;
  assignedInvestigator?: string;
  investigatorUuid?: string;
  createdAt: string;
}

// ─── Complaints ───

export interface Complaint {
  complaintId: string;
  id?: string;
  category?: string;
  description?: string;
  status: string;
  resolution?: string;
  createdAt: string;
}

export interface ComplaintRequest {
  category: string;
  description: string;
}

// ─── Trace Events ───

export interface TraceEvent {
  eventType?: string;
  event?: string;
  type?: string;
  /** The event name the backend actually sends (e.g. LOT_ACCEPTED). */
  action?: string;
  actorUuid?: string;
  actor?: string;
  actorRole?: string;
  role?: string;
  previousState?: string;
  newState?: string;
  details?: string;
  metadata?: string;
  metadataJson?: string;
  latitude?: number;
  longitude?: number;
  createdAt?: string;
  occurredAt?: string;
  eventTimestamp?: string;
}

// ─── QR ───

export interface QrCredential {
  qrId: string;
  objectType?: string;
  objectId?: string;
  stage?: string;
  status: QrStatus;
  issuedAt?: string;
  expiresAt?: string;
  consumedAt?: string;
  consumedBy?: string;
  previousQrId?: string;
  nextQrId?: string;
}

/** One time-window of a QR's rotating code (the printed image never changes). */
export interface RotatingCode {
  qrId: string;
  code: string;
  windowSeconds: number;
  /** Epoch milliseconds at which this code expires (server clock). */
  windowEndsAt: number;
  status: string;
}

// ─── Government Investigation ───

export interface FullInvestigation {
  lot?: Lot;
  traceEvents: TraceEvent[];
  flags: Flag[];
}

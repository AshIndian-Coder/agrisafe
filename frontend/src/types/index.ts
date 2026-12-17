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
  /** The farmer's original origin QR (shows as consumed after pickup). */
  originQrId?: string;
  assignedCenterId?: string;
  assignedAgentUuid?: string;
  /** Manufacturer plant this lot is headed to (set at the first nodal centre). */
  destinationManufacturerUuid?: string;
  destinationCity?: string;
  /** Collecting-agent load (trip) carrying this lot. */
  tripId?: number;
  /** Whether the load's unified OTP has been verified at the centre. */
  tripOtpVerified?: boolean;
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
  nodalCenterId?: string;
  relayDestinationId?: string;
  destinationManufacturerUuid?: string;
  destinationCity?: string;
  assignedSupplierUuid?: string;
  routeSummary?: string;
  directDelivery?: boolean;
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

// ─── Collecting-agent load (trip) ───

export interface TripLotLine {
  lotId: string;
  farmerName?: string;
  farmName?: string;
  quantity: number;
  unit?: string;
  quantityKg?: number;
  status?: string;
  dateTime?: string;
  location?: string;
  reason?: string;
}

export interface TripSummary {
  tripId: number;
  agentUuid: string;
  agentName?: string;
  nodalCenterId?: string;
  capacityKg: number;
  totalKg: number;
  status: string;
  otpVerified: boolean;
  otpVerifiedAt?: string;
  otpExpiresAt?: string;
  createdAt?: string;
  deliveredAt?: string;
  accepted: TripLotLine[];
  rejected: TripLotLine[];
}

/** A lot packed at a nodal centre, with its child packages and QRs. */
export interface PackedLot {
  lotId: string;
  status: LotStatus;
  quantity: number;
  unit?: string;
  assignedCenterId?: string;
  createdAt?: string;
  packages: Package[];
}

/** A manufacturer plant a lot/package can be headed to. */
export interface DestinationOption {
  manufacturerUuid: string;
  name?: string;
  email?: string;
  city?: string;
  distanceKm?: number;
  /** DIRECT (single chain ≤200 km) or RELAY (nodal hops). */
  mode?: string;
  routeSummary?: string;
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
  nodalCenterId?: string;
  relayDestinationId?: string;
  /** QR shared by every numbered item inside the bundle. */
  itemQrId?: string;
  recalled: boolean;
  quarantined: boolean;
  retailerReceived: boolean;
  distributorVerified: boolean;
  /** Destination the carrying supplier must deliver to, if already fixed. */
  nextDestinationUuid?: string;
  nextDestinationRole?: string;
  notes?: string;
  createdAt: string;
}

/** A carrier's load: several bundles under one load QR and one OTP. */
export interface BundleLoad {
  loadId: string;
  qrId?: string;
  leg: 'SUPPLIER_TO_DISTRIBUTOR' | 'DISTRIBUTOR_TO_RETAILER' | string;
  status: string;
  createdByUuid?: string;
  carrierUuid?: string;
  receiverUuid?: string;
  receiverRole?: string;
  totalBundles: number;
  capacityKg?: number;
  createdAt?: string;
  bundles: Bundle[];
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
  latitude?: number;
  longitude?: number;
  locationName?: string;
}

export interface StandardRequirement {
  id: number;
  testCode?: string;
  testName: string;
  parameter?: string;
  unit?: string;
  minimumValue?: number | null;
  maximumValue?: number | null;
  mandatory: boolean;
  testMethodReference?: string;
  notes?: string;
}

export interface PackageTestContext {
  packageInfo: Package;
  lotId: string;
  productName?: string;
  productCode?: string;
  /** Product category — used to pick solid vs liquid test properties. */
  category?: string;
  lotUnit?: string;
  requirements: StandardRequirement[];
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
  /** QR shared by every numbered item inside the bundle. */
  itemQrId?: string;
  items?: Array<{ itemNumber: number; itemQrId: string }>;
  status: LotStatus;
  createdAt: string;
}

export interface ManufacturerLotLineage {
  manufacturerLotId: string;
  inputs: Array<{
    inputId: string;
    parentLotId: string;
    farmerName?: string;
    farmerUuid?: string;
    quantity?: number;
    unit?: string;
    originAddress?: string;
  }>;
}

export interface UserProfile {
  uuid: string;
  name: string;
  email: string;
  mobileNumber?: string;
  age?: number;
  userType: string;
  organizationId?: number;
  walletAddress?: string;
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
  farmName?: string;
  farmState?: string;
  bundleId?: string;
  /** Production batch (manufacturer lot) behind the bundle. */
  batchId?: string;
  /** Every farm origin merged into the batch, as "Farm · State". */
  originPlaces?: string[];
  manufacturingDate?: string;
  expiryDate?: string;
  purityPercent?: number;
}

/** A freshly issued transfer code plus the person expected to verify it. */
export interface IssuedOtp {
  otp: string;
  expiresAt?: string;
  receiverName?: string;
  receiverEmail?: string;
  receiverRole?: string;
}

// ─── Admin console ───

export interface AdminUser {
  uuid: string;
  name?: string;
  email?: string;
  userType?: string;
  roles: string[];
  active: boolean;
  baseCenterId?: string;
  territory?: string;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface AdminActivity {
  eventId: string;
  action?: string;
  actorName?: string;
  actorRole?: string;
  objectType?: string;
  objectId?: string;
  occurredAt?: string;
  locationName?: string;
  latitude?: number;
  longitude?: number;
}

export interface AdminSettings {
  blockchainAnchoringEnabled: boolean;
  chainWired: boolean;
  network?: string;
  mailEnabled: boolean;
}

/** Roles the admin console can create. Mirrors the backend UserType enum. */
export const ADMIN_ROLE_TYPES = [
  'FARMER',
  'COLLECTING_AGENT',
  'TESTING_AGENT',
  'NODAL_CENTER_AGENT',
  'SUPPLIER',
  'MANUFACTURER_EMPLOYEE',
  'DISTRIBUTOR_EMPLOYEE',
  'RETAILER',
  'GOVERNMENT_EMPLOYEE',
  'GOVERNMENT_INVESTIGATOR',
  'SYSTEM_ADMIN',
] as const;

// ─── Flags / Government ───

export interface Flag {
  id: number;
  /** Business id (FLG-XXXXXXXX) used by the resolve/assign endpoints. */
  flagId?: string;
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
  actorName?: string;
  actor?: string;
  actorRole?: string;
  role?: string;
  locationName?: string;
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
  /** Scans allowed in the current stage (null = unlimited). */
  scanLife?: number | null;
  /** Scans spent in the current stage. */
  scanCount?: number;
  allowedScannerRoles?: string | null;
  freeScannerRoles?: string | null;
}

// ─── Government Investigation ───

export interface FullInvestigation {
  lot?: Lot;
  traceEvents: TraceEvent[];
  flags: Flag[];
}

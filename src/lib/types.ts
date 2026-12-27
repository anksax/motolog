export type VehicleKind = "bike" | "car";

export type VehicleModelId =
  | "himalayan-450"
  | "duke-390"
  | "speed-400"
  | "cb350-hness"
  | "virtus-gt"
  | "thar-roxx"
  | "i20-nline"
  | "custom-bike"
  | "custom-car";

export type LiveryId = "amber" | "crimson" | "british" | "rally" | "titanium";

export interface LiveryTheme {
  id: LiveryId;
  name: string;
  hex: string;
  hoverHex: string;
  inkHex: string;
}

export interface Vehicle {
  id: string;
  kind: VehicleKind;
  modelId: VehicleModelId;
  nickname: string;
  brand: string;
  model: string;
  year: number;
  engineLabel: string; // e.g. "452 cc" or "1.5L TSI"
  fuelType: "Petrol" | "Diesel" | "E20" | "CNG";
  transmission: string; // e.g. "6-spd MT" or "7-spd DSG"
  tankCapacityL: number;
  currentOdometerKm: number;
  purchasePriceInr: number;
  color: string;
  liveryId: LiveryId;
  registrationNo: string;
  installedAccessoryIds: string[];
}

export interface Attachment {
  name: string;
  mimeType: string;
  dataUrl: string; // base64 data URL (images compressed for localStorage)
  sizeBytes: number;
  uploadedAt: string; // YYYY-MM-DD
}

export type DocumentCategory =
  | "Insurance"
  | "RC"
  | "PUC"
  | "Driving License"
  | "Warranty"
  | "Road Tax"
  | "Other";

export interface VehicleDocument {
  id: string;
  bikeId: string; // vehicleId
  category: DocumentCategory;
  title: string;
  documentNumber: string;
  issuer?: string;
  issueDate?: string;
  expiryDate?: string;
  notes?: string;
  attachment?: Attachment;
}

export type FuelGrade =
  | "Regular"
  | "XP95"
  | "Power95"
  | "V-Power"
  | "Speed97"
  | "Diesel"
  | "E20";

export type ExpenseCategory =
  | "Tolls"
  | "Parking"
  | "Fines"
  | "Detailing"
  | "Gear & Safety"
  | "Insurance"
  | "Road Tax"
  | "Other";

export interface ExtraExpense {
  id: string;
  bikeId: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  title: string;
  amount: number;
  odometerKm?: number;
  notes?: string;
}

export interface FuelLog {
  id: string;
  bikeId: string; // vehicleId (kept as bikeId for storage compat)
  date: string;
  odometerKm: number;
  litres: number;
  pricePerLitre: number;
  totalCost: number;
  isFullTank: boolean;
  missedPrevious?: boolean;
  fuelGrade?: FuelGrade;
  station: string;
  ridingMode: "City" | "Highway" | "Mixed" | "Off-road";
  note?: string;
  receipt?: Attachment;
}

export type ServiceCategory =
  | "Periodic Service"
  | "Engine Oil"
  | "Chain & Sprocket"
  | "Brakes"
  | "Tyres"
  | "Battery & Electrical"
  | "Suspension"
  | "Alignment & Balancing"
  | "Other";

export interface ServiceLog {
  id: string;
  bikeId: string;
  date: string;
  odometerKm: number;
  category: ServiceCategory;
  title: string;
  workshop: string;
  isAuthorizedWorkshop?: boolean;
  partsCost: number;
  laborCost: number;
  totalCost: number;
  notes?: string;
  receipt?: Attachment; // legacy single receipt (kept for backup compat)
  receipts?: Attachment[]; // multiple receipts per service
}

export type TransportReason =
  | "Relocation"
  | "Touring Ship-Out"
  | "Breakdown / Tow"
  | "Dealer / Service Transfer"
  | "Track Day"
  | "Purchase Delivery"
  | "Storage"
  | "Other";

export type TransportMode =
  | "Enclosed Truck"
  | "Flatbed"
  | "Train"
  | "Open Carrier"
  | "Tow Truck"
  | "Other";

export interface TransportLog {
  id: string;
  bikeId: string;
  date: string; // YYYY-MM-DD
  fromLocation: string;
  toLocation: string;
  carrier?: string;
  mode: TransportMode;
  reason: TransportReason;
  reasonDetails?: string;
  odometerKm?: number;
  costInr?: number;
  receipt?: Attachment;
}

export type OwnershipEventType =
  | "Owner Change"
  | "RC Update"
  | "Hypothecation Removal"
  | "Hypothecation Addition"
  | "State Re-registration / NOC"
  | "Number Plate Change"
  | "Color / Mod Endorsement"
  | "Fitness Renewal"
  | "Other";

export interface OwnershipEvent {
  id: string;
  bikeId: string;
  date: string; // YYYY-MM-DD
  type: OwnershipEventType;
  title: string;
  previousValue?: string; // e.g. old owner, old reg no, bank name
  newValue: string; // e.g. new owner, new reg no, loan cleared
  rtoOrCity?: string;
  referenceNo?: string; // Form 29/30, NOC #, RC smart card #
  odometerKm?: number;
  feeInr?: number;
  notes?: string;
  attachment?: Attachment;
}

export interface ServiceReminder {
  id: string;
  bikeId: string;
  title: string;
  category: ServiceCategory | "Insurance" | "PUC";
  intervalKm?: number;
  lastDoneOdometerKm?: number;
  intervalMonths?: number;
  lastDoneDate: string;
  estimatedCost?: number;
  notes?: string;
}

export interface CommunityBenchmark {
  modelId: VehicleModelId;
  sampleSize: number;
  avgMileageKmpl: number;
  cityMileageKmpl: number;
  highwayMileageKmpl: number;
  top10MileageKmpl: number;
  avgCostPerKmInr: number;
  avgAnnualServiceInr: number;
  firstServiceAvgInr: number;
  secondServiceAvgInr: number;
  commonIssues: { title: string; percentAffected: number }[];
}

export type AccessoryProblemCategory =
  | "Wind & Highway Comfort"
  | "Seat & Cabin Comfort"
  | "Protection & Armor"
  | "Luggage & Utility"
  | "Lighting & Visibility"
  | "Controls & Performance"
  | "Care & Maintenance";

export interface AccessoryOption {
  id: string;
  brand: string;
  name: string;
  tier: "Budget" | "Mid-Range" | "Premium";
  priceInr: number;
  rating: number;
  reviewCount: number;
  pros: string[];
  cons: string[];
  installDifficulty: "DIY (15 min)" | "DIY (45 min)" | "Workshop Recommended";
  affiliateVendor: "Amazon India" | "Bikester Global" | "LRL Motors" | "Riders Junction";
  affiliateUrl: string;
  commissionPct: number;
}

export interface AccessoryProblemGroup {
  id: string;
  problemTitle: string;
  problemDescription: string;
  category: AccessoryProblemCategory;
  compatibleKinds: VehicleKind[];
  adoptionPercent: number;
  benefits: string[];
  options: AccessoryOption[];
}

export type RoadType =
  | "Twisty"
  | "Highway"
  | "Mountain"
  | "Coastal"
  | "City Loop"
  | "Off-road";

export interface RoutePoint {
  km: number;
  elevationM: number;
  speedKmph: number;
}

export interface RideRoute {
  id: string;
  bikeId: string;
  modelId: VehicleModelId;
  name: string;
  region: string;
  date: string;
  distanceKm: number;
  durationMin: number;
  avgSpeedKmph: number;
  topSpeedKmph: number;
  elevationGainM: number;
  roadType: RoadType;
  difficulty: "Easy" | "Moderate" | "Challenging";
  isCommunityRoute?: boolean;
  ridersCount: number;
  communityBestTimeMin?: number;
  communityAvgSpeedKmph?: number;
  notes?: string;
  pathCoords: [number, number][];
  telemetry: RoutePoint[];
  saved?: boolean;
}

export interface AffiliateClickStats {
  [optionId: string]: number;
}

export type PostCategory = "Trip" | "Build" | "Economy" | "Help" | "Service";

export interface PostComment {
  id: string;
  author: string;
  vehicleLabel: string;
  timeAgo: string;
  text: string;
}

export interface CommunityPost {
  id: string;
  author: string;
  handle: string;
  vehicleModel: string;
  modelId: VehicleModelId;
  kind: VehicleKind;
  category: PostCategory;
  timeAgo: string;
  location: string;
  title: string;
  body: string;
  stats?: { label: string; value: string }[];
  likes: number;
  likedByMe?: boolean;
  bookmarked?: boolean;
  comments: PostComment[];
}

export interface CommunityMeetup {
  id: string;
  title: string;
  dateLabel: string; // DD/MM · time
  city: string;
  routeSummary: string;
  host: string;
  vehicleFocus: "Bikes" | "Cars" | "All";
  attendees: number;
  joined?: boolean;
}

export interface WorkshopListing {
  id: string;
  name: string;
  city: string;
  area: string;
  type: "Authorized" | "Independent";
  vehicleKind: VehicleKind | "both";
  rating: number;
  verifiedBills: number;
  avgBillInr: number;
  turnaround: string;
  specialties: string[];
  topNote: string;
}

export interface AuthUser {
  name: string;
  email: string;
  picture?: string;
}

export interface DriveSyncMeta {
  fileId?: string;
  lastSyncedAt?: string; // ISO string
}

export interface UserProfile {
  name: string;
  nametag: string; // e.g. "@ankur"
  overviewTag: string; // e.g. "Touring & Daily Garage"
  city: string;
  bio: string;
}

export type NewsSourceCategory =
  | "Company"
  | "Magazine"
  | "Channel"
  | "Blog"
  | "Club";

export interface NewsSource {
  id: string;
  name: string;
  category: NewsSourceCategory;
  url?: string;
  favourite?: boolean;
}

export type NewsCategory =
  | "Recall"
  | "Launch"
  | "Update"
  | "Review"
  | "Industry"
  | "Accessories";

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  sourceId: string;
  sourceName: string;
  publishedDate: string; // YYYY-MM-DD
  category: NewsCategory;
  url?: string;
  keywords: string[];
  modelIds?: VehicleModelId[];
  bookmarked?: boolean;
}

export interface AppState {
  activeBikeId: string;
  syncLiveryWithVehicle: boolean;
  globalLiveryId: LiveryId;
  personalMode: boolean;
  peerOptIn: boolean; // Strictly opt-in anonymized data sharing
  peerSharedVehicleIds: string[]; // Specific vehicle IDs opted into benchmarks
  authUser: AuthUser | null;
  driveSync: DriveSyncMeta;
  userProfile: UserProfile;
  bikes: Vehicle[];
  fuelLogs: FuelLog[];
  serviceLogs: ServiceLog[];
  reminders: ServiceReminder[];
  documents: VehicleDocument[];
  expenses: ExtraExpense[];
  transportLogs: TransportLog[];
  ownershipEvents: OwnershipEvent[];
  routes: RideRoute[];
  posts: CommunityPost[];
  meetups: CommunityMeetup[];
  workshops: WorkshopListing[];
  newsSources: NewsSource[];
  newsArticles: NewsArticle[];
  affiliateClicks: AffiliateClickStats;
}

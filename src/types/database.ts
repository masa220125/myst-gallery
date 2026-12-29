export type Locale = "en" | "ja";

export type ArtworkCategory = "flat_light" | "sculptural_functional";

export type ArtworkStatus =
  | "draft"
  | "available"
  | "on_hold"
  | "sold"
  | "archived";

export type MediaType = "image" | "room_image" | "video";

export type ChainStatus = "pending" | "confirmed";

export type PreferredContact =
  | "email"
  | "whatsapp"
  | "online_meeting"
  | "other";

export type InquiryStatus =
  | "new"
  | "guided"
  | "in_negotiation"
  | "closed_won"
  | "closed_lost";

export type AnalyticsEventName =
  | "view_artwork"
  | "play_craft_video"
  | "click_digital_seal"
  | "click_whatsapp_cta"
  | "start_inquiry_form"
  | "submit_inquiry_form"
  | "switch_language";

export type AdminRole = "super_admin" | "editor";

export type WebhookStatus = "processing" | "processed" | "failed";

export interface Artist {
  id: string;
  slug: string;
  name_ja: string;
  name_en: string;
  region_ja: string;
  region_en: string;
  bio_ja: string;
  bio_en: string;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

export interface Artwork {
  id: string;
  artwork_code: string;
  artist_id: string;
  category: ArtworkCategory;
  status: ArtworkStatus;
  price_jpy: number;
  price_usd_override: number | null;
  title_ja: string;
  title_en: string;
  story_ja: string;
  story_en: string;
  materials_ja: string;
  materials_en: string;
  dimensions_cm: string;
  dimensions_inch: string;
  weight_g: number | null;
  shipping_note_ja: string;
  shipping_note_en: string;
  is_featured: boolean;
  display_order: number;
  published_at: string | null;
  hold_expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArtworkMedia {
  id: string;
  artwork_id: string;
  media_type: MediaType;
  url: string;
  poster_url: string | null;
  subtitle_ja_url: string | null;
  subtitle_en_url: string | null;
  alt_ja: string;
  alt_en: string;
  width: number;
  height: number;
  sort_order: number;
  created_at: string;
}

export interface SealRevisionLog {
  timestamp: string;
  reason: string;
  payload_sha256: string;
}

export interface DigitalSeal {
  id: string;
  seal_code: string;
  artwork_id: string;
  artist_approved_date: string;
  summary_ja: string;
  summary_en: string;
  payload_sha256: string;
  chain_type: string;
  chain_status: ChainStatus;
  ots_proof_base64: string | null;
  tx_reference: string | null;
  anchored_at: string | null;
  verification_url: string | null;
  revision_logs: SealRevisionLog[];
  created_at: string;
  updated_at: string;
}

export interface Inquiry {
  id: string;
  inquiry_number: string;
  idempotency_key: string;
  artwork_id: string | null;
  customer_name: string;
  customer_email: string;
  country_region: string;
  preferred_contact: PreferredContact | null;
  message: string | null;
  locale: Locale;
  privacy_agreed_at: string;
  privacy_policy_version: string;
  status: InquiryStatus;
  internal_memo: string | null;
  last_contacted_at: string;
  created_at: string;
  updated_at: string;
}

export interface SiteSetting {
  key: string;
  value: Record<string, unknown>;
  updated_at: string;
}

export interface AnalyticsEvent {
  id: number;
  event_name: AnalyticsEventName;
  artwork_id: string | null;
  locale: Locale;
  created_at: string;
}

export interface AdminUser {
  user_id: string;
  email: string;
  role: AdminRole;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  admin_user_id: string | null;
  action: string;
  target_table: string;
  target_id: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}

export interface WebhookEvent {
  provider: string;
  event_id: string;
  event_type: string;
  status: WebhookStatus;
  processed_at: string | null;
  created_at: string;
}

export interface ArtworkWithRelations extends Artwork {
  artist: Artist | null;
  artwork_media: ArtworkMedia[];
  digital_seals: DigitalSeal | DigitalSeal[] | null;
}

export interface SiteRuntimeSettings {
  usdJpyRate: number;
  rateUpdatedAt: string;
  maintenanceMode: boolean;
}

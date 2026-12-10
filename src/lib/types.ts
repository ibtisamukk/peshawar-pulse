export type CategoryId =
  | "road_damage"
  | "garbage"
  | "streetlight"
  | "water"
  | "traffic"
  | "power"
  | "other";

export type IssueStatus = "active" | "resolved";

export interface Issue {
  id: string;
  title: string;
  description: string;
  category: CategoryId;
  area: string;
  location_detail: string;
  lat: number;
  lng: number;
  status: IssueStatus;
  confirmations_count: number;
  photo_url: string | null;
  reporter_id: string;
  reporter_name: string;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface IssueConfirmation {
  id: string;
  issue_id: string;
  user_id: string;
  created_at: string;
}

export interface IssueUpdate {
  id: string;
  issue_id: string;
  user_id: string;
  author_name: string;
  update_type: "reported" | "confirmed" | "resolved" | "reopened" | "comment";
  note: string;
  created_at: string;
}

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotColor: string;
}

export interface Neighborhood {
  name: string;
  zone: string;
  lat: number;
  lng: number;
  description: string;
}

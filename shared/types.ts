export interface User {
  id: number;
  email: string;
  name: string;
  role: 'admin' | 'officer' | 'farmer';
  location?: string;
  officer_id?: number;
}

export interface Crop {
  id: number;
  name: string;
  scientific_name?: string;
  category: string;
  min_rain_mm: number;
  ideal_rain_mm: number;
  max_rain_mm: number;
  water_req: number;
  maturity_days: number;
  drought_tolerance: string;
  yield_potential?: string;
  description?: string;
}

export interface Forecast {
  below_normal: number;
  normal: number;
  above_normal: number;
  predicted_rainfall_mm: number;
  predicted_class: 'Below Normal' | 'Normal' | 'Above Normal';
  dryspell_risk: string;
  dryspell_risk_prob: number;
  onset_doy?: number;
  used_real_model: boolean;
  generated_at: string;
  historical_normal_mm: number;
  vs_normal_pct: number;
}

export interface Decision {
  id: number;
  farmer_id: number;
  farmer_name?: string;
  season: string;
  reasoning?: string;
  crops: string[];
  timestamp: string;
  district?: string;
  season_outcome?: string;
  yield_estimate_tha?: number;
}

export interface ScoredCrop extends Crop {
  score_crop: number;
  is_compatible: boolean;
}

export interface AuditLog {
  id: number;
  action: string;
  actor: string;
  details: string;
  created_at: string;
}

export interface YieldRecord {
  id: number;
  farmer_id: number;
  crop_name: string;
  season: string;
  actual_yield_kg?: number;
  yield_category?: 'Poor' | 'Fair' | 'Good' | 'Excellent';
  rainfall_actual_mm?: number;
  notes?: string;
  recorded_at: string;
}
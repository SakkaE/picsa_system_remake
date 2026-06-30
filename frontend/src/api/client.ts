// All API functions
const getHeaders = () => {
  const token = localStorage.getItem('picsa_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

const handleResponse = async (res: Response) => {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
};

// Crops
export const fetchCrops = () => fetch('/api/crops').then(handleResponse);
export const createCrop = (data: any) => fetch('/api/crops', { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);
export const updateCrop = (id: number, data: any) => fetch(`/api/crops/${id}`, { method: 'PUT', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);
export const deleteCrop = (id: number) => fetch(`/api/crops/${id}`, { method: 'DELETE', headers: getHeaders() }).then(handleResponse);

// Climate
export const fetchDistricts = () => fetch('/api/districts').then(handleResponse);
export const fetchClimateHistory = () => fetch('/api/climate/history').then(handleResponse);
export const createClimateRecord = (data: any) => fetch('/api/climate', { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);
export const deleteClimateRecord = (year: number, district: string) => fetch(`/api/climate/${year}?district=${encodeURIComponent(district)}`, { method: 'DELETE', headers: getHeaders() }).then(handleResponse);

// Forecast
export const fetchDistrictForecast = (district: string) => fetch(`/api/forecast/${encodeURIComponent(district)}`).then(handleResponse);
export const fetchPredictedSeason = (district: string) => fetch(`/api/predict-season?district=${encodeURIComponent(district)}`).then(handleResponse);
export const fetchRecommendedCrops = (district: string) => fetch(`/api/recommend-crops?district=${encodeURIComponent(district)}`).then(handleResponse);

// Decisions
export const fetchDecisions = (farmerId?: number) => {
  const url = farmerId ? `/api/decisions/farmer/${farmerId}` : '/api/decisions';
  return fetch(url, { headers: getHeaders() }).then(handleResponse);
};
export const submitDecision = (data: any) => fetch('/api/decisions', { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);
export const recordDecisionOutcome = (id: number, data: any) => fetch(`/api/decisions/${id}/outcome`, { method: 'PATCH', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);

// Yield Records
export const submitYieldRecord = (data: any) => fetch('/api/yield-records', { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);
export const fetchYieldRecords = () => fetch('/api/yield-records', { headers: getHeaders() }).then(handleResponse);
export const fetchMyYieldRecords = (farmerId: number) => fetch(`/api/yield-records/farmer/${farmerId}`, { headers: getHeaders() }).then(handleResponse);

// Crop Comparison
export const fetchCropsComparison = (farmerId: number) => fetch(`/api/farmer/crop-comparison/${farmerId}`, { headers: getHeaders() }).then(handleResponse);

// Advisories
export const fetchAdvisories = (district?: string) => {
  const url = district ? `/api/officer/advisories?district=${encodeURIComponent(district)}` : '/api/officer/advisories';
  return fetch(url).then(handleResponse);
};
export const fetchCropAdvisory = (cropName: string, category: string) => fetch(`/api/advisory/${encodeURIComponent(cropName)}/${encodeURIComponent(category)}`).then(handleResponse);

// Officer
export const fetchAssignedFarmers = (officerId: number) => fetch(`/api/officer/assigned-farmers/${officerId}`, { headers: getHeaders() }).then(handleResponse);
export const fetchOfficerSummary = (officerId: number) => fetch(`/api/officer/farmer-choices-aggregated/${officerId}`, { headers: getHeaders() }).then(handleResponse);
export const submitAdvisoryMessage = (data: any) => fetch('/api/officer/advisories', { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);

// Admin Users
export const fetchUsers = () => fetch('/api/admin/users', { headers: getHeaders() }).then(handleResponse);
export const createUser = (data: any) => fetch('/api/admin/users', { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);
export const deleteUser = (id: number) => fetch(`/api/admin/users/${id}`, { method: 'DELETE', headers: getHeaders() }).then(handleResponse);

// Admin ML
export const fetchMlStatus = () => fetch('/api/admin/ml/status', { headers: getHeaders() }).then(handleResponse);
export const triggerModelTraining = () => fetch('/api/admin/ml/train', { method: 'POST', headers: getHeaders() }).then(handleResponse);
export const triggerForecastGeneration = (data: any) => fetch('/api/admin/forecast/generate', { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);
export const runStressTestPrediction = (params: any) => fetch('/api/admin/ml/predict-stress-test', { method: 'POST', headers: getHeaders(), body: JSON.stringify(params) }).then(handleResponse);
export const syncExternalOni = (data: any) => fetch('/api/admin/external/oni', { method: 'POST', headers: getHeaders(), body: JSON.stringify(data) }).then(handleResponse);
export const triggerRetrainWithYield = () => fetch('/api/admin/ml/retrain-with-yield', { method: 'POST', headers: getHeaders() }).then(handleResponse);
export const fetchFeatureImportance = () => fetch('/api/admin/ml/feature-importance', { headers: getHeaders() }).then(handleResponse);
export const fetchAuditLogs = () => fetch('/api/admin/logs', { headers: getHeaders() }).then(handleResponse);
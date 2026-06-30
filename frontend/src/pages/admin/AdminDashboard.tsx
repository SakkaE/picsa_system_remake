import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchUsers,
  createUser,
  deleteUser,
  fetchCrops,
  createCrop,
  updateCrop,
  deleteCrop,
  fetchClimateHistory,
  createClimateRecord,
  deleteClimateRecord,
  fetchDistricts,
  fetchMlStatus,
  triggerModelTraining,
  triggerForecastGeneration,
  runStressTestPrediction,
  syncExternalOni,
  triggerRetrainWithYield,
  fetchFeatureImportance,
  fetchAuditLogs,
  fetchYieldRecords,
} from '../../api/client';

interface AdminDashboardProps {
  tab: 'admin_users' | 'admin_crops' | 'admin_ml' | 'admin_climate' | 'admin_audit';
}

export default function AdminDashboard({ tab }: AdminDashboardProps) {
  console.log('AdminDashboard tab prop:', tab); // debug

  // Fallback: if tab invalid, default to admin_users
  const validTabs = ['admin_users', 'admin_crops', 'admin_ml', 'admin_climate', 'admin_audit'];
  const activeTab = validTabs.includes(tab) ? tab : 'admin_users';

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Users state
  const [users, setUsers] = useState<any[]>([]);
  const [newUser, setNewUser] = useState({ full_name: '', email: '', password: '', role: 'FARMER', location_id: '' });
  const [districts, setDistricts] = useState<string[]>([]);

  // Crops state
  const [crops, setCrops] = useState<any[]>([]);
  const [editingCrop, setEditingCrop] = useState<any | null>(null);
  const [cropForm, setCropForm] = useState({ name: '', category: '', min_rain_mm: '', max_rain_mm: '', maturity_days: '' });

  // Climate state
  const [climateData, setClimateData] = useState<any[]>([]);
  const [climateForm, setClimateForm] = useState({ district: '', year: '', rainfall: '' });

  // ML state
  const [mlStatus, setMlStatus] = useState<any>(null);
  const [forecastForm, setForecastForm] = useState({ target_year: '', enso: '0', iod: '0' });
  const [stressForm, setStressForm] = useState({ district: '', enso: '0', iod: '0', lag1: '0', lag2: '0', rolling: '0', std: '0' });
  const [oniForm, setOniForm] = useState({ year: '', enso: '0', iod: '0', note: '' });
  const [featureImportance, setFeatureImportance] = useState<any>(null);
  const [yieldRecords, setYieldRecords] = useState<any[]>([]);

  // Audit state
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Load data when activeTab changes
  useEffect(() => {
    if (activeTab === 'admin_users') loadUsers();
    else if (activeTab === 'admin_crops') loadCrops();
    else if (activeTab === 'admin_climate') loadClimate();
    else if (activeTab === 'admin_ml') loadMlData();
    else if (activeTab === 'admin_audit') loadAudit();
  }, [activeTab]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const [usersData, districtsData] = await Promise.all([fetchUsers(), fetchDistricts()]);
      setUsers(usersData);
      setDistricts(districtsData);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const loadCrops = async () => {
    setLoading(true);
    try {
      const data = await fetchCrops();
      setCrops(data);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const loadClimate = async () => {
    setLoading(true);
    try {
      const [data, districtsData] = await Promise.all([fetchClimateHistory(), fetchDistricts()]);
      setClimateData(data);
      setDistricts(districtsData);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const loadMlData = async () => {
    setLoading(true);
    try {
      const [status, feat, yields] = await Promise.all([
        fetchMlStatus(),
        fetchFeatureImportance().catch(() => ({ feature_importances: [] })),
        fetchYieldRecords().catch(() => []),
      ]);
      setMlStatus(status);
      setFeatureImportance(feat);
      setYieldRecords(yields);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  const loadAudit = async () => {
    setLoading(true);
    try {
      const logs = await fetchAuditLogs();
      setAuditLogs(logs);
    } catch (err: any) { setError(err.message); }
    setLoading(false);
  };

  // User CRUD
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createUser(newUser);
      alert('User created');
      loadUsers();
      setNewUser({ full_name: '', email: '', password: '', role: 'FARMER', location_id: '' });
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  const handleDeleteUser = async (id: number) => {
    if (!confirm('Delete this user?')) return;
    try {
      await deleteUser(id);
      loadUsers();
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  // Crop CRUD
  const handleCreateCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createCrop(cropForm);
      loadCrops();
      setCropForm({ name: '', category: '', min_rain_mm: '', max_rain_mm: '', maturity_days: '' });
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  const handleUpdateCrop = async (id: number) => {
    if (!editingCrop) return;
    try {
      await updateCrop(id, editingCrop);
      loadCrops();
      setEditingCrop(null);
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  const handleDeleteCrop = async (id: number) => {
    if (!confirm('Delete this crop?')) return;
    try {
      await deleteCrop(id);
      loadCrops();
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  // Climate
  const handleAddClimate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createClimateRecord({
        district: climateForm.district,
        year: parseInt(climateForm.year),
        annual_rainfall_mm: parseFloat(climateForm.rainfall),
      });
      loadClimate();
      setClimateForm({ district: '', year: '', rainfall: '' });
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  const handleDeleteClimate = async (year: number, district: string) => {
    if (!confirm('Delete this record?')) return;
    try {
      await deleteClimateRecord(year, district);
      loadClimate();
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  // ML actions
  const handleTrain = async () => {
    if (!confirm('Start model training?')) return;
    try {
      await triggerModelTraining();
      alert('Training started! Check status.');
      loadMlData();
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  const handleGenerateForecast = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await triggerForecastGeneration({
        target_year: parseInt(forecastForm.target_year),
        enso: parseFloat(forecastForm.enso),
        iod: parseFloat(forecastForm.iod),
      });
      alert('Forecast generation started!');
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  const handleStressTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = await runStressTestPrediction({
        district: stressForm.district,
        enso: parseFloat(stressForm.enso),
        iod: parseFloat(stressForm.iod),
        lag1: parseFloat(stressForm.lag1),
        lag2: parseFloat(stressForm.lag2),
        rolling: parseFloat(stressForm.rolling),
        std: parseFloat(stressForm.std),
      });
      alert('Result: ' + JSON.stringify(result, null, 2));
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  const handleOniOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await syncExternalOni({
        year: parseInt(oniForm.year),
        enso: parseFloat(oniForm.enso),
        iod: parseFloat(oniForm.iod),
        note: oniForm.note,
      });
      alert('ONI override logged.');
      setOniForm({ year: '', enso: '0', iod: '0', note: '' });
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  const handleRetrainWithYield = async () => {
    if (!confirm('Retrain model using yield data?')) return;
    try {
      await triggerRetrainWithYield();
      alert('Retraining started!');
    } catch (err: any) { alert('Error: ' + err.message); }
  };

  // --- renderContent: ONLY ONE DEFINITION ---
  const renderContent = () => {
    if (loading) return <p>Loading...</p>;
    if (error) return <p className="text-red-600">Error: {error}</p>;

   switch (activeTab) {
  case 'admin_users':
    return <div>Users Content</div>;
  case 'admin_crops':
    return <div>Crops Content</div>;
  case 'admin_climate':
    return <div>Climate Content</div>;
  case 'admin_ml':
    return <div>ML Content</div>;
  case 'admin_audit':
    return <div>Audit Content</div>;
  default:
    return <div>Select a tab from the sidebar.</div>;
}
  // --- end renderContent ---

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Admin Dashboard</h2>
      {renderContent()}
    </div>
  );
}

}
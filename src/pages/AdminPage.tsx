import React, { useState, useRef, useMemo, useEffect } from 'react';
import { 
  Upload, FileSpreadsheet, Download, Trash2, 
  CheckCircle2, AlertTriangle, Table as TableIcon, 
  BarChart3, Database, ArrowLeft, LogOut, Search,
  Users, Layers, Clock, LayoutDashboard, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { storageService } from '../lib/storage';
import { auth } from '../lib/firebase';
import { Person, AppStats } from '../types';

export default function AdminPage() {
  const [data, setData] = useState<Person[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'stats' | 'data' | 'upload'>('stats');
  const [meta, setMeta] = useState<any>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    setIsLoading(true);
    try {
      const [fetchedData, fetchedMeta] = await Promise.all([
        storageService.getData(),
        storageService.getMetadata()
      ]);
      setData(fetchedData);
      setMeta(fetchedMeta);
    } catch (err) {
      setError('ไม่สามารถโหลดข้อมูลจาก Firebase ได้');
    } finally {
      setIsLoading(false);
    }
  };

  const stats = useMemo((): AppStats => {
    const names = new Set();
    let duplicates = 0;
    data.forEach(p => {
      const full = `${p.firstName} ${p.lastName}`.toLowerCase();
      if (names.has(full)) duplicates++;
      names.add(full);
    });

    return {
      totalRecords: data.length,
      duplicateNames: duplicates,
      lastUpdated: meta?.lastUpdated?.toMillis?.() || Date.now(),
    };
  }, [data, meta]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setError(null);
    setSuccess(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];

        // Convert to 2D array to find header row anywhere
        const rawData = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
        
        let headerRowIndex = -1;
        let colIndices = { originalId: -1, firstName: -1, lastName: -1 };

        // Search for the row containing "ชื่อ"
        for (let i = 0; i < rawData.length; i++) {
          const row = rawData[i];
          if (!row || !Array.isArray(row)) continue;
          
          const firstNameIdx = row.findIndex(c => String(c || '').trim() === 'ชื่อ');
          if (firstNameIdx !== -1) {
            headerRowIndex = i;
            colIndices.firstName = firstNameIdx;
            colIndices.lastName = row.findIndex(c => String(c || '').trim().includes('นามสกุล'));
            colIndices.originalId = row.findIndex(c => 
              String(c || '').trim().includes('เลขที่') || 
              String(c || '').trim().includes('ลำดับ') ||
              String(c || '').trim().includes('No')
            );
            break;
          }
        }

        if (headerRowIndex === -1) {
          setError('ไม่พบแถวที่มีหัวคอลัมน์ชื่อ "ชื่อ" กรุณาตรวจสอบว่าในไฟล์มีคำว่า "ชื่อ" หรือไม่');
          setIsUploading(false);
          return;
        }

        // Map data from rows after the header
        const mappedData: Person[] = rawData.slice(headerRowIndex + 1)
          .filter(row => row[colIndices.firstName]) // Must have at least a first name
          .map((row, index) => ({
            id: (index + 1).toString(),
            firstName: String(row[colIndices.firstName] || '').trim(),
            lastName: colIndices.lastName !== -1 ? String(row[colIndices.lastName] || '').trim() : '',
            originalId: colIndices.originalId !== -1 ? String(row[colIndices.originalId] || '').trim() : (index + 1).toString(),
          }));

        if (mappedData.length === 0) {
          setError('ไม่พบข้อมูลรายชื่อใต้แถวหัวตาราง');
          setIsUploading(false);
          return;
        }

        setPreviewData(mappedData);
        setSuccess(`สแกนไฟล์สำเร็จ! พบข้อมูล ${mappedData.length} รายการ จากแถวที่ ${headerRowIndex + 1}`);
        setActiveTab('upload');
      } catch (err) {
        console.error(err);
        setError('เกิดข้อผิดพลาดในการอ่านไฟล์');
      } finally {
        setIsUploading(false);
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleSaveData = async () => {
    if (previewData.length === 0) return;
    setIsUploading(true);
    setError(null);
    try {
      await storageService.setData(previewData);
      const [fetchedData, fetchedMeta] = await Promise.all([
        storageService.getData(),
        storageService.getMetadata()
      ]);
      setData(fetchedData);
      setMeta(fetchedMeta);
      setPreviewData([]);
      setSuccess('บันทึกข้อมูลไปยัง Firebase เรียบร้อยแล้ว!');
      setActiveTab('stats');
    } catch (err) {
      setError('เกิดข้อผิดพลาดในการบันทึกข้อมูลไปยัง Firebase');
    } finally {
      setIsUploading(false);
    }
  };

  const handleClearData = async () => {
    if (window.confirm('คุณแน่ใจหรือไม่ว่าต้องการลบข้อมูลทั้งหมด?')) {
      try {
        await storageService.clearData();
        setData([]);
        setPreviewData([]);
        setSuccess('ล้างข้อมูลเรียบร้อยแล้ว');
      } catch (err) {
        setError('ไม่สามารถล้างข้อมูลได้');
      }
    }
  };

  const handleExport = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "People");
    XLSX.writeFile(wb, "data_export.xlsx");
  };

  const handleLogout = () => {
    storageService.setAdminSession(false);
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Sidebar / Topbar */}
      <header className="bg-white border-b px-8 py-4 flex justify-between items-center sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 p-2 rounded-xl text-primary">
            <LayoutDashboard size={24} />
          </div>
          <div>
            <h1 className="font-bold text-lg leading-tight">Admin Dashboard</h1>
            <p className="text-slate-400 text-xs">ระบบจัดการข้อมูลและรายงาน</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-primary transition-colors"
          >
            <ArrowLeft size={18} /> หน้าบ้าน
          </button>
          <div className="divider w-px h-6 bg-slate-200"></div>
          <button 
            onClick={handleLogout}
            className="flex items-center gap-2 text-sm font-medium text-red-500 hover:bg-red-50 px-4 py-2 rounded-xl transition-all"
          >
            <LogOut size={18} /> ออกจากระบบ
          </button>
        </div>
      </header>

      <div className="container mx-auto p-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Navigation Rail */}
        <div className="lg:col-span-1 space-y-2">
          <button 
            onClick={() => setActiveTab('stats')}
            className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl transition-all font-medium ${activeTab === 'stats' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-slate-600 hover:bg-slate-100'}`}
          >
            <BarChart3 size={20} /> ภาพรวมสถิติ
          </button>
          <button 
            onClick={() => setActiveTab('data')}
            className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl transition-all font-medium ${activeTab === 'data' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-slate-600 hover:bg-slate-100'}`}
          >
            <Database size={20} /> ฐานข้อมูลรายชื่อ
          </button>
          <button 
            onClick={() => setActiveTab('upload')}
            className={`w-full flex items-center gap-3 px-6 py-4 rounded-2xl transition-all font-medium ${activeTab === 'upload' ? 'bg-primary text-white shadow-lg shadow-primary/20' : 'bg-white text-slate-600 hover:bg-slate-100'}`}
          >
            <Upload size={20} /> อัปโหลดข้อมูลใหม่
          </button>
        </div>

        {/* Content Area */}
        <div className="lg:col-span-3 space-y-6">
          <AnimatePresence mode="wait">
            {activeTab === 'stats' && (
              <motion.div 
                key="stats"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                <div className="admin-card flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-50 text-blue-500 rounded-2xl flex items-center justify-center">
                    <Users size={24} />
                  </div>
                  <div>
                    <p className="text-slate-400 text-sm font-medium">รายชื่อทั้งหมด</p>
                    <h3 className="text-2xl font-bold">{stats.totalRecords.toLocaleString()} คน</h3>
                  </div>
                </div>
                <div className="admin-card flex items-center gap-4">
                  <div className="w-12 h-12 bg-amber-50 text-amber-500 rounded-2xl flex items-center justify-center">
                    <Layers size={24} />
                  </div>
                  <div>
                    <p className="text-slate-400 text-sm font-medium">ชื่อซ้ำในระบบ</p>
                    <h3 className="text-2xl font-bold text-amber-600">{stats.duplicateNames} รายการ</h3>
                  </div>
                </div>
                <div className="admin-card col-span-full">
                  <div className="flex items-center gap-2 mb-4 text-primary">
                    <Clock size={20} />
                    <h3 className="font-bold">ข้อมูลอัปเดตล่าสุด</h3>
                  </div>
                  <p className="text-slate-500">ระบบทำงานผ่าน Cloud Storage (Firestore) ข้อมูลจะถูกจัดเก็บออนไลน์และสามารถเข้าถึงได้จากทุกอุปกรณ์</p>
                  <div className="mt-4 p-4 bg-slate-50 rounded-xl border border-slate-100 text-sm flex justify-between items-end">
                    <div>
                      <strong>คำแนะนำ:</strong> เมื่ออัปเดตข้อมูลใหม่ ระบบจะระบุชุดข้อมูลปัจจุบันเป็น Active ทันที ข้อมูลเก่าจะยังคงอยู่ในฐานข้อมูลแต่ไม่ถูกนำมาแสดงผล
                    </div>
                    <div className="text-[10px] text-slate-300 font-mono italic">
                      Logged in as: {auth.currentUser?.email || 'Unknown'}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'data' && (
              <motion.div 
                key="data"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                <div className="flex justify-between items-center bg-white p-4 rounded-2xl border shadow-sm">
                  <div className="relative w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input 
                      type="text" 
                      placeholder="ค้นหาในตาราง..." 
                      className="pl-10 h-10 text-sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleExport} className="secondary flex items-center gap-2 px-4 py-2 text-sm">
                      <Download size={16} /> Export CSV
                    </button>
                    <button onClick={handleClearData} className="flex items-center gap-2 bg-red-50 text-red-500 hover:bg-red-100 px-4 py-2 rounded-xl text-sm transition-colors border border-red-100">
                      <Trash2 size={16} /> ล้างข้อมูล
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border shadow-sm overflow-hidden overflow-x-auto min-h-[200px] flex flex-col">
                  {isLoading ? (
                    <div className="flex-1 flex flex-col items-center justify-center py-20 text-slate-400 gap-4">
                      <Loader2 className="animate-spin" size={40} />
                      <p className="font-medium">กำลังโหลดข้อมูลจาก Cloud...</p>
                    </div>
                  ) : (
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 border-b text-slate-500 text-sm font-medium">
                        <tr>
                          <th className="px-6 py-4">#</th>
                          <th className="px-6 py-4">ชื่อ</th>
                          <th className="px-6 py-4">นามสกุล</th>
                          <th className="px-6 py-4">เลขที่/ลำดับ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y text-slate-700">
                        {data.length > 0 ? (
                          data.slice(0, 100).map((row, idx) => (
                            <tr key={row.id || idx} className="hover:bg-slate-50 transition-colors">
                              <td className="px-6 py-4 text-slate-400 text-xs">{idx + 1}</td>
                              <td className="px-6 py-4 font-medium">{row.firstName}</td>
                              <td className="px-6 py-4 font-medium">{row.lastName}</td>
                              <td className="px-6 py-4">
                                <span className="bg-blue-50 text-blue-600 px-2.5 py-1 rounded-lg font-bold text-sm">
                                  {row.originalId}
                                </span>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="px-6 py-12 text-center text-slate-400 italic">
                              ยังไม่มีข้อมูลในระบบ
                            </td>
                          </tr>
                        )}
                        {data.length > 100 && (
                          <tr>
                            <td colSpan={4} className="px-6 py-4 text-center text-slate-400 text-xs">
                               -- แสดงผล 100 รายการแรก จากทั้งหมด {data.length} รายการ --
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'upload' && (
              <motion.div 
                key="upload"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                <div className="bg-white p-8 rounded-3xl border-2 border-dashed border-primary/20 flex flex-col items-center justify-center text-center">
                  <div className="w-20 h-20 bg-primary/5 text-primary rounded-3xl flex items-center justify-center mb-6">
                    <FileSpreadsheet size={40} />
                  </div>
                  <h3 className="text-xl font-bold mb-3">อัปโหลดไฟล์ข้อมูล</h3>
                  <div className="text-slate-500 max-w-sm mb-10 space-y-3">
                    <p>รองรับไฟล์ <code className="bg-slate-100 px-1.5 py-0.5 rounded text-primary font-bold">.xlsx</code> หรือ <code className="bg-slate-100 px-1.5 py-0.5 rounded text-primary font-bold">.csv</code></p>
                    <div className="pt-2 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                      <p className="text-xs uppercase font-bold text-slate-400 mb-2 tracking-widest">รูปแบบคอลัมน์ที่แนะนำ</p>
                      <div className="flex justify-center gap-4">
                        <span className="font-bold text-slate-800 border-b-2 border-primary/30 pb-0.5">เลขที่</span>
                        <span className="font-bold text-slate-800 border-b-2 border-primary/30 pb-0.5">ชื่อ</span>
                        <span className="font-bold text-slate-800 border-b-2 border-primary/30 pb-0.5">นามสกุล</span>
                      </div>
                    </div>
                  </div>
                  
                  <input 
                    type="file" 
                    className="hidden" 
                    accept=".xlsx,.xls,.csv" 
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                  />
                  
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="primary px-10 py-4 flex items-center gap-3 text-lg"
                    disabled={isUploading}
                  >
                    {isUploading ? (
                      <span className="flex items-center gap-2">
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                        กำลังประมวลผล...
                      </span>
                    ) : (
                      <>
                        <Upload size={24} /> เลือกไฟล์จากเครื่อง
                      </>
                    )}
                  </button>
                </div>

                {error && (
                  <div className="bg-red-50 text-red-600 p-4 rounded-2xl flex items-center gap-3 border border-red-100">
                    <AlertTriangle size={24} className="shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div className="bg-emerald-50 text-emerald-600 p-4 rounded-2xl flex items-center gap-3 border border-emerald-100">
                    <CheckCircle2 size={24} className="shrink-0" />
                    <span>{success}</span>
                  </div>
                )}

                {previewData.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b pb-4 mt-8">
                      <h3 className="text-lg font-bold flex items-center gap-2">
                         <TableIcon size={20} className="text-primary" /> ตัวอย่างข้อมูลที่จะนำเข้า
                      </h3>
                      <button onClick={handleSaveData} className="bg-emerald-500 hover:bg-emerald-600 text-white px-8 py-3 rounded-2xl font-bold transition-all shadow-lg shadow-emerald-500/20">
                        ยืนยันการนำเข้าข้อมูล
                      </button>
                    </div>
                    <div className="bg-white rounded-2xl border overflow-hidden">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b font-medium text-slate-500">
                          <tr>
                            <th className="px-4 py-3">เลขที่</th>
                            <th className="px-4 py-3">ชื่อ</th>
                            <th className="px-4 py-3">นามสกุล</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewData.slice(0, 10).map((row, i) => (
                            <tr key={i} className="border-b last:border-0">
                              <td className="px-4 py-3 font-mono text-xs">{row.originalId}</td>
                              <td className="px-4 py-3">{row.firstName}</td>
                              <td className="px-4 py-3">{row.lastName}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-xs text-slate-400 text-center italic mt-4">* แสดงเพียง 10 รายการแรกเพื่อการตรวจสอบ</p>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useMemo } from 'react';
import { Search, AlertCircle, Info, User, Hash, Moon, Sun, LayoutDashboard } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { storageService } from '../lib/storage';
import { Person } from '../types';

export default function SearchPage() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<Person[] | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const navigate = useNavigate();

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!firstName.trim() && !lastName.trim()) return;

    setIsSearching(true);
    setResults(null);
    
    try {
      const searchResults = await storageService.searchRecords(firstName, lastName);
      setResults(searchResults);
    } catch (err) {
      console.error(err);
      setResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const toggleDarkMode = () => {
    setDarkMode(!darkMode);
    document.documentElement.classList.toggle('dark');
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 ${darkMode ? 'dark bg-slate-900 text-white' : 'bg-slate-50 text-slate-900'}`}>
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 px-6 py-4 flex justify-between items-center glass border-b shadow-sm dark:bg-slate-900/80 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-white shadow-lg shadow-primary/30">
            <Search size={24} />
          </div>
          <span className="font-semibold text-lg hidden sm:block">ระบบค้นหาเลขรายชื่อ</span>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={toggleDarkMode}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {darkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button 
            onClick={() => navigate('/login')}
            className="flex items-center gap-2 text-sm font-medium px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <LayoutDashboard size={18} /> <span className="hidden sm:inline">Admin Dashboard</span>
          </button>
        </div>
      </header>

      <main className="container mx-auto px-4 pt-32 pb-20 flex flex-col items-center">
        {/* Title Section */}
        <motion.div 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h1 className="text-4xl sm:text-5xl font-bold mb-4 tracking-tight">ค้นหาเลขที่ของคุณ</h1>
          <p className="text-slate-500 dark:text-slate-400 max-w-md mx-auto">กรอกชื่อและนามสกุลของคุณเพื่อตรวจสอบลำดับข้อมูลในระบบ</p>
        </motion.div>

        {/* Search Card */}
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: "spring", damping: 20 }}
          className={`search-card mb-8 ${darkMode ? 'dark:bg-slate-800 dark:border-slate-700' : ''}`}
        >
          <form onSubmit={handleSearch} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-600 dark:text-slate-300 ml-1">ชื่อ</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    type="text"
                    placeholder="สมชาย"
                    className="dark:bg-slate-900 dark:border-slate-700"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-600 dark:text-slate-300 ml-1">นามสกุล</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                  <input
                    type="text"
                    placeholder="ใจดี"
                    className="dark:bg-slate-900 dark:border-slate-700"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <button 
              type="submit" 
              className="primary w-full py-4 text-lg flex items-center justify-center gap-2 group"
              disabled={isSearching || (!firstName.trim() && !lastName.trim())}
            >
              {isSearching ? (
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                  กำลังค้นหา...
                </div>
              ) : (
                <>
                  <Search size={22} className="group-hover:scale-110 transition-transform" /> 
                  ค้นหาเลขที่
                </>
              )}
            </button>
          </form>
        </motion.div>

        {/* Results Section */}
        <AnimatePresence mode="wait">
          {results && (
            <motion.div 
              key="results"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-xl space-y-4"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  ผลการค้นหา {results.length > 0 && <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-lg text-xs">{results.length} รายการ</span>}
                </h3>
                <button 
                  onClick={() => { setResults(null); setFirstName(''); setLastName(''); }}
                  className="text-sm text-slate-500 hover:text-red-500"
                >
                  ล้างผลลัพธ์
                </button>
              </div>

              {results.length > 0 ? (
                <div className="space-y-3">
                  {results.map((person, idx) => (
                    <motion.div 
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.1 }}
                      key={person.id}
                      className={`p-6 rounded-2xl flex items-center gap-6 border bg-white dark:bg-slate-800 dark:border-slate-700 shadow-sm hover:shadow-md transition-all group`}
                    >
                      <div className="w-16 h-16 bg-primary-light dark:bg-primary/20 rounded-2xl flex flex-col items-center justify-center text-primary border border-primary/10">
                        <span className="text-xs font-bold opacity-70 uppercase">เลขที่</span>
                        <span className="text-2xl font-bold group-hover:scale-110 transition-transform">{person.originalId || '-'}</span>
                      </div>
                      <div>
                        <h4 className="text-xl font-semibold">{person.firstName} {person.lastName}</h4>
                        <p className="text-slate-500 text-sm flex items-center gap-1.5 mt-1">
                          <Hash size={14} /> ลำดับในระบบ: {person.id}
                        </p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="p-8 rounded-3xl bg-white dark:bg-slate-800 border-2 border-dashed border-slate-200 dark:border-slate-700 text-center">
                  <div className="w-16 h-16 bg-red-50 dark:bg-red-900/20 rounded-full flex items-center justify-center text-red-500 mx-auto mb-4">
                    <AlertCircle size={32} />
                  </div>
                  <h4 className="text-lg font-semibold mb-1">ไม่พบข้อมูล</h4>
                  <p className="text-slate-500 dark:text-slate-400 text-sm">กรุณาตรวจสอบการสะกดชื่อ-นามสกุล หรือติดต่อเจ้าหน้าที่</p>
                </div>
              )}
            </motion.div>
          )}

          {/* Info Tip */}
          {!results && (
            <div className="mt-8 flex items-center gap-2 text-slate-400 bg-slate-100 dark:bg-slate-800 px-6 py-3 rounded-2xl text-sm font-medium">
              <Info size={16} />
              <span>พิมพ์ชื่อเพื่อเริ่มต้นการค้นหาเลขที่ของคุณ</span>
            </div>
          )}
        </AnimatePresence>
      </main>

      <footer className="py-8 text-center text-slate-400 text-xs border-t dark:border-slate-800 space-y-1">
        <p>&copy; 2026 ระบบค้นหาเลขที่รายชื่อ • ออกแบบเพื่อความสะดวก รวดเร็ว</p>
        <p className="opacity-70 italic font-light font-mono">Managed by chayut1411@gmail.com</p>
      </footer>
    </div>
  );
}

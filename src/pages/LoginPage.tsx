import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowLeft, LogIn } from 'lucide-react';
import { motion } from 'motion/react';
import { storageService } from '../lib/storage';
import { auth } from '../lib/firebase';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';

export default function LoginPage() {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setError('');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      storageService.setAdminSession(true);
      navigate('/admin');
    } catch (err: any) {
      console.error(err);
      setError('เกิดข้อผิดพลาดในการเข้าสู่ระบบ: ' + (err.message || 'Unknown error'));
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-xl p-8 border border-slate-100"
      >
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center text-primary">
            <Lock size={32} />
          </div>
        </div>
        
        <h1 className="text-2xl font-semibold text-center mb-2">เข้าสู่ระบบ Admin</h1>
        <p className="text-slate-500 text-center mb-8 text-sm">กรุณาเข้าสู่ระบบด้วย Google เพื่อจัดการข้อมูล</p>

        <div className="space-y-4">
          <button 
            onClick={handleGoogleLogin} 
            className="primary w-full flex items-center justify-center gap-3 py-4"
            disabled={isLoggingIn}
          >
            {isLoggingIn ? (
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <LogIn size={20} />
            )}
            {isLoggingIn ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบด้วย Google'}
          </button>

          {error && (
            <p className="text-red-500 text-sm text-center bg-red-50 py-2 rounded-lg">{error}</p>
          )}
        </div>

        <button 
          onClick={() => navigate('/')}
          className="mt-6 flex items-center justify-center gap-2 text-slate-500 hover:text-primary transition-colors w-full text-sm font-medium"
        >
          <ArrowLeft size={16} /> กลับหน้าหลัก
        </button>
      </motion.div>
    </div>
  );
}

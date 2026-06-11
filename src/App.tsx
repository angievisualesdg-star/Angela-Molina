import React, { useState, useEffect } from 'react';
import { Sparkles, Trophy, List, Settings, Coffee, HelpCircle, ShieldAlert, BadgeInfo, Star, CheckCircle, RefreshCcw, Clock } from 'lucide-react';
import PredictionForm from './components/PredictionForm';
import Leaderboard from './components/Leaderboard';
import AdminPanel from './components/AdminPanel';
import { Participant, Prediction } from './types';

export default function App() {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [results, setResults] = useState<Record<number, Prediction>>({});
  const [activeTab, setActiveTab2] = useState<'register' | 'leaderboard' | 'admin'>('register');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [blockedMatches, setBlockedMatches] = useState<number[]>([]);
  const [currentUser, setCurrentUser] = useState<Participant | null>(() => {
    try {
      const cached = localStorage.getItem('quiniela_user');
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  // Countdown state for the deadline: 1:00 PM del 11 de junio de 2026
  const [timeLeft, setTimeLeft] = useState(() => {
    const diff = +new Date('2026-06-11T13:00:00') - +new Date();
    return {
      days: Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24))),
      hours: Math.max(0, Math.floor((diff / (1000 * 60 * 60)) % 24)),
      minutes: Math.max(0, Math.floor((diff / 1000 / 60) % 60)),
      seconds: Math.max(0, Math.floor((diff / 1000) % 60)),
      expired: diff <= 0
    };
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const diff = +new Date('2026-06-11T13:00:00') - +new Date();
      setTimeLeft({
        days: Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24))),
        hours: Math.max(0, Math.floor((diff / (1000 * 60 * 60)) % 24)),
        minutes: Math.max(0, Math.floor((diff / 1000 / 60) % 60)),
        seconds: Math.max(0, Math.floor((diff / 1000) % 60)),
        expired: diff <= 0
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Sync state with server database
  const fetchState = async () => {
    try {
      const response = await fetch('/api/state');
      if (!response.ok) {
        throw new Error('No se pudo conectar con el servidor.');
      }
      const data = await response.json();
      if (data.success) {
        setParticipants(data.participants || []);
        setResults(data.results || {});
        setBlockedMatches(data.blockedMatches || []);

        // Sync logged in participant's properties if present
        const currentStored = localStorage.getItem('quiniela_user');
        if (currentStored) {
          try {
            const userObj = JSON.parse(currentStored);
            const fresh = (data.participants || []).find((p: Participant) => p.usuario === userObj.usuario);
            if (fresh) {
              setCurrentUser(fresh);
              localStorage.setItem('quiniela_user', JSON.stringify(fresh));
            }
          } catch (e) {
            // ignore JSON parse error
          }
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Error de conexión.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, []);

  const handleRegistrationSuccess = (newParticipant: Participant) => {
    // Smoothly refresh list and redirect
    fetchState();
    setActiveTab2('leaderboard');
  };

  const handleResultsUpdated = (updatedResults: Record<number, Prediction>) => {
    setResults(updatedResults);
    fetchState();
  };

  const handleResetDatabase = () => {
    setParticipants([]);
    setResults({});
    setActiveTab2('register');
  };

  const handleLogin = (user: Participant) => {
    setCurrentUser(user);
    localStorage.setItem('quiniela_user', JSON.stringify(user));
    fetchState();
  };

  const handleLogout = () => {
    setCurrentUser(null);
    localStorage.removeItem('quiniela_user');
  };

  const handleBlockedMatchesUpdated = (newBlocked: number[]) => {
    setBlockedMatches(newBlocked);
    fetchState();
  };

  const existingEmails = participants.map(p => p.correo);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col font-sans selection:bg-rose-100 selection:text-vinotinto-800" id="main-app-container">
      
      {/* COUNTDOWN TIMER BANNER */}
      <div className="w-full py-2.5 px-4 text-center text-xs font-sans font-bold flex flex-col md:flex-row items-center justify-center gap-2 bg-gradient-to-r from-vinotinto-800 to-rose-800 text-white border-b border-rose-300/20" id="countdown-banner">
        <div className="flex items-center gap-1.5 uppercase tracking-wide">
          <Clock size={14} className="text-rose-200 animate-pulse" />
          <span>Fase de Registro Abierta:</span>
        </div>
        <div className="flex items-center gap-2">
          <span>Inscríbete y realiza tus pronósticos en cualquier momento.</span>
          <span className="font-sans bg-rose-250 bg-rose-200 text-vinotinto-950 px-2.5 py-0.5 rounded shadow-xs font-black inline-flex gap-1 items-center uppercase text-[10px]">
            🔒 Bloqueo Individual por Partido
          </span>
          <span className="text-[10px] text-rose-100 font-semibold hidden md:inline">
            Cada opción se bloquea automáticamente al iniciar su respectivo partido.
          </span>
        </div>
      </div>

      {/* 1. TOP BRANDING BANNER */}
      <header className="bg-gradient-to-b from-vinotinto-900 to-vinotinto-950 text-white border-b border-rose-300/30" id="main-header">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            
            {/* Logo text & elegant subtitle */}
            <div className="flex items-start gap-4">
              <div className="p-3 bg-rose-200 text-vinotinto-950 rounded-2xl shadow-lg border border-rose-300 font-sans flex items-center justify-center flex-shrink-0">
                <Coffee className="w-8 h-8 fill-vinotinto-950" />
              </div>

              <div>
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <span className="bg-rose-200 text-vinotinto-950 text-[10px] uppercase font-bold px-2 py-0.5 rounded tracking-widest font-sans flex items-center gap-1">
                    ☕ MOA CAFÉ
                  </span>
                  <span className="bg-white/10 text-vinotinto-100 text-[10px] uppercase font-bold px-2 py-0.5 rounded tracking-widest font-sans">
                    Fase de Grupos y Eliminatorias
                  </span>
                </div>
                
                <h1 className="text-3xl sm:text-4xl font-sans tracking-tight font-black text-white">
                  LA QUINIELA <span className="text-rose-250 text-rose-200 font-sans font-black">MOA</span>
                </h1>
                
                <p className="text-xs sm:text-sm text-vinotinto-100/90 font-sans tracking-wide mt-1.5 max-w-xl leading-relaxed">
                  Apoya a tu selección favorita compartiendo un delicioso café en <strong>MOA</strong>. Pronostica los marcadores de la Fase de Grupos y las Eliminatorias, acumula puntos y conviértete en el gran ganador de la temporada.
                </p>
              </div>
            </div>

            {/* Point Rules Card - Elegant gold details */}
            <div className="bg-vinotinto-950/80 border border-vinotinto-700/60 rounded-xl p-4 sm:p-5 max-w-sm lg:w-72 font-sans shadow-md backdrop-blur-xs flex-shrink-0">
              <h3 className="text-rose-200 text-[11px] font-bold uppercase tracking-widest flex items-center gap-1.5 mb-2.5">
                <HelpCircle size={14} /> Sistema de Puntos
              </h3>
              <ul className="space-y-1.5 text-xs text-vinotinto-100">
                <li className="flex items-center justify-between">
                  <span className="font-semibold text-white">🎯 Marcador Grupos</span>
                  <span className="font-mono bg-rose-200/20 text-rose-200 font-bold px-1.5 py-0.2 rounded">3 pts exacto</span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="font-semibold text-white">🔥 Eliminatoria (Países)</span>
                  <span className="font-mono bg-rose-200/20 text-rose-200 font-bold px-1.5 py-0.2 rounded">+3 pts</span>
                </li>
                <li className="flex items-center justify-between">
                  <span className="font-semibold text-white">🏆 Eliminatoria (Marcador)</span>
                  <span className="font-mono bg-emerald-400/20 text-emerald-300 font-bold px-1.5 py-0.2 rounded">+5 pts</span>
                </li>
              </ul>
            </div>

          </div>

          {/* Quick sync bar */}
          <div className="flex justify-between items-center mt-6 pt-4 border-t border-white/5 text-[11px] text-vinotinto-200 font-mono">
            <span>Hora Local: {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            <button 
              onClick={fetchState} 
              disabled={loading}
              className="hover:text-rose-200 flex items-center gap-1 transition"
            >
              <RefreshCcw size={12} className={loading ? 'animate-spin' : ''} /> Sincronizar Datos
            </button>
          </div>

        </div>
      </header>

      {/* 2. THE NAVIGATION TAB BAR */}
      <section className="bg-white border-b border-gray-150 shadow-xs" id="navigation-tabs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex border-b border-gray-100">
            
            <button
              id="tab-register"
              onClick={() => setActiveTab2('register')}
              className={`py-4 px-6 inline-flex items-center gap-2 border-b-2 font-medium text-sm transition cursor-pointer ${
                activeTab === 'register'
                  ? 'border-vinotinto-800 text-vinotinto-900 font-bold'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-250'
              }`}
            >
              <Trophy size={16} /> Regístrate y Pronostica
            </button>
            
            <button
              id="tab-leaderboard"
              onClick={() => setActiveTab2('leaderboard')}
              className={`py-4 px-6 inline-flex items-center gap-2 border-b-2 font-medium text-sm transition cursor-pointer ${
                activeTab === 'leaderboard'
                  ? 'border-vinotinto-800 text-vinotinto-900 font-bold'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-250'
              }`}
            >
              <List size={16} /> Usuarios Participando
              <span className="bg-vinotinto-50 text-vinotinto-800 font-mono text-[10px] px-1.5 py-0.5 rounded-full font-bold ml-1">
                {participants.length}
              </span>
            </button>
            
            <button
              id="tab-admin"
              onClick={() => setActiveTab2('admin')}
              className={`py-4 px-6 inline-flex items-center gap-2 border-b-2 font-medium text-sm transition cursor-pointer ${
                activeTab === 'admin'
                  ? 'border-vinotinto-800 text-vinotinto-900 font-bold'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-250'
              }`}
            >
              <Settings size={16} /> Administrador
            </button>

          </div>
        </div>
      </section>

      {/* 3. MAIN WORKSPACE CONTENT GRID */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-500 space-y-4">
            <div className="w-10 h-10 border-4 border-vinotinto-800 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-sm font-medium font-sans">Sincronizando información de la Quiniela...</p>
          </div>
        ) : (
          <div className="space-y-6">
            
            {/* Warning callout if connection fails */}
            {errorMsg && (
              <div className="p-4 bg-rose-50 border border-rose-100 rounded-xl text-rose-800 text-xs flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 flex-shrink-0" />
                <span><strong>Aviso de Red:</strong> {errorMsg} - Operando con caché local temporal.</span>
              </div>
            )}

            {/* TAB 1: REGISTER FORM */}
            {activeTab === 'register' && (
              <div className="space-y-6">
                <PredictionForm 
                  onSuccess={handleRegistrationSuccess}
                  existingEmails={existingEmails}
                  isExpired={false}
                  currentUser={currentUser}
                  onLogin={handleLogin}
                  onLogout={handleLogout}
                  blockedMatches={blockedMatches}
                />
              </div>
            )}

            {/* TAB 2: LEADERBOARD & PARTICIPANTS */}
            {activeTab === 'leaderboard' && (
              <Leaderboard 
                participants={participants}
                results={results}
                onParticipantDeleted={fetchState}
              />
            )}

            {/* TAB 3: ADMIN INSTRUMENTATION PANEL */}
            {activeTab === 'admin' && (
              <AdminPanel 
                results={results}
                onResultsUpdated={handleResultsUpdated}
                onResetDatabase={handleResetDatabase}
                participants={participants}
                onParticipantDeleted={fetchState}
                blockedMatches={blockedMatches}
                onBlockedMatchesUpdated={handleBlockedMatchesUpdated}
              />
            )}

          </div>
        )}

      </main>

      {/* 4. FOOTER */}
      <footer className="bg-vinotinto-950 text-vinotinto-200 border-t border-vinotinto-900 py-8 text-center text-xs mt-12 font-sans" id="main-footer">
        <div className="max-w-7xl mx-auto px-4 space-y-3">
          <p className="font-sans font-extrabold tracking-widest text-white/90">LA QUINIELA DE MOA CAFÉ &copy; 2026</p>
          <div className="text-[11px] text-vinotinto-300 max-w-lg mx-auto leading-relaxed">
            Organiza tus tardes del mundial compartiendo un buen espresso en <strong>MOA</strong>. El puntaje final se basa en la serie de partidos de grupo y fases eliminatorias oficiales jugados.
          </div>
          <div className="text-[9px] text-vinotinto-400 font-mono mt-2">
            AI Studio Applet Integration System • Enlace Local Autorizado • Acceso Restringido
          </div>
        </div>
      </footer>

    </div>
  );
}

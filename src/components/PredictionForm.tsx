import React, { useState, useEffect } from 'react';
import { MATCHES, KNOCKOUT_MATCHES } from '../data/matches';
import { Prediction, Participant } from '../types';
import { Trophy, Send, User, Mail, Phone, RefreshCw, AlertCircle, CheckCircle, Flame, Sparkles, HelpCircle, Lock, LogOut, Save } from 'lucide-react';
import { isMatchStartedById } from '../utils/calc';

interface PredictionFormProps {
  onSuccess: (participant: any) => void;
  existingEmails: string[];
  isExpired?: boolean;
  currentUser: Participant | null;
  onLogin: (user: Participant) => void;
  onLogout: () => void;
  blockedMatches: number[];
}

export default function PredictionForm({ 
  onSuccess, 
  existingEmails, 
  isExpired,
  currentUser,
  onLogin,
  onLogout,
  blockedMatches
}: PredictionFormProps) {
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [loginUsuario, setLoginUsuario] = useState('');
  const [loginContrasena, setLoginContrasena] = useState('');
  
  // Track predictions: matchId -> score
  const [predicciones, setPredicciones] = useState<Record<number, Prediction>>({});
  const [activeGroup, setActiveGroup] = useState('Grupo A');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Sync state with current authenticated user
  useEffect(() => {
    if (currentUser) {
      setPredicciones(currentUser.predicciones || {});
    } else {
      setPredicciones({});
    }
  }, [currentUser]);

  // General check if a match prediction is locked (either has started physically or blocked manually by admin)
  const isMatchLocked = (matchId: number) => {
    return isExpired || isMatchStartedById(matchId) || blockedMatches.includes(matchId);
  };

  // Group list
  const groups = Array.from(new Set(MATCHES.map(m => m.group))).sort();

  const handleScoreChange = (matchId: number, side: 'home' | 'away', value: string) => {
    if (isMatchLocked(matchId)) return;
    let num = parseInt(value, 10);
    if (isNaN(num)) num = 0;
    if (num < 0) num = 0;

    setPredicciones(prev => ({
      ...prev,
      [matchId]: {
        homeTeam: prev[matchId]?.homeTeam || '',
        awayTeam: prev[matchId]?.awayTeam || '',
        golesHome: side === 'home' ? num : (prev[matchId]?.golesHome ?? 0),
        golesAway: side === 'away' ? num : (prev[matchId]?.golesAway ?? 0)
      }
    }));
  };

  const adjustScore = (matchId: number, side: 'home' | 'away', offset: number) => {
    if (isMatchLocked(matchId)) return;
    const current = predicciones[matchId] || { golesHome: 0, golesAway: 0, homeTeam: '', awayTeam: '' };
    const field = side === 'home' ? 'golesHome' : 'golesAway';
    let newValue = (current[field] || 0) + offset;
    if (newValue < 0) newValue = 0;

    setPredicciones(prev => ({
      ...prev,
      [matchId]: {
        ...current,
        [field]: newValue
      }
    }));
  };

  const handleKnockoutTeamChange = (matchId: number, side: 'home' | 'away', value: string) => {
    if (isMatchLocked(matchId)) return;
    setPredicciones(prev => {
      const current = prev[matchId] || { golesHome: 0, golesAway: 0, homeTeam: '', awayTeam: '' };
      return {
        ...prev,
        [matchId]: {
          ...current,
          homeTeam: side === 'home' ? value : current.homeTeam,
          awayTeam: side === 'away' ? value : current.awayTeam
        }
      };
    });
  };

  // Check how many matches are predicted (only considering matches that haven't started yet)
  const activeOpenGroupMatchesCount = MATCHES.filter(m => !isMatchLocked(m.id)).length;
  const activeOpenKnockoutMatchesCount = KNOCKOUT_MATCHES.filter(k => !isMatchLocked(k.id)).length;
  const isChampRequired = !isMatchLocked(131);

  const predictedOpenGroupCount = MATCHES.filter(m => !isMatchLocked(m.id) && predicciones[m.id] !== undefined).length;
  const predictedOpenKnockoutCount = KNOCKOUT_MATCHES.filter(k => {
    if (isMatchLocked(k.id)) return false;
    const p = predicciones[k.id];
    return p !== undefined && (p.homeTeam || '').trim() !== '' && (p.awayTeam || '').trim() !== '' && p.golesHome >= 0 && p.golesAway >= 0;
  }).length;

  const totalRequiredToSubmit = activeOpenGroupMatchesCount + activeOpenKnockoutMatchesCount + (isChampRequired ? 1 : 0);
  const totalPredictedToSubmit = predictedOpenGroupCount + predictedOpenKnockoutCount + ((isChampRequired && (predicciones[131]?.homeTeam || '').trim() !== '') ? 1 : 0);
  
  // Real stats for UI progress bar
  const groupStagePredictedCount = MATCHES.filter(m => predicciones[m.id] !== undefined).length;
  const knockoutPredictedCount = KNOCKOUT_MATCHES.filter(k => {
    const p = predicciones[k.id];
    return p !== undefined && (p.homeTeam || '').trim() !== '' && (p.awayTeam || '').trim() !== '' && p.golesHome >= 0 && p.golesAway >= 0;
  }).length;
  const champPredictedCount = (predicciones[131]?.homeTeam || '').trim() !== '' ? 1 : 0;

  const totalPredictedCount = groupStagePredictedCount + knockoutPredictedCount + champPredictedCount;
  const maxTotalMatches = MATCHES.length + KNOCKOUT_MATCHES.length + 1; // 103 items total
  const progressPercent = Math.round((totalPredictedCount / maxTotalMatches) * 100);

  // Auto fill remains or all matches randomly for fun/testing
  const autoFillRandomly = () => {
    const updated = { ...predicciones };
    MATCHES.forEach(m => {
      // Simulate only for matches that have not started / not blocked
      if (!isMatchLocked(m.id)) {
        const rHome = Math.floor(Math.sqrt(Math.random() * 9)); // returns 0-2 mostly
        const rAway = Math.floor(Math.sqrt(Math.random() * 9));
        updated[m.id] = { golesHome: rHome, golesAway: rAway };
      }
    });

    // Populate knockout matches too
    const powerhouses = ['Argentina', 'Brasil', 'España', 'Francia', 'Alemania', 'Inglaterra', 'Portugal', 'Países Bajos', 'Uruguay', 'Croacia', 'México', 'Bélgica'];
    KNOCKOUT_MATCHES.forEach(k => {
      if (!isMatchLocked(k.id)) {
        const idxHome = Math.floor(Math.random() * powerhouses.length);
        let idxAway = Math.floor(Math.random() * powerhouses.length);
        while (idxAway === idxHome) {
          idxAway = Math.floor(Math.random() * powerhouses.length);
        }
        const rHome = Math.floor(Math.sqrt(Math.random() * 9));
        const rAway = Math.floor(Math.sqrt(Math.random() * 9));
        updated[k.id] = {
          homeTeam: powerhouses[idxHome],
          awayTeam: powerhouses[idxAway],
          golesHome: rHome,
          golesAway: rAway
        };
      }
    });

    // Populate Champion
    if (!isMatchLocked(131)) {
      const randomChamp = powerhouses[Math.floor(Math.random() * powerhouses.length)];
      updated[131] = {
        homeTeam: randomChamp,
        awayTeam: '',
        golesHome: 0,
        golesAway: 0
      };
    }

    setPredicciones(updated);
    setErrorMsg('');
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!loginUsuario.trim() || !loginContrasena.trim()) {
      setErrorMsg('Por favor ingresa tu usuario y contraseña.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/login-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          usuario: loginUsuario.trim(),
          contrasena: loginContrasena.trim()
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Acceso incorrecto. Verifica tus credenciales.');
      }

      setSuccessMsg('✓ ¡Has iniciado sesión con éxito!');
      onLogin(data.participant);
      setLoginUsuario('');
      setLoginContrasena('');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al conectar con los servidores.');
    } finally {
      setLoading(false);
    }
  };

  const handleIncrementallySave = async () => {
    if (!currentUser) return;
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);

    try {
      const response = await fetch('/api/update-predictions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          contrasena: currentUser.contrasena,
          predicciones
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'No se pudieron almacenar tus cambios.');
      }

      setSuccessMsg('✓ ¡Tus marcadores locales se han guardado con éxito!');
      onLogin(data.participant); // Sync state up
      setTimeout(() => setSuccessMsg(''), 4500);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar los pronósticos.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (currentUser) {
      handleIncrementallySave();
      return;
    }

    if (isLoggingIn) {
      handleLoginSubmit(e);
      return;
    }

    // New Registration Submit
    setErrorMsg('');
    setSuccessMsg('');

    if (!nombre.trim()) {
      setErrorMsg('Por favor ingresa tu nombre completo.');
      return;
    }
    if (!correo.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      setErrorMsg('Por favor ingresa un correo electrónico válido.');
      return;
    }
    if (!telefono.trim() || telefono.length < 7) {
      setErrorMsg('Por favor ingresa un número de teléfono de contacto válido.');
      return;
    }
    if (usuario.trim() && usuario.trim().length < 3) {
      setErrorMsg('Si deseas ingresar un nombre de usuario, debe tener al menos 3 caracteres.');
      return;
    }
    if (contrasena.trim() && contrasena.trim().length < 4) {
      setErrorMsg('Si deseas ingresar una contraseña propia, debe tener al menos 4 caracteres.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombre.trim(),
          correo: correo.trim(),
          telefono: telefono.trim(),
          usuario: usuario.trim(),
          contrasena: contrasena.trim(),
          predicciones
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Ocurrió un error al registrar tu participación.');
      }

      if (data.isUpdate) {
        setSuccessMsg(`¡Quiniela actualizada con éxito! Hemos guardado tus cambios en tu cuenta existente (usuario: "${data.participant.usuario}").`);
      } else {
        setSuccessMsg(`¡Quiniela registrada con éxito! Tu usuario para editar después es "${data.participant.usuario}" y contraseña "${data.participant.contrasena}".`);
      }
      setNombre('');
      setCorreo('');
      setTelefono('');
      setUsuario('');
      setContrasena('');
      
      // Auto login
      onLogin(data.participant);
      
      // Trigger callback to refresh and switch to leaderboard
      setTimeout(() => {
        onSuccess(data.participant);
      }, 4000);

    } catch (err: any) {
      setErrorMsg(err.message || 'Error de conexión con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  const filteredMatches = MATCHES.filter(m => m.group === activeGroup);

  return (
    <div className="bg-white rounded-2xl shadow-xl border border-vinotinto-100 overflow-hidden" id="prediction-form-card">
      {/* Upper header */}
      <div className="bg-gradient-to-r from-vinotinto-800 to-vinotinto-600 text-white p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              {isExpired ? (
                <span className="bg-rose-900 border border-rose-750 text-rose-105 text-white font-sans text-xs font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 font-sans">
                  🚨 Registro Cerrado
                </span>
              ) : (
                <span className="bg-rose-200 text-vinotinto-950 font-sans text-xs font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1 font-sans">
                  <Sparkles size={11} /> Registro Abierto • MOA
                </span>
              )}
            </div>
            <h2 className="text-2xl sm:text-3xl font-sans font-black tracking-tight text-white mb-2">REGISTRA TU QUINIELA</h2>
            <p className="text-vinotinto-100 text-sm max-w-xl font-sans">
              Llena tus datos personales e ingresa tu marcador pronosticado para los 72 partidos de grupos, completa las fases eliminatorias (30 partidos), y pronostica tu Campeón (¡vale 5 puntos acertarlo!).
            </p>
          </div>
          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center border-t sm:border-t-0 sm:border-l border-white/10 pt-4 sm:pt-0 sm:pl-6 text-right">
            <div>
              <div className="text-xs text-vinotinto-200 uppercase tracking-widest">Progreso Total</div>
              <div className="text-2xl font-mono text-rose-200 font-bold">{totalPredictedCount} / {maxTotalMatches}</div>
            </div>
            <div className="w-24 sm:w-32 bg-vinotinto-900 h-2 rounded-full mt-1 overflow-hidden border border-white/10">
              <div 
                className="bg-rose-200 h-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-8 space-y-8">
        
        {/* Personal Details & Authentication Section */}
        <div className="space-y-4">
          <h3 className="text-sm font-sans font-semibold text-vinotinto-805 uppercase tracking-widest flex items-center gap-2 border-b border-gray-150 pb-2">
            <User size={16} /> 1. Cuenta y Datos de Participación
          </h3>

          {currentUser ? (
            // User Logged In Profile Card
            <div className="bg-gradient-to-r from-emerald-500/10 to-emerald-600/5 border border-emerald-500/20 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 font-sans">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 bg-emerald-600 text-white rounded-full flex items-center justify-center font-extrabold text-sm shadow-xs font-sans uppercase">
                  {currentUser.nombre.substring(0, 2)}
                </span>
                <div>
                  <div className="text-xs text-emerald-800 font-bold uppercase tracking-wide">
                    Sesión Activa - Guardando uno a uno
                  </div>
                  <div className="text-sm font-bold text-gray-900 leading-tight">
                    {currentUser.nombre} <span className="text-gray-400 font-mono text-xs font-normal">(@{currentUser.usuario})</span>
                  </div>
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    Correo: {currentUser.correo} • Teléfono: {currentUser.telefono} • Puntos: <strong className="text-emerald-700">{currentUser.puntos || 0} pts</strong>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleIncrementallySave}
                  disabled={loading}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-sans font-bold uppercase rounded-lg shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
                  {loading ? 'Guardando...' : 'Guardar Pronósticos'}
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-sans font-bold uppercase rounded-lg border border-red-200 hover:border-red-300 transition-all flex items-center gap-1 cursor-pointer"
                >
                  <LogOut size={12} />
                  Cerrar Sesión
                </button>
              </div>
            </div>
          ) : isLoggingIn ? (
            // User Logging In Form Container
            <div className="bg-gray-50 border border-gray-150 p-4 sm:p-6 rounded-xl space-y-4">
              <div className="flex justify-between items-center pb-1">
                <div>
                  <h4 className="text-xs font-bold text-vinotinto-805 uppercase tracking-wider">Iniciar Sesión</h4>
                  <p className="text-[11px] text-gray-500 font-sans">Ingresa tu usuario y contraseña de quiniela para recuperar y guardar tus marcadores.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLoggingIn(false)}
                  className="text-xs text-rose-700 hover:text-rose-805 font-bold font-sans cursor-pointer underline"
                >
                  ¿No tienes cuenta? Regístrate aquí
                </button>
              </div>

               <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-1" htmlFor="login-user-input">
                    Usuario, Correo o Teléfono
                  </label>
                  <input
                    id="login-user-input"
                    type="text"
                    placeholder="Ej: tu@correo.com o tu teléfono"
                    value={loginUsuario}
                    onChange={(e) => setLoginUsuario(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-vinotinto-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-1" htmlFor="login-pass-input">
                    Contraseña <span className="text-[10px] text-gray-500 font-normal normal-case">(Por defecto tu teléfono)</span>
                  </label>
                  <input
                    id="login-pass-input"
                    type="password"
                    placeholder="Contraseña o teléfono"
                    value={loginContrasena}
                    onChange={(e) => setLoginContrasena(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-vinotinto-500"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleLoginSubmit}
                disabled={loading}
                className="px-4 py-2 bg-vinotinto-800 hover:bg-vinotinto-900 text-white font-bold text-xs tracking-wide uppercase rounded-lg shadow-sm transition"
              >
                {loading ? 'Iniciando Sesión...' : 'Iniciar Sesión'}
              </button>
            </div>
          ) : (
            // User Registering Form Container
            <div className="bg-gray-50 border border-gray-255 p-4 sm:p-6 rounded-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
                <div>
                  <h4 className="text-xs font-bold text-vinotinto-805 uppercase tracking-wider">Crear Cuenta de Participante</h4>
                  <p className="text-[11px] text-gray-500 font-sans">Registra tus datos junto con un usuario y contraseña para poder guardar tus partidos paso a paso.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsLoggingIn(true)}
                  className="text-xs text-rose-700 hover:text-rose-805 font-bold font-sans cursor-pointer underline self-start sm:self-auto"
                >
                  ¿Ya tienes cuenta? Inicia sesión aquí
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-1" htmlFor="reg-nombre">
                    Nombre Completo *
                  </label>
                  <input
                    id="reg-nombre"
                    type="text"
                    placeholder="Ej: Andrés Mendoza"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-vinotinto-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-1" htmlFor="reg-correo">
                    Correo Electrónico *
                  </label>
                  <input
                    id="reg-correo"
                    type="email"
                    placeholder="ejemplo@cafe.com"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-vinotinto-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 uppercase tracking-wider mb-1" htmlFor="reg-telefono">
                    Teléfono de Contacto *
                  </label>
                  <input
                    id="reg-telefono"
                    type="tel"
                    placeholder="Ej: +58 412-1234567"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-vinotinto-500"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Prediction Selector Section */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-2">
            <h3 className="text-sm font-sans font-semibold text-vinotinto-800 uppercase tracking-widest flex items-center gap-2">
              <Trophy size={16} /> 2. Predicciones (72 Partidos)
            </h3>
            
            {/* Autofill helper */}
            <button
              type="button"
              onClick={autoFillRandomly}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 hover:text-rose-805 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 rounded-lg border border-rose-200 transition-all cursor-pointer"
            >
              <RefreshCw size={14} className="animate-spin-slow text-rose-600" />
              Simular Marcadores Aleatoriamente
            </button>
          </div>

          <p className="text-xs text-gray-500 font-sans leading-relaxed">
            Navega por las pestañas de grupo para completar todas tus predicciones con facilidad. Usa los botones <span className="font-semibold text-vinotinto-700 font-sans">+</span> y <span className="font-semibold text-vinotinto-700 font-sans">-</span> para ajustar rápidamente los goles de cada equipo.
          </p>

          {/* Group navigation tabs */}
          <div className="flex gap-1.5 overflow-x-auto py-2 -mx-4 px-4 sm:mx-0 sm:px-0">
            {groups.map((grp) => {
              const groupMatches = MATCHES.filter(m => m.group === grp);
              const predictedInGroup = groupMatches.filter(m => predicciones[m.id] !== undefined).length;
              const isGroupCompleted = predictedInGroup === groupMatches.length;

              return (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setActiveGroup(grp)}
                  className={`flex-shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-medium uppercase tracking-wide transition-all border ${
                    activeGroup === grp
                      ? 'bg-vinotinto-855 bg-vinotinto-700 text-white border-vinotinto-800 shadow-sm'
                      : 'bg-vinotinto-50/50 hover:bg-vinotinto-50 text-vinotinto-800 border-vinotinto-100/60'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    {grp.replace('Grupo ', 'G-')}
                    <span className={`inline-block w-4 h-4 rounded-full text-[10px] flex items-center justify-center ${
                      isGroupCompleted
                        ? 'bg-rose-200 text-rose-950 font-bold'
                        : 'bg-vinotinto-900/10 text-vinotinto-800'
                    }`}>
                      {predictedInGroup}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Matches List Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="matches-grid">
            {filteredMatches.map((match) => {
              const pred = predicciones[match.id] || { golesHome: -1, golesAway: -1 };
              const isPredicted = pred.golesHome >= 0;
              const isLocked = isMatchLocked(match.id);

              return (
                <div 
                  key={match.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                    isLocked
                      ? 'border-gray-200 bg-gray-100/60 opacity-60 shadow-none'
                      : isPredicted 
                        ? 'border-vinotinto-200 bg-vinotinto-50/20 shadow-sm' 
                        : 'border-gray-200 bg-gray-50/40 hover:bg-white hover:shadow-md'
                  }`}
                  id={`match-card-${match.id}`}
                >
                  {/* Meta */}
                  <div className="flex justify-between items-center text-[10px] text-gray-500 font-mono mb-2">
                    <span className="flex items-center gap-1">
                      {match.date} | {match.time}
                      {isLocked && (
                        <span className="text-[9px] text-rose-800 bg-rose-100 px-1.5 py-0.2 rounded font-sans font-bold flex items-center gap-0.5 uppercase tracking-wider scale-95">
                          🔒 Congelado
                        </span>
                      )}
                    </span>
                    <span className="bg-vinotinto-100 text-vinotinto-800 px-1.5 py-0.5 rounded font-sans tracking-wide">
                      {match.group}
                    </span>
                  </div>

                  {/* Teams and inputs */}
                  <div className="flex items-center justify-between gap-2 py-1">
                    {/* Home Team */}
                    <div className="flex-1 text-right">
                      <div className="text-sm font-semibold text-gray-800">{match.homeTeam}</div>
                      <div className="text-[10px] text-gray-400">Local</div>
                    </div>

                    {/* Numeric Selector */}
                    <div className="flex items-center gap-1.5 mx-2 bg-white px-2 py-1 rounded-lg border border-gray-150">
                      {/* Home Decrement */}
                      <button
                        type="button"
                        onClick={() => adjustScore(match.id, 'home', -1)}
                        disabled={isLocked}
                        className="w-6 h-6 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        -
                      </button>
                      
                      <input
                        type="number"
                        min="0"
                        placeholder="-"
                        value={pred.golesHome >= 0 ? pred.golesHome : ''}
                        disabled={isLocked}
                        onChange={(e) => handleScoreChange(match.id, 'home', e.target.value)}
                        className="w-7 text-center font-mono font-bold text-sm bg-transparent border-0 p-0 focus:ring-0 focus:outline-none [-moz-appearance:_textfield] [&::-webkit-outer-spin-button]:margin-0 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:margin-0 [&::-webkit-inner-spin-button]:appearance-none disabled:text-gray-405"
                      />

                      <span className="text-gray-400 text-xs font-mono">:</span>

                      <input
                        type="number"
                        min="0"
                        placeholder="-"
                        value={pred.golesAway >= 0 ? pred.golesAway : ''}
                        disabled={isLocked}
                        onChange={(e) => handleScoreChange(match.id, 'away', e.target.value)}
                        className="w-7 text-center font-mono font-bold text-sm bg-transparent border-0 p-0 focus:ring-0 focus:outline-none [-moz-appearance:_textfield] [&::-webkit-outer-spin-button]:margin-0 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:margin-0 [&::-webkit-inner-spin-button]:appearance-none disabled:text-gray-405"
                      />

                      {/* Away Increment */}
                      <button
                        type="button"
                        onClick={() => adjustScore(match.id, 'away', 1)}
                        disabled={isLocked}
                        className="w-6 h-6 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        +
                      </button>
                    </div>

                    {/* Away Team */}
                    <div className="flex-1 text-left">
                      <div className="text-sm font-semibold text-gray-800">{match.awayTeam}</div>
                      <div className="text-[10px] text-gray-400">Visitante</div>
                    </div>
                  </div>

                  {/* Status checklist helper */}
                  <div className="text-right mt-1.5">
                    {isPredicted ? (
                      <span className="text-[9px] text-vinotinto-700 bg-vinotinto-100/50 px-2 py-0.5 rounded-full font-medium inline-block">
                        Pronosticado: {pred.golesHome} - {pred.golesAway}
                      </span>
                    ) : isLocked ? (
                      <span className="text-[9px] text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full font-bold inline-block">
                        No disponible (Bloqueado)
                      </span>
                    ) : (
                      <span className="text-[9px] text-gray-400 italic">
                        Pendiente
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* SECTION 3: FASES ELIMINATORIAS (KNOCKOUTS) */}
        <div className="space-y-4 border-t border-gray-100 pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-100 pb-2">
            <h3 className="text-sm font-sans font-semibold text-vinotinto-800 uppercase tracking-widest flex items-center gap-2">
              <Sparkles size={16} className="text-rose-500 animate-pulse" /> 3. Fase Eliminatoria (Partidos Especiales)
            </h3>
            <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2.5 py-1 rounded font-sans uppercase tracking-wider">
              ¡Puntaje Especial!
            </span>
          </div>

          {/* Dynamic note alerting participants about scoring rules */}
          <div className="p-4 bg-rose-50/70 border border-rose-100/80 rounded-xl text-rose-950 text-xs space-y-1.5 leading-relaxed font-sans">
            <div className="font-extrabold flex items-center gap-1.5 uppercase text-rose-800 tracking-wide text-[11px]">
              <HelpCircle size={15} /> Nota para Pronósticos de Eliminatorias:
            </div>
            <p className="font-sans">
              Escribe el país que crees que calificará para jugar cada eliminatoria y sus goles correspondientes.
            </p>
            <ul className="list-disc list-inside space-y-1 text-[11px] text-rose-900 ml-1.5 font-sans">
              <li>Si aciertas los dos países del partido: <strong className="font-black">Ganas +3 puntos</strong>.</li>
              <li>Si aciertas el partido completo y el marcador exacto: <strong className="font-black">Ganas +5 puntos</strong>.</li>
            </ul>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {KNOCKOUT_MATCHES.map(k => {
              const pred = predicciones[k.id] || { homeTeam: '', awayTeam: '', golesHome: -1, golesAway: -1 };
              const isDone = (pred.homeTeam || '').trim() !== '' && (pred.awayTeam || '').trim() !== '' && pred.golesHome >= 0 && pred.golesAway >= 0;
              const isLocked = isMatchLocked(k.id);

              return (
                <div 
                  key={k.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                    isLocked
                      ? 'border-gray-200 bg-gray-100/60 opacity-60 shadow-none'
                      : isDone 
                        ? 'border-rose-300 bg-rose-50/20 shadow-xs' 
                        : 'border-gray-200 bg-gray-50/40 hover:bg-white hover:shadow-xs'
                  }`}
                  id={`knockout-card-${k.id}`}
                >
                  <div className="flex justify-between items-center text-[10px] text-gray-500 font-mono mb-2">
                    <span className="font-bold uppercase text-vinotinto-700 tracking-wider p-1 bg-vinotinto-50 rounded flex items-center gap-1.5">
                      {k.title}
                      {isLocked && (
                        <span className="text-[9px] text-rose-800 bg-rose-100 px-1.5 py-0.2 rounded font-sans font-bold flex items-center gap-0.5 uppercase tracking-wider">
                          🔒 Congelado
                        </span>
                      )}
                    </span>
                    <span className="text-[9px] text-gray-400 font-sans tracking-wide">{k.date} | {k.time}</span>
                  </div>

                  {/* Team Selection Inputs */}
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div>
                      <label className="block text-[10px] uppercase text-gray-400 font-semibold mb-1">País Local</label>
                      <input
                        type="text"
                        disabled={isLocked}
                        placeholder="Ej: Argentina"
                        value={pred.homeTeam || ''}
                        onChange={(e) => handleKnockoutTeamChange(k.id, 'home', e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-vinotinto-500 bg-white disabled:text-gray-405 disabled:bg-gray-50"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] uppercase text-gray-400 font-semibold mb-1">País Visitante</label>
                      <input
                        type="text"
                        disabled={isLocked}
                        placeholder="Ej: Brasil"
                        value={pred.awayTeam || ''}
                        onChange={(e) => handleKnockoutTeamChange(k.id, 'away', e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs font-semibold border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-vinotinto-500 bg-white disabled:text-gray-405 disabled:bg-gray-50"
                      />
                    </div>
                  </div>

                  {/* Score Inputs with Increment buttons */}
                  <div className="flex items-center justify-between gap-2 py-1 bg-white/70 px-3 py-2 rounded-lg border border-gray-150/60 shadow-xxs animate-fade-in">
                    <span className="text-xs text-gray-500 font-medium font-sans">Marcador:</span>
                    <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-md border border-gray-150">
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => adjustScore(k.id, 'home', -1)}
                        className="w-6 h-6 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center font-bold text-xs disabled:opacity-50"
                      >
                        -
                      </button>
                      
                      <input
                        type="number"
                        min="0"
                        disabled={isLocked}
                        placeholder="-"
                        value={pred.golesHome >= 0 ? pred.golesHome : ''}
                        onChange={(e) => handleScoreChange(k.id, 'home', e.target.value)}
                        className="w-7 text-center font-mono font-bold text-sm bg-transparent border-0 p-0 focus:ring-0 focus:outline-none disabled:text-gray-450"
                      />

                      <span className="text-gray-400 text-xs font-mono">:</span>

                      <input
                        type="number"
                        min="0"
                        disabled={isLocked}
                        placeholder="-"
                        value={pred.golesAway >= 0 ? pred.golesAway : ''}
                        onChange={(e) => handleScoreChange(k.id, 'away', e.target.value)}
                        className="w-7 text-center font-mono font-bold text-sm bg-transparent border-0 p-0 focus:ring-0 focus:outline-none disabled:text-gray-450"
                      />

                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => adjustScore(k.id, 'away', 1)}
                        className="w-6 h-6 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center font-bold text-xs disabled:opacity-50"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="text-right mt-1.5">
                    {isDone ? (
                      <span className="text-[9px] text-rose-800 bg-rose-100 px-2 py-0.5 rounded-full font-bold inline-block">
                        Listo: {pred.homeTeam} {pred.golesHome} - {pred.golesAway} {pred.awayTeam}
                      </span>
                    ) : isLocked ? (
                      <span className="text-[9px] text-gray-500 bg-gray-200 px-2 py-0.5 rounded-full font-bold inline-block">
                        No disponible (Bloqueado)
                      </span>
                    ) : (
                      <span className="text-[9px] text-gray-400 italic font-medium">
                        Falta completar país y goles
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* SPECIAL SECTION: CAMPEÓN DE LA COPA */}
          <div className="mt-8 p-6 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/30 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-xs animate-fade-in" id="champion-prediction-box">
            <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none transform translate-x-4 -translate-y-4">
              <Trophy size={140} className="text-amber-500 animate-pulse" />
            </div>
            
            <div className="space-y-1.5 max-w-lg">
              <div className="flex items-center gap-2">
                <span className="p-1 px-2.5 bg-amber-500 text-amber-950 font-sans text-[10px] font-black rounded-md uppercase tracking-wider shadow-sm">
                  ★ CAMPEÓN DE LA COPA
                </span>
                <span className="text-[10px] text-amber-700 font-bold uppercase tracking-wide">
                  +5 Puntos Extra
                </span>
              </div>
              <h4 className="text-base font-sans font-extrabold text-amber-950 tracking-tight">
                ¿Quién levantará la copa de campeón?
              </h4>
              <p className="text-xs text-amber-800 leading-snug">
                Elige tu selección favorita para consagrarse campeona absoluta. Acertar el campeón otorga 5 puntos especiales directos a tu acumulado.
              </p>
            </div>

            <div className="w-full md:w-64 space-y-2">
              <label className="block text-[10px] uppercase text-amber-900 font-bold tracking-wider" htmlFor="champion-input">
                Escribe la Selección Campeona:
              </label>
              <input
                id="champion-input"
                type="text"
                disabled={isMatchLocked(131)}
                placeholder="Ej: Argentina"
                value={predicciones[131]?.homeTeam || ''}
                onChange={(e) => {
                  if (isMatchLocked(131)) return;
                  const val = e.target.value;
                  setPredicciones(prev => ({
                    ...prev,
                    [131]: {
                      homeTeam: val,
                      awayTeam: '',
                      golesHome: 0,
                      golesAway: 0
                    }
                  }));
                }}
                className="w-full px-4 py-2.5 text-sm font-bold border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white placeholder-amber-400/60 shadow-xs disabled:text-amber-700 disabled:bg-amber-100/10 disabled:border-amber-200"
              />
              {isMatchLocked(131) ? (
                <div className="text-center md:text-right">
                  <span className="text-[9px] text-rose-800 bg-rose-105 bg-rose-100 px-2 py-0.5 rounded-full font-bold inline-block font-sans">
                    🔒 Campeón Bloqueado / El torneo ha iniciado
                  </span>
                </div>
              ) : predicciones[131]?.homeTeam?.trim() !== '' ? (
                <div className="text-center md:text-right">
                  <span className="text-[9px] text-emerald-805 bg-emerald-100/80 px-2 py-0.5 rounded-full font-bold inline-block">
                    ✓ Pronóstico Guardado
                  </span>
                </div>
              ) : (
                <div className="text-center md:text-right">
                  <span className="text-[9px] text-amber-700 italic font-medium">
                    * Campo obligatorio para registrar quiniela
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action button feedback */}
        <div className="border-t border-gray-100 pt-6 space-y-4">
          {errorMsg && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-2.5 text-sm" role="alert" id="error-alert">
              <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold">Error al registrar</p>
                <p className="text-xs">{errorMsg}</p>
              </div>
            </div>
          )}

          {successMsg && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl flex items-start gap-2.5 text-sm" role="alert" id="success-alert">
              <CheckCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold">¡Registro exitoso!</p>
                <p className="text-xs">{successMsg}</p>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 font-sans">
            <div className="text-xs text-gray-500 font-sans leading-snug">
              {currentUser ? (
                <span>✓ Guardado parcial habilitado. Tus cambios quedan asegurados en su totalidad.</span>
              ) : (
                <span>* Al guardar, creas un usuario y contraseña propia para seguir actualizando en cualquier momento.</span>
              )}
            </div>

            <button
              id="submit-prediction-btn"
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl font-sans text-sm font-semibold uppercase tracking-wider shadow-md bg-vinotinto-700 hover:bg-vinotinto-800 text-white hover:shadow-lg transition cursor-pointer flex items-center justify-center gap-2"
            >
              {currentUser ? <Save size={16} /> : <Send size={16} />}
              {loading ? 'Procesando...' : currentUser ? 'GUARDAR PRONÓSTICOS' : isLoggingIn ? 'INICIAR SESIÓN' : 'REGISTRAR MI QUINIELA'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

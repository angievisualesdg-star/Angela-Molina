import React, { useState, useEffect } from 'react';
import { MATCHES, KNOCKOUT_MATCHES } from '../data/matches';
import { Participant, Prediction } from '../types';
import { KeyRound, Check, RefreshCw, AlertCircle, Save, Calendar, Filter, Trash, Database, Globe } from 'lucide-react';

interface AdminPanelProps {
  results: Record<number, Prediction>;
  onResultsUpdated: (newResults: Record<number, Prediction>) => void;
  onResetDatabase: () => void;
  participants: Participant[];
  onParticipantDeleted: () => void;
  blockedMatches: number[];
  onBlockedMatchesUpdated: (newBlocked: number[]) => void;
}

export default function AdminPanel({ 
  results, 
  onResultsUpdated, 
  onResetDatabase, 
  participants, 
  onParticipantDeleted,
  blockedMatches,
  onBlockedMatchesUpdated
}: AdminPanelProps) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  
  // Temporary state for results being edited before saving
  const [localResults, setLocalResults] = useState<Record<number, { golesHome: string; golesAway: string; homeTeam?: string; awayTeam?: string }>>({});
  const [activeGroup, setActiveGroup] = useState('Grupo A');
  const [saving, setSaving] = useState(false);

  const [tempBlockedMatches, setTempBlockedMatches] = useState<number[]>(blockedMatches || []);
  const [saveBlockLoading, setSaveBlockLoading] = useState(false);

  useEffect(() => {
    setTempBlockedMatches(blockedMatches || []);
  }, [blockedMatches]);

  const handleToggleBlockMatch = (matchId: number) => {
    setTempBlockedMatches(prev => 
      prev.includes(matchId) 
        ? prev.filter(id => id !== matchId) 
        : [...prev, matchId]
    );
  };

  const handleSaveBlockedMatches = async () => {
    setSaveBlockLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const response = await fetch('/api/save-blocked-matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clave: '12345',
          blockedMatches: tempBlockedMatches
        })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        onBlockedMatchesUpdated(data.blockedMatches || []);
        setSuccessMsg('¡Los bloqueos de partidos han sido guardados correctamente!');
        setTimeout(() => setSuccessMsg(''), 5000);
      } else {
        setErrorMsg(data.error || 'No se pudieron guardar los bloqueos de partidos.');
      }
    } catch (err: any) {
      setErrorMsg('Error de red al intentar guardar los bloqueos manuales.');
    } finally {
      setSaveBlockLoading(false);
    }
  };

  // Groups (including Fases Eliminatorias as a tab)
  const groups = [...Array.from(new Set(MATCHES.map(m => m.group))).sort(), "Fases Eliminatorias"];

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (password === '12345') {
      setIsAuthenticated(true);
      // Pre-populate edits from current database results (groups and knockouts)
      const prefilled: Record<number, { golesHome: string; golesAway: string; homeTeam?: string; awayTeam?: string }> = {};
      
      MATCHES.forEach(m => {
        const res = results[m.id];
        if (res !== undefined) {
          prefilled[m.id] = {
            golesHome: String(res.golesHome),
            golesAway: String(res.golesAway)
          };
        } else {
          prefilled[m.id] = { golesHome: '', golesAway: '' };
        }
      });

      KNOCKOUT_MATCHES.forEach(k => {
        const res = results[k.id];
        if (res !== undefined) {
          prefilled[k.id] = {
            golesHome: String(res.golesHome),
            golesAway: String(res.golesAway),
            homeTeam: res.homeTeam || '',
            awayTeam: res.awayTeam || ''
          };
        } else {
          prefilled[k.id] = { golesHome: '', golesAway: '', homeTeam: '', awayTeam: '' };
        }
      });

      // Prefill Champion (ID 131)
      const resCamp = results[131];
      if (resCamp !== undefined) {
        prefilled[131] = {
          golesHome: '0',
          golesAway: '0',
          homeTeam: resCamp.homeTeam || '',
          awayTeam: ''
        };
      } else {
        prefilled[131] = { golesHome: '0', golesAway: '0', homeTeam: '', awayTeam: '' };
      }

      setLocalResults(prefilled);
      setErrorMsg('');
    } else {
      setErrorMsg('Contraseña incorrecta. Por favor intente otra vez.');
    }
  };

  const handleLocalScoreChange = (matchId: number, side: 'home' | 'away', val: string) => {
    setLocalResults(prev => ({
      ...prev,
      [matchId]: {
        ...prev[matchId] || { golesHome: '', golesAway: '' },
        [side === 'home' ? 'golesHome' : 'golesAway']: val
      }
    }));
  };

  const handleLocalTeamChange = (matchId: number, side: 'home' | 'away', val: string) => {
    setLocalResults(prev => ({
      ...prev,
      [matchId]: {
        ...prev[matchId] || { golesHome: '', golesAway: '' },
        [side === 'home' ? 'homeTeam' : 'awayTeam']: val
      }
    }));
  };

  // Adjust score using handy + and - buttons
  const adjustLocalScore = (matchId: number, side: 'home' | 'away', offset: number) => {
    const current = localResults[matchId] || { golesHome: '', golesAway: '' };
    const field = side === 'home' ? 'golesHome' : 'golesAway';
    let currentNum = parseInt(current[field], 10);
    if (isNaN(currentNum)) currentNum = 0;
    
    let newValue = currentNum + offset;
    if (newValue < 0) newValue = 0;

    setLocalResults(prev => ({
      ...prev,
      [matchId]: {
        ...current,
        [field]: String(newValue)
      }
    }));
  };
  // Save the inputted results to server database
  const handleSaveResults = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setSaving(true);

    const formattedPayload: Record<number, Prediction> = {};
    
    // Filter out completely filled scores and team names depending on stage type
    Object.keys(localResults).forEach(matchIdStr => {
      const id = Number(matchIdStr);
      const edit = localResults[id];
      if (edit) {
        if (id === 131) {
          if (edit.homeTeam && edit.homeTeam.trim() !== '') {
            formattedPayload[id] = {
              golesHome: 0,
              golesAway: 0,
              homeTeam: edit.homeTeam.trim(),
              awayTeam: ''
            };
          }
        } else if (id >= 101) {
          // Knockout stage: require home and away teams in addition to goals
          if (edit.golesHome !== '' && edit.golesAway !== '' && edit.homeTeam && edit.awayTeam) {
            const gHome = parseInt(edit.golesHome, 10);
            const gAway = parseInt(edit.golesAway, 10);
            if (!isNaN(gHome) && !isNaN(gAway)) {
              formattedPayload[id] = {
                golesHome: gHome,
                golesAway: gAway,
                homeTeam: edit.homeTeam.trim(),
                awayTeam: edit.awayTeam.trim()
              };
            }
          }
        } else {
          // Group stage: only require goals
          if (edit.golesHome !== '' && edit.golesAway !== '') {
            const gHome = parseInt(edit.golesHome, 10);
            const gAway = parseInt(edit.golesAway, 10);
            if (!isNaN(gHome) && !isNaN(gAway)) {
              formattedPayload[id] = { golesHome: gHome, golesAway: gAway };
            }
          }
        }
      }
    });

    try {
      const response = await fetch('/api/results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clave: '12345',
          results: formattedPayload
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Ocurrió un error al guardar los marcadores.');
      }

      onResultsUpdated(data.results);
      setSuccessMsg('¡Los resultados oficiales del "INFORME DE PARTIDOS" han sido actualizados!');
      
      // Auto dismiss success alert
      setTimeout(() => setSuccessMsg(''), 5000);

    } catch (err: any) {
      setErrorMsg(err.message || 'Error de servidores al intentar guardar.');
    } finally {
      setSaving(false);
    }
  };

  // Fast World Cup simulation (runs matches randomly)
  const simulateAllMatchesPlayed = () => {
    const backup: Record<number, { golesHome: string; golesAway: string; homeTeam?: string; awayTeam?: string }> = {};
    
    MATCHES.forEach(m => {
      // soccer scores tend to be low numbers (0 to 3)
      const gHome = Math.floor(Math.sqrt(Math.random() * 8));
      const gAway = Math.floor(Math.sqrt(Math.random() * 8));
      backup[m.id] = {
        golesHome: String(gHome),
        golesAway: String(gAway)
      };
    });

    // Also populate knockout team combinations
    const knockoutTeams = [
      ["México", "Sudáfrica"],
      ["Canadá", "Brasil"],
      ["España", "Alemania"],
      ["Países Bajos", "Ecuador"]
    ];

    KNOCKOUT_MATCHES.forEach((k, idx) => {
      const teams = knockoutTeams[idx % knockoutTeams.length];
      const gHome = Math.floor(Math.sqrt(Math.random() * 8));
      const gAway = Math.floor(Math.sqrt(Math.random() * 8));
      backup[k.id] = {
        golesHome: String(gHome),
        golesAway: String(gAway),
        homeTeam: teams[0],
        awayTeam: teams[1]
      };
    });

    setLocalResults(backup);
    setSuccessMsg('¡Simulación de Copa completada en memoria! Haz clic en "Guardar Marcadores" para registrar todos los resultados en el servidor.');
    setTimeout(() => setSuccessMsg(''), 6000);
  };

  // Safety clear all official scores
  const clearLocalEdits = () => {
    const resetEdits: Record<number, { golesHome: string; golesAway: string; homeTeam?: string; awayTeam?: string }> = {};
    MATCHES.forEach(m => {
      resetEdits[m.id] = { golesHome: '', golesAway: '' };
    });
    KNOCKOUT_MATCHES.forEach(k => {
      resetEdits[k.id] = { golesHome: '', golesAway: '', homeTeam: '', awayTeam: '' };
    });
    setLocalResults(resetEdits);
    setSuccessMsg('Campos limpiados en pantalla. Recuerda presionar "Guardar Marcadores" para aplicar el vaciado en el servidor.');
  };

  // Completely wipe data (admin command)
  const handleFullWipe = async () => {
    const confirmWipe = window.confirm('¿Estás absolutamente seguro de que deseas borrar TODOS los participantes e historiales de puntuación de esta quiniela? Esta acción es irreversible.');
    if (!confirmWipe) return;

    try {
      const response = await fetch('/api/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clave: '12345' })
      });
      const data = await response.json();
      if (response.ok && data.success) {
        onResetDatabase();
        setSuccessMsg('¡La base de datos de la quiniela ha sido totalmente restablecida!');
        setLocalResults({});
      } else {
        setErrorMsg('Error al borrar la base de datos.');
      }
    } catch (err) {
      setErrorMsg('Error de comunicación con el servidor al restablecer.');
    }
  };

  // Securely delete an individual participant
  const handleDeleteUserClick = async (id: string, nombreParticipante: string) => {
    const confirmDelete = window.confirm(`¿Estás seguro de que deseas eliminar permanentemente el registro de "${nombreParticipante}"? Esta acción no se puede deshacer y liberará su correo/teléfono.`);
    if (!confirmDelete) return;

    try {
      setErrorMsg('');
      const response = await fetch('/api/delete-participant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, clave: password }) // password entered by admin in login
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'No se pudo eliminar el participante.');
      }

      setSuccessMsg(`¡Participante "${nombreParticipante}" eliminado exitosamente!`);
      onParticipantDeleted();
      
      // Auto-refresh match editor inputs with existing database results (both groups and knockouts)
      const prefilled: Record<number, { golesHome: string; golesAway: string; homeTeam?: string; awayTeam?: string }> = {};
      
      MATCHES.forEach(m => {
        const res = results[m.id];
        if (res !== undefined) {
          prefilled[m.id] = {
            golesHome: String(res.golesHome),
            golesAway: String(res.golesAway)
          };
        } else {
          prefilled[m.id] = { golesHome: '', golesAway: '' };
        }
      });

      KNOCKOUT_MATCHES.forEach(k => {
        const res = results[k.id];
        if (res !== undefined) {
          prefilled[k.id] = {
            golesHome: String(res.golesHome),
            golesAway: String(res.golesAway),
            homeTeam: res.homeTeam || '',
            awayTeam: res.awayTeam || ''
          };
        } else {
          prefilled[k.id] = { golesHome: '', golesAway: '', homeTeam: '', awayTeam: '' };
        }
      });

      // Prefill Champion (ID 131)
      const resCamp = results[131];
      if (resCamp !== undefined) {
        prefilled[131] = {
          golesHome: '0',
          golesAway: '0',
          homeTeam: resCamp.homeTeam || '',
          awayTeam: ''
        };
      } else {
        prefilled[131] = { golesHome: '0', golesAway: '0', homeTeam: '', awayTeam: '' };
      }

      setLocalResults(prefilled);

      setTimeout(() => setSuccessMsg(''), 5000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Error de comunicación con el servidor al eliminar.');
    }
  };

  // Login visual guard
  if (!isAuthenticated) {
    return (
      <div className="bg-white p-6 sm:p-10 rounded-2xl border border-vinotinto-100 shadow-xl max-w-md mx-auto" id="admin-login-card">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 bg-vinotinto-50 text-vinotinto-800 rounded-full flex items-center justify-center mx-auto shadow-sm">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-sans font-black text-vinotinto-900 tracking-tight uppercase">ACCESO ADMINISTRADOR</h2>
            <p className="text-xs text-gray-500 font-sans mt-1">
              Sección restringida para registrar los marcadores oficiales.
            </p>
          </div>
        </div>

        <form onSubmit={handleLogin} className="mt-6 space-y-4 font-sans">
          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1" htmlFor="admin-pass">
              Clave de Acceso
            </label>
            <input
              id="admin-pass"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-vinotinto-500"
              required
            />
          </div>

          {errorMsg && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
              <AlertCircle size={14} className="flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <button
            id="admin-login-btn"
            type="submit"
            className="w-full py-2.5 bg-vinotinto-800 hover:bg-vinotinto-900 text-white font-semibold text-xs tracking-wider uppercase rounded-lg shadow-md transition cursor-pointer"
          >
            Validar Clave
          </button>
        </form>
      </div>
    );
  }

  // Active entries count in localResults state 
  const filledInCount = Object.keys(localResults).filter(k => {
    const r = localResults[Number(k)];
    const id = Number(k);
    if (id >= 101) {
      return r && r.golesHome !== '' && r.golesAway !== '' && r.homeTeam && r.awayTeam;
    }
    return r && r.golesHome !== '' && r.golesAway !== '';
  }).length;

  const filteredMatches = activeGroup === 'Fases Eliminatorias'
    ? KNOCKOUT_MATCHES
    : MATCHES.filter(m => m.group === activeGroup);

  return (
    <div className="bg-white rounded-2xl border border-vinotinto-100 shadow-xl overflow-hidden" id="admin-panel-card">
      
      {/* Admin header */}
      <div className="bg-gradient-to-r from-vinotinto-900 via-vinotinto-800 to-vinotinto-950 p-6 sm:p-8 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <span className="text-[10px] uppercase bg-rose-200 text-rose-950 px-2.5 py-1 rounded font-bold font-sans tracking-widest inline-block shadow-sm">
              Panel Administrativo
            </span>
            <h2 className="text-2xl font-sans font-black text-white tracking-tight mt-1.5">INFORME DE PARTIDOS</h2>
            <p className="text-xs text-vinotinto-200 font-sans mt-0.5">Introduce los marcadores oficiales. El sistema calculará y actualizará los puntajes de inmediato.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={simulateAllMatchesPlayed}
              className="px-3.5 py-2 bg-rose-200 hover:bg-rose-300 text-rose-950 font-bold text-xs rounded-lg flex items-center gap-1.5 transition shadow-sm cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" /> Simular Copa
            </button>
            <button
              type="button"
              onClick={handleSaveResults}
              disabled={saving}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded-lg flex items-center gap-1.5 transition shadow-sm cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Guardando...' : 'Guardar Marcadores'}
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-8 space-y-6">
        
        {/* Status board count & quick clear */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gray-50 p-4 rounded-xl border border-gray-150">
          <div className="text-xs text-gray-600 font-sans">
            Marcadores locales rellenados para guardar: <strong className="font-mono text-vinotinto-800 text-sm">{filledInCount} de 76</strong> <span className="text-[10px] text-gray-400 font-light font-sans">(72 groups + 4 knockouts)</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={clearLocalEdits}
              className="px-3 py-1.5 border border-gray-300 hover:bg-gray-100 text-gray-700 font-sans text-xs font-semibold rounded-lg transition"
            >
              Limpiar Campos
            </button>
            <button
              type="button"
              onClick={handleFullWipe}
              className="px-3 py-1.5 text-red-600 hover:bg-red-50 border border-red-200 hover:border-red-300 font-sans text-xs font-semibold rounded-lg transition-colors flex items-center gap-1"
            >
              <Trash className="w-3.5 h-3.5" /> Restablecer Quiniela
            </button>
          </div>
        </div>

        {successMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
            <Check size={16} className="text-emerald-600 font-bold" />
            <span>{successMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-center gap-2">
            <AlertCircle size={16} className="text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* SECCIÓN: LISTADO Y ELIMINACIÓN DE PARTICIPANTES */}
        <div className="bg-gray-50 border border-gray-150 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-gray-200">
            <div>
              <h3 className="text-sm font-sans font-extrabold text-vinotinto-800 uppercase tracking-wide">
                Gestión de Participantes ({participants.length})
              </h3>
              <p className="text-[11px] text-gray-500 font-sans">
                Como administrador, puedes eliminar un registro de usuario individual si ingresó información incorrecta o duplica.
              </p>
            </div>
          </div>

          {participants.length === 0 ? (
            <div className="text-center py-6 text-xs text-gray-400 font-sans">
              No hay ningún participante registrado en la base de datos de la quiniela.
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto border border-gray-200 rounded-lg bg-white">
              <table className="w-full text-left text-xs text-gray-650 font-sans border-collapse">
                <thead className="bg-gray-100/80 text-gray-600 border-b border-gray-200 uppercase text-[9px] font-bold tracking-wider sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Nombre</th>
                    <th className="py-2 px-3">Correo</th>
                    <th className="py-2 px-3">Teléfono</th>
                    <th className="py-2 px-3 text-center">Predicciones</th>
                    <th className="py-2 px-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  {participants.map((p) => (
                    <tr key={p.id} className="hover:bg-vinotinto-50/10 transition-colors">
                      <td className="py-2 px-3 font-semibold text-gray-900">{p.nombre}</td>
                      <td className="py-2 px-3 font-mono text-gray-600 text-[11px]">{p.correo}</td>
                      <td className="py-2 px-3 font-mono text-gray-500 text-[11px]">{p.telefono}</td>
                      <td className="py-2 px-3 text-center">
                        <span className="bg-rose-100 text-rose-805 px-2 py-0.5 rounded font-mono font-bold text-[10px]">
                          {Object.keys(p.predicciones || {}).length} / 103
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteUserClick(p.id, p.nombre)}
                          className="px-2.5 py-1 text-[10px] font-semibold bg-red-50 hover:bg-red-100 text-red-650 rounded border border-red-200 hover:border-red-300 transition shadow-xs cursor-pointer flex items-center gap-1 ml-auto"
                        >
                          <Trash size={11} /> Borrar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SECCIÓN: BLOQUEO MANUAL DE PARTIDOS */}
        <div className="bg-amber-50/50 border border-amber-200 rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-amber-200">
            <div>
              <h3 className="text-sm font-sans font-extrabold text-amber-900 uppercase tracking-wide flex items-center gap-1.5 font-bold">
                🔒 Bloqueo Manual de Partidos (Congelamiento Temporal)
              </h3>
              <p className="text-[11px] text-amber-800 font-sans mt-0.5">
                Tilda los partidos que desees bloquear/congelar manualmente. Los usuarios no podrán cargar ni modificar pronósticos para los partidos bloqueados.
              </p>
            </div>
            <button
              type="button"
              onClick={handleSaveBlockedMatches}
              disabled={saveBlockLoading}
              className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white font-sans text-xs font-bold rounded-lg transition-all shadow-sm flex items-center gap-1 cursor-pointer self-start sm:self-auto"
            >
              <Save size={13} />
              {saveBlockLoading ? 'Guardando...' : 'Guardar Bloqueos'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-h-96 overflow-y-auto pr-2">
            {/* COL 1: GRUPOS A-D */}
            <div>
              <h4 className="text-xs font-bold text-gray-700 uppercase border-b border-gray-200 pb-1 mb-2">Grupo A - D</h4>
              <div className="space-y-1.5">
                {MATCHES.filter(m => ['Grupo A', 'Grupo B', 'Grupo C', 'Grupo D'].includes(m.group)).map(m => {
                  const isBlocked = tempBlockedMatches.includes(m.id);
                  return (
                    <label key={m.id} className="flex items-center gap-2 text-[11px] text-gray-700 hover:bg-amber-100/30 p-1 rounded cursor-pointer leading-tight">
                      <input
                        type="checkbox"
                        checked={isBlocked}
                        onChange={() => handleToggleBlockMatch(m.id)}
                        className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span className="flex-1 truncate">
                        <span className="text-[9px] text-gray-400 font-mono mr-1 inline-block">[ID {m.id}]</span>
                        <span className="font-semibold text-gray-800">{m.homeTeam} vs {m.awayTeam}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* COL 2: GRUPOS E-H */}
            <div>
              <h4 className="text-xs font-bold text-gray-700 uppercase border-b border-gray-200 pb-1 mb-2">Grupo E - H</h4>
              <div className="space-y-1.5">
                {MATCHES.filter(m => ['Grupo E', 'Grupo F', 'Grupo G', 'Grupo H'].includes(m.group)).map(m => {
                  const isBlocked = tempBlockedMatches.includes(m.id);
                  return (
                    <label key={m.id} className="flex items-center gap-2 text-[11px] text-gray-700 hover:bg-amber-100/30 p-1 rounded cursor-pointer leading-tight">
                      <input
                        type="checkbox"
                        checked={isBlocked}
                        onChange={() => handleToggleBlockMatch(m.id)}
                        className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span className="flex-1 truncate">
                        <span className="text-[9px] text-gray-400 font-mono mr-1 inline-block">[ID {m.id}]</span>
                        <span className="font-semibold text-gray-800">{m.homeTeam} vs {m.awayTeam}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* COL 3: ELIMINATORIAS Y CAMPEÓN */}
            <div>
              <h4 className="text-xs font-bold text-gray-700 uppercase border-b border-gray-200 pb-1 mb-2">Eliminatorias y Especiales</h4>
              <div className="space-y-1.5">
                {KNOCKOUT_MATCHES.map(k => {
                  const isBlocked = tempBlockedMatches.includes(k.id);
                  return (
                    <label key={k.id} className="flex items-center gap-2 text-[11px] text-gray-700 hover:bg-amber-100/30 p-1 rounded cursor-pointer leading-tight">
                      <input
                        type="checkbox"
                        checked={isBlocked}
                        onChange={() => handleToggleBlockMatch(k.id)}
                        className="rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                      />
                      <span className="flex-1 truncate">
                        <span className="text-[9px] text-gray-400 font-mono mr-1 inline-block">[ID {k.id}]</span>
                        <span className="font-semibold text-amber-800">{k.title}</span>
                      </span>
                    </label>
                  );
                })}
                {/* CHAMPION ID 131 */}
                {(() => {
                  const isChBlocked = tempBlockedMatches.includes(131);
                  return (
                    <label className="flex items-center gap-2 text-[11px] text-gray-750 hover:bg-amber-100/50 p-2 border border-amber-200 rounded cursor-pointer leading-tight font-sans bg-amber-50 text-amber-950 mt-2">
                      <input
                        type="checkbox"
                        checked={isChBlocked}
                        onChange={() => handleToggleBlockMatch(131)}
                        className="rounded border-amber-300 text-amber-700 focus:ring-amber-500"
                      />
                      <span className="flex-1 font-bold">
                        🔒 Bloquear Campeón (ID 131)
                      </span>
                    </label>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>

        {/* Tab switcher per group */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs font-sans font-semibold text-vinotinto-800 uppercase tracking-wider">
            <Filter size={13} /> Filtrar por fase de grupo:
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {groups.map((grp) => {
              const countInGroup = grp === 'Fases Eliminatorias'
                ? KNOCKOUT_MATCHES.filter(k => localResults[k.id]?.golesHome !== '' && localResults[k.id]?.golesAway !== '' && localResults[k.id]?.homeTeam && localResults[k.id]?.awayTeam).length
                : MATCHES.filter(m => m.group === grp && localResults[m.id]?.golesHome !== '' && localResults[m.id]?.golesAway !== '').length;

              return (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setActiveGroup(grp)}
                  className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium uppercase tracking-wide transition-all border ${
                    activeGroup === grp
                      ? 'bg-vinotinto-700 text-white border-vinotinto-800 shadow-sm font-bold'
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-700 border-gray-200'
                  }`}
                >
                  {grp === 'Fases Eliminatorias' ? 'Eliminatorias' : grp.replace('Grupo ', 'G- ')} ({countInGroup})
                </button>
              );
            })}
          </div>
        </div>

        {/* Matches lists to update */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredMatches.map(match => {
            const edit = localResults[match.id] || { golesHome: '', golesAway: '' };
            const isFin = results[match.id] !== undefined;

            return (
              <div 
                key={match.id}
                className="p-4 rounded-xl border border-gray-200 bg-white hover:shadow-md transition flex flex-col justify-between"
              >
                {/* Meta header */}
                <div className="flex justify-between items-center text-[10px] text-gray-500 font-mono mb-2">
                  <span>
                    {"title" in match ? `${match.title} (${match.description})` : `${match.date} | ${match.time}`}
                  </span>
                  <div className="flex gap-1.5 items-center">
                    {isFin ? (
                      <span className="text-[8px] bg-emerald-100 text-emerald-800 font-sans tracking-wide font-semibold px-2 py-0.5 rounded-full uppercase">
                        Oficializado
                      </span>
                    ) : (
                      <span className="text-[8px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full uppercase">
                        Pendiente
                      </span>
                    )}
                  </div>
                </div>

                {/* Score updater inputs */}
                <div className="flex items-center justify-between gap-1 py-1 font-sans">
                  {/* Home Team name */}
                  <div className="flex-1 text-right font-medium text-xs text-gray-800 flex items-center justify-end">
                    {"title" in match ? (
                      <input
                        type="text"
                        placeholder="País Local"
                        value={edit.homeTeam || ''}
                        onChange={(e) => handleLocalTeamChange(match.id, 'home', e.target.value)}
                        className="w-full max-w-[130px] px-2.25 py-1 text-xs text-right border border-gray-250 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-rose-450 placeholder-gray-300"
                        required
                      />
                    ) : (
                      match.homeTeam
                    )}
                  </div>

                  {/* Input controllers */}
                  <div className="flex items-center gap-1 bg-gray-50 border border-gray-200 p-1.5 rounded-lg mx-2.5">
                    {/* Home - */}
                    <button
                      type="button"
                      onClick={() => adjustLocalScore(match.id, 'home', -1)}
                      className="w-5 h-5 rounded bg-gray-200 hover:bg-gray-300 font-bold text-xs"
                    >
                      -
                    </button>
                    
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="-"
                      value={edit.golesHome}
                      onChange={(e) => handleLocalScoreChange(match.id, 'home', e.target.value)}
                      className="w-6 text-center font-mono font-bold text-xs bg-transparent border-none p-0 focus:ring-0 focus:outline-none [-moz-appearance:_textfield] [&::-webkit-outer-spin-button]:margin-0 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:margin-0 [&::-webkit-inner-spin-button]:appearance-none"
                    />

                    <span className="text-gray-400 font-bold">:</span>

                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      placeholder="-"
                      value={edit.golesAway}
                      onChange={(e) => handleLocalScoreChange(match.id, 'away', e.target.value)}
                      className="w-6 text-center font-mono font-bold text-xs bg-transparent border-none p-0 focus:ring-0 focus:outline-none [-moz-appearance:_textfield] [&::-webkit-outer-spin-button]:margin-0 [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:margin-0 [&::-webkit-inner-spin-button]:appearance-none"
                    />

                    {/* Away + */}
                    <button
                      type="button"
                      onClick={() => adjustLocalScore(match.id, 'away', 1)}
                      className="w-5 h-5 rounded bg-gray-200 hover:bg-gray-300 font-bold text-xs"
                    >
                      +
                    </button>
                  </div>

                  {/* Away Team name */}
                  <div className="flex-1 text-left font-medium text-xs text-gray-800 flex items-center justify-start">
                    {"title" in match ? (
                      <input
                        type="text"
                        placeholder="País Visitante"
                        value={edit.awayTeam || ''}
                        onChange={(e) => handleLocalTeamChange(match.id, 'away', e.target.value)}
                        className="w-full max-w-[130px] px-2.25 py-1 text-xs border border-gray-250 rounded-md bg-white focus:outline-none focus:ring-1 focus:ring-rose-450 placeholder-gray-300"
                        required
                      />
                    ) : (
                      match.awayTeam
                    )}
                  </div>
                </div>

                {/* Local modification status flag */}
                <div className="text-right text-[9px] mt-1.5 h-3 text-gray-450">
                  {edit.golesHome !== '' && edit.golesAway !== '' && (
                    <span className="text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded font-mono font-bold">
                      Marcador: {edit.golesHome} - {edit.golesAway}
                    </span>
                  )}
                </div>

              </div>
            );
          })}
        </div>

        {activeGroup === 'Fases Eliminatorias' && (
          <div className="mt-6 p-6 bg-amber-500/5 border border-amber-500/20 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6" id="admin-champion-result-card">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-amber-500 text-amber-955 rounded-xl shadow-sm">
                <Database size={24} />
              </div>
              <div>
                <span className="text-[10px] text-amber-700 font-extrabold uppercase tracking-wider block">
                  ★ CAMPEÓN OFICIAL COPA
                </span>
                <h4 className="text-base font-sans font-black text-amber-950 tracking-tight">
                  Oficializar Campeón de la Copa
                </h4>
                <p className="text-xs text-amber-800 leading-snug">
                  Define qué país es el campeón real de la competición para otorgar los 5 puntos correspondientes.
                </p>
              </div>
            </div>

            <div className="w-full md:w-72 space-y-1.5 font-sans">
              <label className="block text-xs font-semibold text-amber-950 uppercase tracking-wide" htmlFor="admin-champion-input">
                Escribir Selección Campeona Oficial:
              </label>
              <input
                id="admin-champion-input"
                type="text"
                placeholder="Ej: Argentina"
                value={localResults[131]?.homeTeam || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setLocalResults(prev => ({
                    ...prev,
                    [131]: {
                      golesHome: '0',
                      golesAway: '0',
                      homeTeam: val,
                      awayTeam: ''
                    }
                  }));
                }}
                className="w-full px-4 py-2 text-sm font-bold border border-amber-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
              />
              {results[131]?.homeTeam ? (
                <div className="flex justify-between text-[10px] mt-1">
                  <span className="text-emerald-700 font-bold">Oficializado: {results[131].homeTeam}</span>
                  {localResults[131]?.homeTeam !== results[131]?.homeTeam && (
                    <span className="text-amber-700 italic font-medium">Cambio sin guardar</span>
                  )}
                </div>
              ) : (
                <div className="text-right text-[10px] mt-1">
                  <span className="text-amber-700 italic font-medium">Aún no oficializado</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Footer save prompt */}
        <div className="border-t border-gray-100 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-sans">
          <p className="text-xs text-gray-500 leading-normal max-w-xl">
            * Haz clic en el botón verde de "Guardar Marcadores" para salvar todos los resultados ingresados en esta sesión. El sistema recalculará los puntajes y actualizará las clasificaciones de forma instantánea.
          </p>
          <button
            id="admin-save-bottom-btn"
            type="button"
            onClick={handleSaveResults}
            disabled={saving}
            className="w-full sm:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold uppercase tracking-wider rounded-lg shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Save size={14} />
            {saving ? 'Guardando...' : 'Guardar Marcadores'}
          </button>
        </div>

      </div>
    </div>
  );
}

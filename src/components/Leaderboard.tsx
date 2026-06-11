import React, { useState } from 'react';
import { Participant, Prediction } from '../types';
import { MATCHES, KNOCKOUT_MATCHES } from '../data/matches';
import { calculateMatchPoints } from '../utils/calc';
import { Trophy, Award, Search, Eye, Calendar, Clock, X, ChevronRight, BarChart2, Star, ShieldCheck, Trash, AlertCircle, Check } from 'lucide-react';

interface LeaderboardProps {
  participants: Participant[];
  results: Record<number, Prediction>;
  onParticipantDeleted?: () => void;
}

export default function Leaderboard({ participants, results, onParticipantDeleted }: LeaderboardProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedParticipant, setSelectedParticipant] = useState<Participant | null>(null);
  
  // Deletion administrative states
  const [participantToDelete, setParticipantToDelete] = useState<Participant | null>(null);
  const [deletePasscode, setDeletePasscode] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleteSuccess, setDeleteSuccess] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  // Parse total completed goals predictions per participant and compute points
  const leaderboardData = participants.map(p => {
    let perfects = 0;
    let partials = 0;
    let knockoutExact = 0;
    let knockoutTeams = 0;
    let errors = 0;
    let totalPoints = 0;

    Object.keys(results).forEach(mIdStr => {
      const matchId = Number(mIdStr);
      const pred = p.predicciones[matchId];
      const res = results[matchId];
      if (pred && res) {
        const pts = calculateMatchPoints(pred, res, matchId);
        totalPoints += pts;
        
        if (matchId >= 101) {
          if (pts === 5) knockoutExact++;
          else if (pts === 3) knockoutTeams++;
          else errors++;
        } else {
          if (pts === 3) perfects++;
          else if (pts === 1) partials++;
          else errors++;
        }
      }
    });

    return {
      ...p,
      puntos: totalPoints,
      perfects,
      partials,
      knockoutExact,
      knockoutTeams,
      errors,
      completedPredictions: Object.keys(p.predicciones).length
    };
  }).sort((a, b) => b.puntos - a.puntos || b.perfects - a.perfects || a.nombre.localeCompare(b.nombre));

  // Handle participant deletion securely
  const handleDeleteConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!participantToDelete) return;

    setIsDeleting(true);
    setDeleteError('');
    setDeleteSuccess('');

    try {
      const response = await fetch('/api/delete-participant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: participantToDelete.id,
          clave: deletePasscode
        })
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Clave de administrador incorrecta o inválida.');
      }

      setDeleteSuccess(`¡El registro de "${participantToDelete.nombre}" ha sido eliminado exitosamente!`);
      
      // Clear localstorage submission receipt in case this is the same user on their device, which is exceptionally polite
      const localReceiptStr = localStorage.getItem('quiniela_submitted_receipt');
      if (localReceiptStr) {
        try {
          const receipt = JSON.parse(localReceiptStr);
          if (receipt.correo === participantToDelete.correo) {
            localStorage.removeItem('quiniela_submitted_receipt');
          }
        } catch (err) {
          console.error(err);
        }
      }

      setTimeout(() => {
        setParticipantToDelete(null);
        setDeletePasscode('');
        setDeleteSuccess('');
        if (onParticipantDeleted) {
          onParticipantDeleted();
        }
      }, 1500);

    } catch (err: any) {
      setDeleteError(err.message || 'Error al intentar eliminar el participante.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter participants
  const filteredLeaderboard = leaderboardData.filter(p => 
    p.nombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.correo.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Maximum points scored so far to scale the bar chart gracefully
  const maxPoints = Math.max(...leaderboardData.map(p => p.puntos), 1);

  // Clean masking for phone number for privacy
  const maskPhone = (phone: string) => {
    const clean = phone.trim();
    if (clean.length < 5) return '***';
    return `${clean.slice(0, 3)}***${clean.slice(-2)}`;
  };

  return (
    <div className="space-y-8">
      {/* 1. Bar Chart Leaderboard Visual Component */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-vinotinto-100 shadow-xl" id="leaderboard-chart-card">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-vinotinto-50 text-vinotinto-800 rounded-xl">
              <BarChart2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-sans font-extrabold text-vinotinto-900 tracking-tight">TABLA DE PUNTOS & CLASIFICACIÓN</h2>
              <p className="text-xs text-gray-500 font-sans">Gáfica de barras posicionando a los mejores participantes de la quiniela</p>
            </div>
          </div>
          <span className="text-xs font-mono bg-vinotinto-900 text-white px-2.5 py-1 rounded-full uppercase tracking-wider">
            {participants.length} Participantes
          </span>
        </div>

        {participants.length === 0 ? (
          <div className="text-center py-12 text-gray-400 font-sans">
            <Trophy className="w-12 h-12 mx-auto text-gray-300 mb-3" />
            <p className="text-sm font-medium">Aún no hay predicciones registradas.</p>
            <p className="text-xs mt-1">¡Sé el primero en rellenar el formulario de registro!</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Legend / Info */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 bg-gray-50 p-2.5 rounded-lg font-sans">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 font-sans"><span className="w-2.5 h-2.5 rounded-full bg-rose-300"></span> Grupos / Exacto (3 pts)</span>
                <span className="flex items-center gap-1 font-sans"><span className="w-2.5 h-2.5 rounded-full bg-vinotinto-500"></span> Parciales (1 pt)</span>
                <span className="flex items-center gap-1 font-sans"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400"></span> Especial (3 o 5 pts)</span>
              </div>
              <span className="font-semibold text-[10px] text-gray-400 uppercase">Clasificación a tiempo real</span>
            </div>

            {/* List of Bars */}
            <div className="space-y-3" id="bar-chart-container">
              {leaderboardData.slice(0, 10).map((participant, index) => {
                const widthPercent = Math.max((participant.puntos / maxPoints) * 100, 4); // minimum 4% for design
                
                // Medallions
                let medalEmblem = null;
                let bgMedalClass = 'bg-gray-100 text-gray-600';
                
                if (index === 0 && participant.puntos > 0) {
                  medalEmblem = <span className="text-amber-500">🥇</span>;
                  bgMedalClass = 'bg-rose-100 text-rose-800 border border-rose-200 font-bold';
                } else if (index === 1 && participant.puntos > 0) {
                  medalEmblem = <span className="text-slate-400">🥈</span>;
                  bgMedalClass = 'bg-slate-100 text-slate-800 border border-slate-200 font-bold';
                } else if (index === 2 && participant.puntos > 0) {
                  medalEmblem = <span className="text-emerald-500">🥉</span>;
                  bgMedalClass = 'bg-rose-50 text-rose-900 border border-rose-100/60 font-bold';
                }

                return (
                  <div key={participant.id} className="flex items-center gap-3" id={`leaderboard-bar-${participant.id}`}>
                    {/* Position circle */}
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-xs flex-shrink-0 ${bgMedalClass}`}>
                      {medalEmblem || index + 1}
                    </div>

                    {/* Bar Details */}
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between text-xs font-sans">
                        <span className="font-semibold text-gray-800 flex items-center gap-1.5">
                          {participant.nombre}
                          {index === 0 && participant.puntos > 0 && (
                            <span className="text-[10px] bg-rose-105 bg-rose-100 text-rose-800 font-bold px-1.5 py-0.2 rounded uppercase">
                              Líder
                            </span>
                          )}
                        </span>
                        <span className="font-mono text-gray-900 font-bold flex items-center gap-1.5">
                          <span className="text-xs text-gray-400 font-normal">
                            ({participant.perfects} exactos | {participant.partials} parc. | {participant.knockoutExact + participant.knockoutTeams} elim.)
                          </span>
                          <span className="text-vinotinto-800 text-sm bg-vinotinto-50 px-2 py-0.5 rounded">
                            {participant.puntos} pts
                          </span>
                        </span>
                      </div>
                      
                      {/* Styled Progress Bar representing Points */}
                      <div className="w-full bg-gray-100 h-5 rounded-lg overflow-hidden flex relative shadow-inner">
                        <div 
                          className="bg-gradient-to-r from-vinotinto-800 to-vinotinto-500 h-full rounded-r transition-all duration-500"
                          style={{ width: `${widthPercent}%` }}
                        >
                          {/* Inner bar indicator */}
                          {participant.puntos > 0 && (
                            <span className="absolute left-2.5 top-0 bottom-0 flex items-center text-[9px] text-white font-mono font-bold tracking-wider opacity-90">
                              {widthPercent >= 15 ? `${Math.round(widthPercent)}% del máximo` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {leaderboardData.length > 10 && (
                <p className="text-right text-xs text-vinotinto-600 font-medium italic pt-2">
                  Mostrando el Top 10 de {leaderboardData.length} participantes. Ver más en la tabla de abajo.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. Participating Users List Section */}
      <div className="bg-white rounded-2xl border border-vinotinto-100 shadow-xl overflow-hidden" id="participating-users-card">
        {/* Header containing search */}
        <div className="p-6 sm:p-8 bg-vinotinto-900 text-white border-b border-vinotinto-800">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-sans font-extrabold text-white tracking-tight">USUARIOS PARTICIPANDO</h2>
              <p className="text-xs text-vinotinto-150 font-sans mt-0.5">Listado oficial de todos los comensales inscritos en la quiniela</p>
            </div>

            {/* Simple Search filter */}
            <div className="relative w-full md:w-72">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-white/50">
                <Search size={16} />
              </span>
              <input
                type="text"
                placeholder="Buscar por comensal..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white/10 hover:bg-white/15 border border-white/20 hover:border-white/30 rounded-lg text-xs font-sans text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent transition-all"
              />
            </div>
          </div>
        </div>

        {/* Content table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm" id="participants-table">
            <thead>
              <tr className="bg-vinotinto-50/50 border-b border-vinotinto-100 text-xs font-sans font-semibold text-vinotinto-900 uppercase tracking-wider">
                <th className="py-3.5 px-6 font-medium">Lugar</th>
                <th className="py-3.5 px-6 font-medium">Participante</th>
                <th className="py-3.5 px-6 font-medium">Contacto</th>
                <th className="py-3.5 px-6 font-medium text-center">Predicciones</th>
                <th className="py-3.5 px-6 font-medium text-right">Puntaje</th>
                <th className="py-3.5 px-6 font-medium text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 font-sans">
              {filteredLeaderboard.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-500">
                    {searchTerm ? 'No se encontraron comensales con ese nombre.' : 'Aún no hay participantes inscritos.'}
                  </td>
                </tr>
              ) : (
                filteredLeaderboard.map((p, index) => (
                  <tr key={p.id} className="hover:bg-vinotinto-50/10 transition-colors">
                    <td className="py-4 px-6 font-mono font-bold text-gray-600 text-xs">
                      #{index + 1}
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-semibold text-gray-900 leading-snug">{p.nombre}</div>
                      <div className="text-[11px] text-gray-400 font-mono mt-0.5">Registrado el {new Date(p.fechaRegistro).toLocaleDateString()}</div>
                    </td>
                    <td className="py-4 px-6 text-xs text-gray-600">
                      <div className="font-medium">{p.correo}</div>
                      <div className="font-mono text-gray-400 mt-0.5">{maskPhone(p.telefono)}</div>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <span className="inline-flex items-center gap-1 font-mono text-xs text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-100 font-semibold">
                        <Star size={11} className="fill-amber-400 stroke-amber-500" /> {p.completedPredictions} / 103
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <span className="font-mono text-sm font-bold text-vinotinto-800 bg-vinotinto-100/50 px-3 py-1 rounded">
                        {p.puntos} pts
                      </span>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedParticipant(p)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-vinotinto-800 bg-white hover:bg-vinotinto-100 border border-vinotinto-200 px-3 py-1.5 rounded-md shadow-sm transition cursor-pointer"
                        >
                          <Eye size={13} /> Ver Predicciones
                        </button>
                        <button
                          type="button"
                          onClick={() => setParticipantToDelete(p)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-650 bg-red-50 hover:bg-red-100 border border-red-200 hover:border-red-300 px-3 py-1.5 rounded-md shadow-sm transition cursor-pointer"
                        >
                          <Trash size={13} /> Borrar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Modal: View participant's 72 predictions alongside results */}
      {selectedParticipant && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in" id="predictions-modal">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-vinotinto-100 overflow-hidden">
            
            {/* Modal Header */}
            <div className="bg-vinotinto-900 text-white p-6 flex justify-between items-start border-b border-vinotinto-800">
              <div>
                <span className="text-[10px] uppercase bg-amber-500 text-vinotinto-950 font-bold px-2 py-0.5 rounded tracking-widest font-sans">
                  Ficha de Quiniela
                </span>
                <h3 className="text-xl font-sans font-black text-white mt-1">{selectedParticipant.nombre}</h3>
                <p className="text-xs text-vinotinto-200 mt-1 flex items-center gap-1.5">
                  Contacto: {selectedParticipant.correo} | Teléfono: {maskPhone(selectedParticipant.telefono)}
                </p>
              </div>
              
              <button
                type="button"
                onClick={() => setSelectedParticipant(null)}
                className="text-white/80 hover:text-white p-1 bg-white/10 hover:bg-white/20 rounded-full transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* Stats board */}
            <div className="grid grid-cols-3 gap-2 bg-vinotinto-50/50 p-4 border-b border-vinotinto-100 text-center text-sm font-sans">
              <div className="border-r border-vinotinto-100">
                <div className="text-[10px] text-gray-500 uppercase font-medium">Marcadores Exactos</div>
                <div className="text-lg font-mono font-bold text-amber-600">{selectedParticipant.perfects}</div>
                <div className="text-[9px] text-gray-400">3 puntos c/u</div>
              </div>
              <div className="border-r border-vinotinto-100">
                <div className="text-[10px] text-gray-500 uppercase font-medium">Ganador / Empate</div>
                <div className="text-lg font-mono font-bold text-slate-700">{selectedParticipant.partials}</div>
                <div className="text-[9px] text-gray-400">1 punto c/u</div>
              </div>
              <div>
                <div className="text-[10px] text-gray-500 uppercase font-medium">Puntaje Total</div>
                <div className="text-lg font-mono font-bold text-vinotinto-800 bg-vinotinto-100 px-2 rounded inline-block">
                  {selectedParticipant.puntos} pts
                </div>
                <div className="text-[9px] text-gray-400">Fase de Grupos</div>
              </div>
            </div>

            {/* Scrollable list of match vs prediction predictions */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <h4 className="text-xs font-sans font-semibold text-vinotinto-900 uppercase tracking-widest flex items-center gap-1.5">
                <Calendar size={13} /> Ficha de Predicciones del Comensal:
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3" id="predictions-modal-list">
                {MATCHES.map((match) => {
                  const pred = selectedParticipant.predicciones[match.id];
                  const res = results[match.id];
                  const pointsEarned = res ? calculateMatchPoints(pred, res) : null;

                  let scoreStyle = 'border-gray-100 bg-gray-50/40';
                  let scoreLabel = 'Sin jugar';

                  if (res) {
                    if (pointsEarned === 3) {
                      scoreStyle = 'border-emerald-250 bg-emerald-50/30';
                      scoreLabel = 'Acierto Perfecto (+3)';
                    } else if (pointsEarned === 1) {
                      scoreStyle = 'border-amber-250 bg-amber-50/30';
                      scoreLabel = 'Acierto Parcial (+1)';
                    } else {
                      scoreStyle = 'border-red-100 bg-red-50/10';
                      scoreLabel = 'Error (0)';
                    }
                  }

                  return (
                    <div 
                      key={match.id}
                      className={`p-3.5 rounded-xl border text-xs flex flex-col justify-between transition-colors ${scoreStyle}`}
                    >
                      <div className="flex justify-between text-[9px] text-gray-400 font-mono mb-1">
                        <span>{match.date} | {match.time} ({match.group})</span>
                        <span className="font-sans font-bold uppercase">{scoreLabel}</span>
                      </div>

                      {/* Display row */}
                      <div className="flex items-center justify-between text-gray-900 font-sans py-1">
                        <span className="flex-1 text-right font-medium pr-1">{match.homeTeam}</span>
                        
                        {/* Score Comparison Display */}
                        <div className="flex flex-col items-center gap-0.5 mx-2 flex-shrink-0 bg-white px-2.5 py-1 rounded border border-gray-150">
                          {/* Pred score */}
                          <div className="font-mono text-gray-800 font-bold flex items-center gap-1">
                            <span className="text-[10px] text-gray-400 hover:text-gray-500 font-sans font-light">Tuy:</span>
                            <span>{pred ? `${pred.golesHome} - ${pred.golesAway}` : 'n/a'}</span>
                          </div>
                          
                          {/* Real score */}
                          {res && (
                            <div className="font-mono text-vinotinto-800 text-[10px] border-t border-gray-100 pt-0.5 flex items-center gap-1 font-bold">
                              <span className="text-[9px] text-gray-450 hover:text-gray-400 font-sans font-light">Real:</span>
                              <span>{res.golesHome} - {res.golesAway}</span>
                            </div>
                          )}
                        </div>

                        <span className="flex-1 text-left font-medium pl-1">{match.awayTeam}</span>
                      </div>

                      {/* Score point badge */}
                      {res && (
                        <div className="text-right mt-1.5">
                          <span className={`inline-block text-[9px] font-semibold px-2 py-0.5 rounded-full ${
                            pointsEarned === 3 ? 'bg-emerald-100 text-emerald-800' :
                            pointsEarned === 1 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                          }`}>
                            Puntos: {pointsEarned}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Knockout Stage predictions section */}
              <div className="pt-5 border-t border-gray-150">
                <h4 className="text-xs font-sans font-semibold text-vinotinto-900 uppercase tracking-widest flex items-center gap-1.5 mb-3">
                  <Trophy size={13} className="text-vinotinto-800" /> Predicciones Especiales (Fases Eliminatorias):
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2">
                  {KNOCKOUT_MATCHES.map((kMatch) => {
                    const pred = selectedParticipant.predicciones[kMatch.id];
                    const res = results[kMatch.id];
                    const pointsEarned = res ? calculateMatchPoints(pred, res, kMatch.id) : null;

                    let scoreStyle = 'border-gray-100 bg-rose-50/10';
                    let scoreLabel = 'Sin registrar';

                    if (res) {
                      if (pointsEarned === 5) {
                        scoreStyle = 'border-emerald-250 bg-emerald-50/30';
                        scoreLabel = 'Súper Acierto (Países y Marcador exacto, +5)';
                      } else if (pointsEarned === 3) {
                        scoreStyle = 'border-amber-250 bg-amber-50/30';
                        scoreLabel = 'Acierto del País (+3)';
                      } else {
                        scoreStyle = 'border-red-100 bg-red-50/10';
                        scoreLabel = 'Error (0)';
                      }
                    }

                    return (
                      <div 
                        key={kMatch.id}
                        className={`p-3.5 rounded-xl border text-xs flex flex-col justify-between transition-colors ${scoreStyle}`}
                      >
                        <div className="flex justify-between text-[9px] text-gray-400 font-mono mb-1">
                          <span>{kMatch.title}</span>
                          <span className="font-sans font-bold uppercase">{scoreLabel}</span>
                        </div>

                        {/* Display row */}
                        <div className="flex items-center justify-between text-gray-900 font-sans py-1">
                          <span className="flex-1 text-right font-medium pr-1 text-gray-850">
                            {pred?.homeTeam || <em className="text-gray-400 font-light">Pendiente</em>}
                          </span>
                          
                          {/* Score Comparison Display */}
                          <div className="flex flex-col items-center gap-0.5 mx-2 flex-shrink-0 bg-white px-2.5 py-1 rounded border border-gray-150">
                            {/* Pred score */}
                            <div className="font-mono text-gray-805 font-bold flex items-center gap-1">
                              <span className="text-[10px] text-gray-400 font-sans font-light">Tuy:</span>
                              <span>{pred ? `${pred.golesHome} - ${pred.golesAway}` : '-'}</span>
                            </div>
                            
                            {/* Real score */}
                            {res && (
                              <div className="font-mono text-rose-800 text-[10px] border-t border-gray-105 pt-0.5 flex items-center gap-1 font-bold">
                                <span className="text-[9px] text-gray-450 font-sans font-light">Real:</span>
                                <span>{res.golesHome} - {res.golesAway}</span>
                              </div>
                            )}
                          </div>

                          <span className="flex-1 text-left font-medium pl-1 text-gray-850">
                            {pred?.awayTeam || <em className="text-gray-400 font-light">Pendiente</em>}
                          </span>
                        </div>

                        {/* Point indication */}
                        {res && (
                          <div className="text-right mt-1.5">
                            <span className={`inline-block text-[9px] font-semibold px-2 py-0.5 rounded-full ${
                              pointsEarned === 5 ? 'bg-emerald-100 text-emerald-800' :
                              pointsEarned === 3 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                            }`}>
                              Puntos: {pointsEarned}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Special Champion rendering */}
                {(() => {
                  const predCamp = selectedParticipant.predicciones[131];
                  const resCamp = results[131];
                  const campPoints = resCamp ? (predCamp?.homeTeam?.trim().toLowerCase() === resCamp?.homeTeam?.trim().toLowerCase() ? 5 : 0) : null;

                  let cardStyle = 'border-amber-100 bg-amber-500/5';
                  let statusText = 'Pendiente';
                  if (resCamp) {
                    if (campPoints === 5) {
                      cardStyle = 'border-emerald-250 bg-emerald-50/20';
                      statusText = '¡Acierto Campeón! (+5 pts)';
                    } else {
                      cardStyle = 'border-red-150 bg-red-50/5';
                      statusText = 'Incorrecto (0 pts)';
                    }
                  }

                  return (
                    <div className={`mt-4 p-4 border rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4 font-sans ${cardStyle}`} id="detail-participant-champion-box">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-amber-500 text-amber-955 rounded-lg shadow-sm">
                          <Trophy size={18} />
                        </div>
                        <div>
                          <div className="text-[10px] text-amber-700 font-extrabold uppercase tracking-widest leading-none">
                            ★ Predicción Campeón
                          </div>
                          <h5 className="text-sm font-sans font-black text-gray-900 mt-1">
                            Campeón Pronosticado
                          </h5>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 text-xs">
                        <div className="text-right">
                          <div className="font-mono text-xs font-bold text-gray-900 bg-white px-3 py-1.5 rounded-lg border border-gray-200">
                            Pronosticó: <span className="text-amber-700 font-black">{predCamp?.homeTeam || 'Sin pronóstico'}</span>
                          </div>
                          {resCamp && (
                            <div className="text-[10px] text-gray-500 mt-1 font-sans">
                              Real: <span className="font-extrabold text-gray-800">{resCamp.homeTeam}</span>
                            </div>
                          )}
                        </div>
                        
                        {campPoints !== null && (
                          <div className="text-center font-sans">
                            <span className={`inline-block text-[9px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${
                              campPoints === 5 ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-red-100 text-red-800 border border-red-200'
                            }`}>
                              {statusText}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}

              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-gray-50 border-t border-gray-150 p-4 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedParticipant(null)}
                className="px-5 py-2 bg-vinotinto-900 hover:bg-vinotinto-800 text-white font-semibold text-xs rounded-lg transition shadow-md cursor-pointer"
              >
                Cerrar Ficha
              </button>
            </div>

          </div>
        </div>
      )}
      {/* 4. Modal: Confirm deletion of participant */}
      {participantToDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in" id="delete-participant-modal">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-red-100 overflow-hidden">
            
            {/* Modal Header */}
            <div className="bg-red-650 text-white p-6 flex justify-between items-start">
              <div>
                <span className="text-[10px] uppercase bg-white text-red-750 font-bold px-2 py-0.5 rounded tracking-widest font-sans">
                  Acceso Restringido
                </span>
                <h3 className="text-lg font-sans font-black text-white mt-1">¿ELIMINAR PARTICIPANTE?</h3>
                <p className="text-xs text-red-100 mt-1">
                  Estás a punto de eliminar a: <strong className="text-white font-extrabold">{participantToDelete.nombre}</strong>
                </p>
              </div>
              
              <button
                type="button"
                onClick={() => {
                  setParticipantToDelete(null);
                  setDeletePasscode('');
                  setDeleteError('');
                  setDeleteSuccess('');
                }}
                className="text-white/80 hover:text-white p-1 bg-white/10 hover:bg-white/20 rounded-full transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleDeleteConfirm} className="p-6 space-y-4 font-sans text-xs">
              <p className="text-gray-600 leading-relaxed font-sans">
                Esta acción es <strong>permanente e irreversible</strong>. Se borrarán todas sus 72 predicciones y se liberará su correo electrónico (<span className="font-mono">{participantToDelete.correo}</span>) y teléfono para un nuevo registro.
              </p>

              <div>
                <label className="block text-gray-700 font-bold uppercase tracking-wider mb-1.5" htmlFor="admin-passcode">
                  Introduce la Clave de Administrador
                </label>
                <input
                  id="admin-passcode"
                  type="password"
                  placeholder="••••••••"
                  className="w-full px-4 py-2 text-sm border border-gray-250 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
                  value={deletePasscode}
                  onChange={(e) => setDeletePasscode(e.target.value)}
                  required
                />
              </div>

              {deleteError && (
                <div className="p-3.5 bg-red-50 border border-red-150 rounded-xl text-red-800 flex items-start gap-2 max-w-full">
                  <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                  <span>{deleteError}</span>
                </div>
              )}

              {deleteSuccess && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-150 rounded-xl text-emerald-800 flex items-start gap-2 max-w-full">
                  <Check size={15} className="flex-shrink-0 mt-0.5 text-emerald-600 animate-bounce" />
                  <span>{deleteSuccess}</span>
                </div>
              )}

              {/* Action buttons */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setParticipantToDelete(null);
                    setDeletePasscode('');
                    setDeleteError('');
                    setDeleteSuccess('');
                  }}
                  className="flex-1 py-2.5 border border-gray-250 bg-white hover:bg-gray-50 text-gray-750 font-bold rounded-lg transition"
                >
                  Cancelar
                </button>
                <button
                  id="confirm-delete-btn"
                  type="submit"
                  disabled={isDeleting}
                  className="flex-1 py-2.5 bg-red-650 hover:bg-red-700 text-white font-bold rounded-lg shadow-md transition flex items-center justify-center gap-1.5"
                >
                  <Trash size={13} />
                  {isDeleting ? 'Borrando...' : 'Confirmar Borrado'}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}
    </div>
  );
}

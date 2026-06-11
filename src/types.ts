/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Match {
  id: number;
  date: string;
  time: string;
  group: string;
  homeTeam: string;
  awayTeam: string;
}

export interface Prediction {
  golesHome: number;
  golesAway: number;
  homeTeam?: string;
  awayTeam?: string;
}

export interface Participant {
  id: string; // unique identifier (usually generated, but we can also enforce single submission via email/phone)
  nombre: string;
  correo: string;
  telefono: string;
  usuario?: string; // unique username for custom accounts
  contrasena?: string; // password for custom accounts
  predicciones: Record<number, Prediction>; // Key is Match ID
  fechaRegistro: string;
  puntos?: number; // Calculated dynamically
}

export interface MatchResult {
  matchId: number;
  golesHome: number;
  golesAway: number;
  status: 'pending' | 'finished';
}

export interface DatabaseState {
  participants: Participant[];
  results: Record<number, Prediction>; // Match ID -> Result (if finished/informed)
  blockedMatches?: number[]; // list of match IDs manually blocked by the administrator
}

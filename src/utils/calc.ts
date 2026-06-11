import { Prediction } from '../types';
import { MATCHES, KNOCKOUT_MATCHES } from '../data/matches';


/**
 * Calculates the score points for a single match prediction.
 * - Exact Match (Perfect Score): 3 points
 * - Partial Match (Correct Winner/Draw, incorrect score): 1 point
 * - Incorrect: 0 points
 */
export function calculateMatchPoints(
  prediction: Prediction | undefined,
  result: Prediction | undefined,
  matchId?: number
): number {
  if (!prediction || result === undefined || result === null) {
    return 0; // No prediction or no official result exists yet
  }

  // Check if it is a knockout match (ID >= 101)
  if (matchId !== undefined && matchId >= 101) {
    if (matchId === 131) {
      const predCamp = (prediction.homeTeam || '').trim().toLowerCase();
      const resCamp = (result.homeTeam || '').trim().toLowerCase();
      if (predCamp && resCamp && predCamp === resCamp) {
        return 5;
      }
      return 0;
    }

    const predHomeTeam = (prediction.homeTeam || '').trim().toLowerCase();
    const predAwayTeam = (prediction.awayTeam || '').trim().toLowerCase();
    const resHomeTeam = (result.homeTeam || '').trim().toLowerCase();
    const resAwayTeam = (result.awayTeam || '').trim().toLowerCase();

    if (!predHomeTeam || !predAwayTeam || !resHomeTeam || !resAwayTeam) {
      return 0; // Prediction or result is incomplete
    }

    const predHome = Number(prediction.golesHome);
    const predAway = Number(prediction.golesAway);
    const resHome = Number(result.golesHome);
    const resAway = Number(result.golesAway);

    if (isNaN(predHome) || isNaN(predAway) || isNaN(resHome) || isNaN(resAway)) {
      return 0;
    }

    // Direct match check (same team order as official result)
    if (predHomeTeam === resHomeTeam && predAwayTeam === resAwayTeam) {
      if (predHome === resHome && predAway === resAway) {
        return 5; // Got teams and exact score
      }
      return 3; // Got teams but incorrect score
    }

    // Swapped match check (teams are correct but order is swapped in prediction vs official)
    if (predHomeTeam === resAwayTeam && predAwayTeam === resHomeTeam) {
      if (predHome === resAway && predAway === resHome) {
        return 5; // Got teams and exact score (swapped)
      }
      return 3; // Got teams but incorrect score (swapped)
    }

    return 0; // Did not predict correct teams
  }

  // Classic Group Match
  const predHome = Number(prediction.golesHome);
  const predAway = Number(prediction.golesAway);
  const resHome = Number(result.golesHome);
  const resAway = Number(result.golesAway);

  if (isNaN(predHome) || isNaN(predAway) || isNaN(resHome) || isNaN(resAway)) {
    return 0;
  }

  // 1. Exact Match
  if (predHome === resHome && predAway === resAway) {
    return 3;
  }

  // 2. Partial Match
  const predOutcome = predHome > predAway ? 'home' : (predHome < predAway ? 'away' : 'draw');
  const resOutcome = resHome > resAway ? 'home' : (resHome < resAway ? 'away' : 'draw');

  if (predOutcome === resOutcome) {
    return 1;
  }

  // 3. Error
  return 0;
}

/**
 * Calculates the total points for a participant given their predictions and match results.
 */
export function calculateTotalPoints(
  predicciones: Record<number, Prediction>,
  results: Record<number, Prediction>
): number {
  let total = 0;
  for (const matchIdStr of Object.keys(results)) {
    const matchId = Number(matchIdStr);
    const prediction = predicciones[matchId];
    const result = results[matchId];
    if (prediction && result) {
      total += calculateMatchPoints(prediction, result, matchId);
    }
  }
  return total;
}

export function getMatchDate(dateStr: string, timeStr: string): Date {
  const cleanDate = dateStr.toLowerCase().trim();
  const dayMatch = cleanDate.match(/^(\d+)/);
  const day = dayMatch ? parseInt(dayMatch[1], 10) : 1;
  
  let month = 5; // Default to June/junio (index 5)
  if (cleanDate.includes('enero')) month = 0;
  else if (cleanDate.includes('febrero')) month = 1;
  else if (cleanDate.includes('marzo')) month = 2;
  else if (cleanDate.includes('abril')) month = 3;
  else if (cleanDate.includes('mayo')) month = 4;
  else if (cleanDate.includes('junio')) month = 5;
  else if (cleanDate.includes('julio')) month = 6;
  else if (cleanDate.includes('agosto')) month = 7;
  else if (cleanDate.includes('septiembre')) month = 8;
  else if (cleanDate.includes('octubre')) month = 9;
  else if (cleanDate.includes('noviembre')) month = 10;
  else if (cleanDate.includes('diciembre')) month = 11;

  const [hoursStr, minutesStr] = timeStr.split(':');
  const hours = parseInt(hoursStr, 10) || 0;
  const minutes = parseInt(minutesStr, 10) || 0;

  return new Date(2026, month, day, hours, minutes, 0, 0);
}

export function isMatchStartedById(matchId: number, now: Date = new Date()): boolean {
  if (matchId === 131) {
    const finalMatch = KNOCKOUT_MATCHES.find(m => m.id === 130);
    if (finalMatch) {
      return getMatchDate(finalMatch.date, finalMatch.time) <= now;
    }
    return false;
  }

  if (matchId >= 101) {
    const kMatch = KNOCKOUT_MATCHES.find(m => m.id === matchId);
    if (!kMatch) return false;
    return getMatchDate(kMatch.date, kMatch.time) <= now;
  }

  const match = MATCHES.find(m => m.id === matchId);
  if (!match) return false;
  return getMatchDate(match.date, match.time) <= now;
}


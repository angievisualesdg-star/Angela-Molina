import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { DatabaseState, Participant, Prediction } from './src/types';
import { calculateTotalPoints, isMatchStartedById } from './src/utils/calc';

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(process.cwd(), 'data.json');

// Initialize database file if not exists
const initialDbState: DatabaseState = {
  participants: [],
  results: {},
  blockedMatches: []
};

function readDb(): DatabaseState {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const data = fs.readFileSync(DATA_FILE, 'utf-8');
      const db = JSON.parse(data) as DatabaseState;
      db.blockedMatches = db.blockedMatches || [];
      // Recalculate points on read to ensure accuracy
      db.participants = db.participants.map(p => ({
        ...p,
        puntos: calculateTotalPoints(p.predicciones, db.results)
      }));
      return db;
    }
  } catch (error) {
    console.error("Error reading database:", error);
  }
  return initialDbState;
}

function writeDb(data: DatabaseState) {
  try {
    // Recalculate points for all participants prior to writing
    data.participants = data.participants.map(p => ({
      ...p,
      puntos: calculateTotalPoints(p.predicciones, data.results)
    }));
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error("Error writing database:", error);
  }
}

// Ensure middleware reads/writes JSON comfortably
app.use(express.json({ limit: '10mb' }));

// API: Get app state (matches, registrations, etc.)
app.get('/api/state', (req, res) => {
  const db = readDb();
  res.json({
    success: true,
    participants: db.participants,
    results: db.results,
    blockedMatches: db.blockedMatches || []
  });
});

// API: Submit a registration + credentials
app.post('/api/register', (req, res) => {
  const { nombre, correo, telefono, usuario, contrasena, predicciones } = req.body;

  if (!nombre || !correo || !telefono) {
    res.status(400).json({ success: false, error: 'El nombre, correo y teléfono son obligatorios.' });
    return;
  }

  const db = readDb();

  let finalUsuario = (usuario || '').trim();
  let finalContrasena = (contrasena || '').trim();

  // Enforce single registration constraint (one per email or phone)
  const normCorreo = correo.trim().toLowerCase();
  const normTelefono = telefono.trim().replace(/\D/g, '');

  const existingIndex = db.participants.findIndex(p => {
    const existingCorreo = p.correo.trim().toLowerCase();
    const existingTelefono = p.telefono.trim().replace(/\D/g, '');
    return existingCorreo === normCorreo || existingTelefono === normTelefono;
  });

  if (existingIndex !== -1) {
    const participant = db.participants[existingIndex];
    
    // Merge and update predictions that are NOT started and NOT blocked
    const submittedPredicciones = (predicciones || {}) as Record<string, Prediction>;
    const blockedList = db.blockedMatches || [];
    const now = new Date();
    
    for (const [matchIdStr, pred] of Object.entries(submittedPredicciones)) {
      const matchId = Number(matchIdStr);
      if (!isNaN(matchId)) {
        const isStarted = isMatchStartedById(matchId, now);
        const isBlocked = blockedList.includes(matchId);
        if (!isStarted && !isBlocked) {
          participant.predicciones[matchId] = pred;
        }
      }
    }
    
    // Recalculate points
    participant.puntos = calculateTotalPoints(participant.predicciones, db.results);
    db.participants[existingIndex] = participant;
    writeDb(db);
    
    res.json({
      success: true,
      isUpdate: true,
      participant: {
        ...participant,
        puntos: participant.puntos
      }
    });
    return;
  }

  if (!finalUsuario) {
    // Generate a unique username based on the first name plus a random 3-digit suffix
    const cleanName = nombre.trim().toLowerCase().split(' ')[0].replace(/[^a-z0-9]/g, '');
    const fallback = cleanName || 'usuario';
    let candidate = `${fallback}${Math.floor(100 + Math.random() * 900)}`;
    let suffix = 0;
    while (db.participants.some(p => p.usuario?.trim().toLowerCase() === candidate.toLowerCase())) {
      candidate = `${fallback}${Math.floor(100 + Math.random() * 900)}_${suffix++}`;
    }
    finalUsuario = candidate;
  } else {
    // Enforce unique username if provided
    const normUsuario = finalUsuario.toLowerCase();
    const userNameTaken = db.participants.some(p => p.usuario?.trim().toLowerCase() === normUsuario);
    if (userNameTaken) {
      res.status(422).json({
        success: false,
        error: 'El nombre de usuario ya está registrado por otro participante.'
      });
      return;
    }
  }

  if (!finalContrasena) {
    // Use last 4+ digits of phone number or a default
    const digits = telefono.trim().replace(/\D/g, '');
    finalContrasena = digits.length >= 4 ? digits : 'moa1234';
  }

  // Sanitize predictions to filter out predictions for matches that have already started
  const submittedPredicciones = (predicciones || {}) as Record<string, Prediction>;
  const sanitizedPredicciones: Record<number, Prediction> = {};
  const now = new Date();
  const blockedList = db.blockedMatches || [];

  for (const [matchIdStr, pred] of Object.entries(submittedPredicciones)) {
    const matchId = Number(matchIdStr);
    if (!isNaN(matchId)) {
      const isStarted = isMatchStartedById(matchId, now);
      const isBlocked = blockedList.includes(matchId);
      if (!isStarted && !isBlocked) {
        sanitizedPredicciones[matchId] = pred;
      } else {
        console.log(`Prevented retroactive prediction for started/blocked match ${matchId}`);
      }
    }
  }

  // Create new participant
  const newParticipant: Participant = {
    id: `p_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    nombre: nombre.trim(),
    correo: normCorreo,
    telefono: telefono.trim(),
    usuario: finalUsuario,
    contrasena: finalContrasena,
    predicciones: sanitizedPredicciones,
    fechaRegistro: now.toISOString()
  };

  db.participants.push(newParticipant);
  writeDb(db);

  res.json({
    success: true,
    participant: {
      ...newParticipant,
      puntos: calculateTotalPoints(newParticipant.predicciones, db.results)
    }
  });
});

// API: Login user with credentials
app.post('/api/login-user', (req, res) => {
  const { usuario, contrasena } = req.body;

  if (!usuario || !contrasena) {
    res.status(400).json({ success: false, error: 'Usuario y contraseña son obligatorios.' });
    return;
  }

  const db = readDb();
  const normUsuario = usuario.trim().toLowerCase();
  const cleanPhone = normUsuario.replace(/\D/g, '');
  
  const participant = db.participants.find(p => {
    const matchUser = p.usuario?.trim().toLowerCase() === normUsuario;
    const matchEmail = p.correo.trim().toLowerCase() === normUsuario;
    const matchPhone = cleanPhone && p.telefono.trim().replace(/\D/g, '') === cleanPhone;
    return matchUser || matchEmail || matchPhone;
  });

  if (!participant) {
    res.status(404).json({ success: false, error: 'Usuario no encontrado o no registrado.' });
    return;
  }

  if (participant.contrasena !== contrasena.trim()) {
    res.status(401).json({ success: false, error: 'Contraseña incorrecta para el usuario.' });
    return;
  }

  res.json({
    success: true,
    participant: {
      ...participant,
      puntos: calculateTotalPoints(participant.predicciones, db.results)
    }
  });
});

// API: Update incrementally match-by-match predictions of a user
app.post('/api/update-predictions', (req, res) => {
  const { userId, contrasena, predicciones } = req.body;

  if (!userId || !contrasena || !predicciones) {
    res.status(400).json({ success: false, error: 'Datos incompletos para actualizar.' });
    return;
  }

  const db = readDb();
  const participant = db.participants.find(p => p.id === userId);

  if (!participant) {
    res.status(404).json({ success: false, error: 'Participante no encontrado.' });
    return;
  }

  if (participant.contrasena !== contrasena.trim()) {
    res.status(401).json({ success: false, error: 'Acceso no autorizado. Contraseña incorrecta.' });
    return;
  }

  // Update only predictions that are NOT started and NOT blocked
  const submitted = predicciones as Record<string, Prediction>;
  const now = new Date();
  const blockedList = db.blockedMatches || [];

  for (const [matchIdStr, pred] of Object.entries(submitted)) {
    const matchId = Number(matchIdStr);
    if (!isNaN(matchId)) {
      const isStarted = isMatchStartedById(matchId, now);
      const isBlocked = blockedList.includes(matchId);
      if (!isStarted && !isBlocked) {
        participant.predicciones[matchId] = pred;
      }
    }
  }

  writeDb(db);

  res.json({
    success: true,
    participant: {
      ...participant,
      puntos: calculateTotalPoints(participant.predicciones, db.results)
    }
  });
});

// API: Save Blocked Matches (Administrator only)
app.post('/api/save-blocked-matches', (req, res) => {
  const { clave, blockedMatches } = req.body;

  if (clave !== '12345') {
    res.status(401).json({ success: false, error: 'Acceso denegado. Clave incorrecta.' });
    return;
  }

  const db = readDb();
  db.blockedMatches = blockedMatches || [];
  
  writeDb(db);

  res.json({
    success: true,
    blockedMatches: db.blockedMatches
  });
});

// API: Save Match Results (Administrator only - password protected: 12345)
app.post('/api/results', (req, res) => {
  const { results, clave } = req.body;

  if (clave !== '12345') {
    res.status(401).json({ success: false, error: 'Acceso denegado. Clave de administrador incorrecta.' });
    return;
  }

  if (!results) {
    res.status(400).json({ success: false, error: 'No se enviaron resultados de partidos.' });
    return;
  }

  const db = readDb();
  
  // Merge or replace results
  db.results = {
    ...db.results,
    ...results
  };

  writeDb(db);

  res.json({
    success: true,
    participants: db.participants,
    results: db.results
  });
});

// API: Full Reset (Administrator only - password protected)
app.post('/api/delete-participant', (req, res) => {
  const { id, clave } = req.body;

  if (clave !== '12345') {
    res.status(401).json({ success: false, error: 'Acceso denegado. Clave de administrador incorrecta.' });
    return;
  }

  if (!id) {
    res.status(400).json({ success: false, error: 'No se especificó el ID del participante.' });
    return;
  }

  const db = readDb();
  const initialCount = db.participants.length;
  db.participants = db.participants.filter(p => p.id !== id);

  if (db.participants.length === initialCount) {
    res.status(404).json({ success: false, error: 'Participante no encontrado.' });
    return;
  }

  writeDb(db);

  res.json({
    success: true,
    participants: db.participants,
    results: db.results
  });
});

app.post('/api/reset', (req, res) => {
  const { clave } = req.body;

  if (clave !== '12345') {
    res.status(401).json({ success: false, error: 'Acceso denegado.' });
    return;
  }

  const freshDb: DatabaseState = {
    participants: [],
    results: {}
  };

  writeDb(freshDb);
  res.json({ success: true, participants: [], results: {} });
});

async function startServer() {
  // Vite dev mode vs production routing
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    // Serve index.html as fallback for SPA
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT} to serve prediction pool`);
  });
}

startServer();

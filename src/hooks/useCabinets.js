/**
 * Fichier des cabinets à démarcher, persisté à part dans localStorage
 * (les prospects et paiements ne sont pas touchés).
 * Au premier lancement, les 30 cabinets de départ autour de Nice sont chargés.
 */
import { useCallback, useEffect, useState } from 'react';
import { newCabinet, seedCabinets } from '../utils/cabinets';

const STORAGE_KEY = 'baptiste:cabinets:v1';

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (Array.isArray(saved.list)) return saved.list.map((c) => newCabinet(c));
    }
  } catch {
    // Stockage illisible : on repart de la liste de départ
  }
  return seedCabinets();
}

export function useCabinets() {
  const [cabinets, setCabinets] = useState(load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, list: cabinets }));
    } catch {
      // Stockage plein ou indisponible : les données restent en mémoire
    }
  }, [cabinets]);

  const saveCabinet = useCallback((c) => {
    setCabinets((list) => (list.some((x) => x.id === c.id) ? list.map((x) => (x.id === c.id ? c : x)) : [...list, c]));
  }, []);

  const deleteCabinet = useCallback((id) => setCabinets((list) => list.filter((x) => x.id !== id)), []);

  return { cabinets, saveCabinet, deleteCabinet };
}

// Schedule rules copied from Obras.jsx for the server pilot; keep parity when changing scheduling.
export const CHILEAN_HOLIDAYS = [
    '2027-01-01', '2027-03-26', '2027-03-27', '2027-05-01', '2027-05-21', '2027-06-21', '2027-06-28', '2027-07-16', '2027-08-15', '2027-09-17', '2027-09-18', '2027-09-19', '2027-10-11', '2027-10-31', '2027-11-01', '2027-12-08', '2027-12-25',
    '2026-01-01', '2026-04-03', '2026-04-04', '2026-05-01', '2026-05-21', '2026-06-07', '2026-06-29', '2026-07-16', '2026-08-15', '2026-09-18', '2026-09-19', '2026-10-12', '2026-10-31', '2026-11-01', '2026-12-08', '2026-12-25',
    '2025-01-01', '2025-04-18', '2025-04-19', '2025-05-01', '2025-05-21', '2025-06-20', '2025-06-29', '2025-07-16', '2025-08-15', '2025-09-18', '2025-09-19', '2025-10-12', '2025-10-31', '2025-11-01', '2025-12-08', '2025-12-25',
    '2024-01-01', '2024-03-29', '2024-03-30', '2024-05-01', '2024-05-21', '2024-06-20', '2024-06-29', '2024-07-16', '2024-08-15', '2024-09-18', '2024-09-19', '2024-09-20', '2024-10-12', '2024-10-31', '2024-11-01', '2024-12-08', '2024-12-25'
  ];
export const countChileanBusinessDays = (startStr, endStr) => {
    if (!startStr || !endStr) return 0;
    const start = new Date(startStr + 'T00:00:00');
    const end = new Date(endStr + 'T00:00:00');
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start > end) return 0;

    let count = 0;
    const cur = new Date(start);
    while (cur <= end) {
      const dayOfWeek = cur.getDay(); // 0 = Sunday, 6 = Saturday
      const dateStr = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isHoliday = CHILEAN_HOLIDAYS.includes(dateStr);

      if (!isWeekend && !isHoliday) {
        count++;
      }
      cur.setDate(cur.getDate() + 1);
    }
    return Math.max(1, count);
  };
export const addChileanBusinessDays = (startStr, workingDays) => {
    if (!startStr) return '';
    const daysToAdd = Math.max(1, Math.round(workingDays));
    let cur = new Date(startStr + 'T00:00:00');
    if (isNaN(cur.getTime())) return startStr;

    let added = 0;
    while (added < daysToAdd) {
      const dayOfWeek = cur.getDay(); // 0 = Sun, 6 = Sat
      const dateStr = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isHoliday = CHILEAN_HOLIDAYS.includes(dateStr);

      if (!isWeekend && !isHoliday) {
        added++;
      }
      if (added < daysToAdd) {
        cur.setDate(cur.getDate() + 1);
      }
    }
    return cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
  };
export const subtractChileanBusinessDays = (endStr, workingDays) => {
    if (!endStr) return '';
    const daysToSubtract = Math.max(1, Math.round(workingDays));
    let cur = new Date(endStr + 'T00:00:00');
    if (isNaN(cur.getTime())) return endStr;

    let subtracted = 0;
    while (subtracted < daysToSubtract) {
      const dayOfWeek = cur.getDay();
      const dateStr = cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      const isHoliday = CHILEAN_HOLIDAYS.includes(dateStr);

      if (!isWeekend && !isHoliday) {
        subtracted++;
      }
      if (subtracted < daysToSubtract) {
        cur.setDate(cur.getDate() - 1);
      }
    }
    return cur.getFullYear() + '-' + String(cur.getMonth() + 1).padStart(2, '0') + '-' + String(cur.getDate()).padStart(2, '0');
  };
export function scheduledStart(partidaObj, partidasList, fInicioObraDefault) {
 const pKeyFallback = partidaObj.fecha_inicio || fInicioObraDefault;
    // 1. Evaluar dependencias y cascada en partidasList
    if (partidasList && partidasList.length > 0) {
      const pKey = String(partidaObj.partida || partidaObj.id || '').trim();

      const initialItems = partidasList.map(p => {
        const isGroup = p.unidad === 'TITULO' || p.unidad === 'GRUPO' || p.es_titulo;
        const cant = parseFloat(p.cantidad) || 0;
        const rend = parseFloat(p.rendimiento_meta || p.rendimiento) || 10;
        const duracionDias = isGroup ? 0 : Math.max(1, parseInt(p.duracion_programada, 10) || Math.ceil(cant / rend));
        const fechaInicio = p.fecha_inicio ? String(p.fecha_inicio).split('T')[0] : fInicioObraDefault;
        const fechaTermino = isGroup ? '' : addChileanBusinessDays(fechaInicio, duracionDias);
        return { ...p, isGroup, cant, rend, duracionDias, fechaInicio, fechaTermino };
      });

      const itemsMap = new Map();
      initialItems.forEach(item => {
        itemsMap.set(String(item.partida || item.id).trim(), { ...item });
      });

      for (let pass = 0; pass < 5; pass++) {
        initialItems.forEach(item => {
          if (item.isGroup) return;
          const curr = itemsMap.get(String(item.partida || item.id).trim());
          if (!curr || !curr.predecesora) return;

          const pred = itemsMap.get(String(curr.predecesora).trim());
          if (!pred) return;

          const relType = curr.tipo_relacion || 'FS';
          const lag = parseInt(curr.desfase_dias || 0, 10) || 0;

          let calcStart = curr.fechaInicio;

          if (relType === 'FS') {
            const predEnd = pred.fechaTermino || pred.fechaInicio;
            const nextBus = addChileanBusinessDays(predEnd, 2);
            calcStart = lag !== 0 ? (lag > 0 ? addChileanBusinessDays(nextBus, lag + 1) : subtractChileanBusinessDays(nextBus, Math.abs(lag) + 1)) : nextBus;
          } else if (relType === 'SS') {
            const predStart = pred.fechaInicio;
            calcStart = lag !== 0 ? (lag > 0 ? addChileanBusinessDays(predStart, lag + 1) : subtractChileanBusinessDays(predStart, Math.abs(lag) + 1)) : predStart;
          } else if (relType === 'FF') {
            const predEnd = pred.fechaTermino;
            const calcEnd = lag !== 0 ? (lag > 0 ? addChileanBusinessDays(predEnd, lag + 1) : subtractChileanBusinessDays(predEnd, Math.abs(lag) + 1)) : predEnd;
            calcStart = subtractChileanBusinessDays(calcEnd, curr.duracionDias);
          } else if (relType === 'SF') {
            const predStart = pred.fechaInicio;
            const calcEnd = lag !== 0 ? (lag > 0 ? addChileanBusinessDays(predStart, lag + 1) : subtractChileanBusinessDays(predStart, Math.abs(lag) + 1)) : predStart;
            calcStart = subtractChileanBusinessDays(calcEnd, curr.duracionDias);
          }

          if (calcStart) {
            curr.fechaInicio = calcStart;
            curr.fechaTermino = addChileanBusinessDays(calcStart, curr.duracionDias);
          }
        });
      }

      const matchedTarget = itemsMap.get(pKey);
      if (matchedTarget && matchedTarget.fechaInicio) {
        return matchedTarget.fechaInicio;
      }
    }


 return pKeyFallback;
}
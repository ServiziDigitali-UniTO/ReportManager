import { ValidationShiftPayload, StudentAttendanceItem } from '../types';
import { formatDateItalian } from './dateUtils';

// Helper to safely encode string to base64 (supporting UTF-8)
export function utf8ToBase64(str: string): string {
  try {
    return btoa(
      encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) =>
        String.fromCharCode(parseInt(p1, 16))
      )
    );
  } catch {
    return btoa(str);
  }
}

// Helper to safely decode base64 to string (supporting UTF-8)
export function base64ToUtf8(str: string): string {
  try {
    return decodeURIComponent(
      Array.prototype.map
        .call(atob(str), (c: string) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
  } catch {
    return atob(str);
  }
}

// Encode payload compactly for QR code URL
export function encodeShiftPayload(
  payload: ValidationShiftPayload,
  density: 'simple' | 'detailed' = 'simple'
): string {
  if (density === 'simple') {
    // Ultra-compact pipe / param representation (huge pixels, minimal size)
    const studentsStr = payload.students
      .map((st) => `${st.name.trim()}${st.matricola && st.matricola !== '-' ? '*' + st.matricola.trim() : ''}`)
      .join(',');

    const params = new URLSearchParams();
    params.set('d', payload.date);
    params.set('r', payload.resource);
    if (payload.timeSlot) params.set('t', payload.timeSlot);
    if (payload.recipientEmail && payload.recipientEmail !== 'tirocini.dsv@unito.it') {
      params.set('e', payload.recipientEmail);
    }
    params.set('s', studentsStr);
    return params.toString();
  }

  // Detailed mode
  const compact = {
    d: payload.date,
    r: payload.resource,
    t: payload.timeSlot,
    e: payload.recipientEmail,
    y: payload.academicYear || '',
    s: payload.students.map((st) => ({
      i: st.id || '',
      n: st.name,
      m: st.matricola,
      b: st.bookingCode || '',
      e: st.email || '',
    })),
  };

  const json = JSON.stringify(compact);
  return utf8ToBase64(json);
}

// Decode payload from URL fragment
export function decodeShiftPayload(encoded: string): ValidationShiftPayload | null {
  try {
    const raw = decodeURIComponent(encoded.trim());

    // 1. Check if it is the ultra-compact query parameter format (d=...&s=...)
    if ((raw.includes('d=') || raw.includes('date=')) && raw.includes('s=')) {
      const queryStr = raw.includes('?') ? raw.split('?')[1] : raw;
      const params = new URLSearchParams(queryStr);
      const d = params.get('d') || params.get('date') || '';
      const r = params.get('r') || params.get('resource') || 'Tirocinio';
      const t = params.get('t') || params.get('time') || '';
      const e = params.get('e') || 'tirocini.dsv@unito.it';
      const sRaw = params.get('s') || '';

      const students = sRaw
        .split(',')
        .filter(Boolean)
        .map((item, idx) => {
          const parts = item.split('*');
          const name = parts[0]?.trim() || `Studente ${idx + 1}`;
          const matricola = parts[1]?.trim() || '-';
          return {
            id: `st-${idx}-${matricola}`,
            name,
            matricola,
            bookingCode: '',
            email: '',
          };
        });

      return {
        date: d,
        resource: r,
        timeSlot: t,
        recipientEmail: e,
        students,
      };
    }

    // 2. Fallback to base64 JSON payload
    let jsonStr = '';
    try {
      jsonStr = base64ToUtf8(raw);
    } catch {
      jsonStr = raw;
    }
    const data = JSON.parse(jsonStr);

    if (!data || !data.d || !data.r || !Array.isArray(data.s)) {
      return null;
    }

    return {
      date: data.d,
      resource: data.r,
      timeSlot: data.t || '',
      recipientEmail: data.e || 'tirocini.dsv@unito.it',
      academicYear: data.y || '',
      students: data.s.map((st: any) => ({
        id: st.i || Math.random().toString(36).substring(2, 9),
        name: st.n || 'Studente',
        matricola: st.m || '-',
        bookingCode: st.b || '',
        email: st.e || '',
      })),
    };
  } catch (err) {
    console.error('Error decoding shift payload:', err);
    return null;
  }
}

// Generate the complete URL to encode in the QR Code
export function generateValidationUrl(
  payload: ValidationShiftPayload,
  density: 'simple' | 'detailed' = 'simple'
): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';

  if (density === 'simple') {
    const query = encodeShiftPayload(payload, 'simple');
    return `${origin}${pathname}#appello?${query}`;
  }

  const encoded = encodeShiftPayload(payload, 'detailed');
  return `${origin}${pathname}#appello?data=${encodeURIComponent(encoded)}`;
}

// Generate an integrity security token
export function generateVerificationHash(
  payload: ValidationShiftPayload,
  attendance: StudentAttendanceItem[]
): string {
  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const lateCount = attendance.filter((a) => a.status === 'late').length;
  const absentCount = attendance.filter((a) => a.status === 'absent').length;

  const raw = `${payload.date}|${payload.resource}|${payload.timeSlot}|P:${presentCount}|L:${lateCount}|A:${absentCount}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash << 5) - hash + raw.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).toUpperCase().padStart(6, '0').slice(-6);
  const dateCompact = payload.date.replace(/-/g, '').slice(2);
  return `VAL-${hex}-${dateCompact}`;
}

// Build email body and mailto link
export function generateAttendanceReport(
  payload: ValidationShiftPayload,
  attendance: StudentAttendanceItem[],
  tutorName: string,
  tutorNotes: string
): { subject: string; body: string; mailtoUrl: string; hash: string } {
  const formattedDate = formatDateItalian(payload.date);
  const now = new Date();
  const timestampStr = `${now.toLocaleDateString('it-IT')} ore ${now.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })}`;

  const presentList = attendance.filter((a) => a.status === 'present');
  const lateList = attendance.filter((a) => a.status === 'late');
  const absentList = attendance.filter((a) => a.status === 'absent');
  const hash = generateVerificationHash(payload, attendance);

  const subject = `[CONVALIDA PRESENZE] ${payload.resource} - ${formattedDate} (${payload.timeSlot || 'Turno'})`;

  let body = `CONVALIDA PRESENZE TIROCINIO PRATICO-APPLICATIVO\n`;
  body += `==================================================\n`;
  body += `Reparto / Risorsa: ${payload.resource}\n`;
  body += `Data Turno:        ${formattedDate} (${payload.date})\n`;
  if (payload.timeSlot) {
    body += `Fascia Oraria:     ${payload.timeSlot}\n`;
  }
  if (payload.academicYear) {
    body += `Anno Accademico:   ${payload.academicYear}\n`;
  }
  body += `Tutor Responsabile:${tutorName ? ' ' + tutorName : ' (Docente / Tutor di Turno)'}\n`;
  body += `Data/Ora Convalida:${timestampStr}\n`;
  body += `\n`;
  body += `RIEPILOGO PRESENZE:\n`;
  body += `* Presenti Regolari: ${presentList.length}\n`;
  body += `* In Ritardo / Parz: ${lateList.length}\n`;
  body += `* Assenti (No-Show): ${absentList.length}\n`;
  body += `* Totale Iscritti:   ${attendance.length}\n`;
  body += `==================================================\n\n`;

  body += `DETTAGLIO STUDENTI:\n\n`;

  if (presentList.length > 0) {
    body += `[PRESENTI REGOLARI - ${presentList.length}]\n`;
    presentList.forEach((st, idx) => {
      body += `${idx + 1}. [V] ${st.name.toUpperCase()} (Matr: ${st.matricola || 'N/D'}`;
      if (st.bookingCode) body += ` - Cod: ${st.bookingCode}`;
      body += `) - Convalidato orario completo`;
      if (st.isManualIntegration) {
        body += ` [INTEGRAZIONE FUORI ELENCO - IN ORARIO]`;
      }
      body += `\n`;
      if (st.note) body += `    Nota: ${st.note}\n`;
    });
    body += `\n`;
  }

  if (lateList.length > 0) {
    body += `[IN RITARDO / INGRESSO POSTICIPATO - ${lateList.length}]\n`;
    lateList.forEach((st, idx) => {
      body += `${idx + 1}. [!] ${st.name.toUpperCase()} (Matr: ${st.matricola || 'N/D'}`;
      if (st.bookingCode) body += ` - Cod: ${st.bookingCode}`;
      const delay = st.delayMinutes ? `+${st.delayMinutes} min` : 'Orario posticipato';
      body += `) - RITARDO: ${delay}`;
      if (st.isManualIntegration) {
        body += ` [INTEGRAZIONE RITARDATARIO FUORI ELENCO]`;
      }
      body += `\n`;
      if (st.note) body += `    Annotazione ingresso: ${st.note}\n`;
    });
    body += `\n`;
  }

  if (absentList.length > 0) {
    body += `[ASSENTI / NON PRESENTATI - ${absentList.length}]\n`;
    absentList.forEach((st, idx) => {
      body += `${idx + 1}. [X] ${st.name.toUpperCase()} (Matr: ${st.matricola || 'N/D'}`;
      if (st.bookingCode) body += ` - Cod: ${st.bookingCode}`;
      body += `) - ASSENTE INGIUSTIFICATO\n`;
      if (st.note) body += `    Nota: ${st.note}\n`;
    });
    body += `\n`;
  }

  if (tutorNotes && tutorNotes.trim().length > 0) {
    body += `NOTE E ANNOTAZIONI DEL TUTOR:\n${tutorNotes.trim()}\n\n`;
  }

  body += `==================================================\n`;
  body += `SIGILLO DI SICUREZZA: ${hash}\n`;
  body += `Generato tramite Report Manager - Convalida Digitale Presenze\n`;
  body += `Inviato dal dispositivo mobile del Tutor in reparto.`;

  const recipient = payload.recipientEmail || 'tirocini.dsv@unito.it';
  const mailtoUrl = `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(body)}`;

  return { subject, body, mailtoUrl, hash };
}

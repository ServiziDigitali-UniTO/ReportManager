import React, { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Clock,
  UserPlus,
  Send,
  Check,
  X,
  MessageSquare,
  Calendar,
  Building2,
  Copy,
  Mail,
} from 'lucide-react';
import {
  ValidationShiftPayload,
  StudentAttendanceItem,
  AttendanceStatus,
} from '../types';
import { formatDateItalian, formatDayNameItalian } from '../utils/dateUtils';
import { generateAttendanceReport, generateVerificationHash } from '../utils/qrAttendance';

interface AttendanceValidatorModalProps {
  payload: ValidationShiftPayload;
  isOpen: boolean;
  onClose: () => void;
  defaultTutorName?: string;
  isStandalone?: boolean;
}

export const AttendanceValidatorModal: React.FC<AttendanceValidatorModalProps> = ({
  payload,
  isOpen,
  onClose,
  defaultTutorName = '',
  isStandalone = false,
}) => {
  if (!isOpen) return null;

  // Attendance state initialized from shift payload
  const [attendance, setAttendance] = useState<StudentAttendanceItem[]>(() => {
    return payload.students.map((st, idx) => ({
      id: st.id || `st-${idx}`,
      name: st.name,
      matricola: st.matricola || '-',
      bookingCode: st.bookingCode || '',
      email: st.email || '',
      status: 'present',
      delayMinutes: 0,
      note: '',
      isManualIntegration: false,
    }));
  });

  const [tutorName, setTutorName] = useState<string>(defaultTutorName);
  const [tutorNotes, setTutorNotes] = useState<string>('');

  // Modal to add student outside roster
  const [isAddLatecomerOpen, setIsAddLatecomerOpen] = useState<boolean>(false);
  const [newStudentName, setNewStudentName] = useState<string>('');
  const [newStudentMatricola, setNewStudentMatricola] = useState<string>('');
  const [newStudentDelay, setNewStudentDelay] = useState<number>(0);
  const [newStudentNote, setNewStudentNote] = useState<string>('');

  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [emailSentAlert, setEmailSentAlert] = useState<boolean>(false);

  // Status counters
  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const lateCount = attendance.filter((a) => a.status === 'late').length;
  const absentCount = attendance.filter((a) => a.status === 'absent').length;

  const handleStatusChange = (id: string, newStatus: AttendanceStatus) => {
    setAttendance((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          return {
            ...item,
            status: newStatus,
            delayMinutes: newStatus === 'late' ? item.delayMinutes || 15 : 0,
          };
        }
        return item;
      })
    );
  };

  const handleDelayChange = (id: string, minutes: number) => {
    setAttendance((prev) =>
      prev.map((item) => (item.id === id ? { ...item, delayMinutes: Math.max(0, minutes) } : item))
    );
  };

  const handleNoteChange = (id: string, note: string) => {
    setAttendance((prev) => prev.map((item) => (item.id === id ? { ...item, note } : item)));
  };

  const handleMarkAllPresent = () => {
    setAttendance((prev) =>
      prev.map((item) => ({ ...item, status: 'present', delayMinutes: 0 }))
    );
  };

  // Add student out of list
  const handleAddLatecomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStudentName.trim()) return;

    const isLate = newStudentDelay > 0;
    const newItem: StudentAttendanceItem = {
      id: `latecomer-${Date.now()}`,
      name: newStudentName.trim().toUpperCase(),
      matricola: newStudentMatricola.trim() || '-',
      status: isLate ? 'late' : 'present',
      delayMinutes: newStudentDelay,
      note: newStudentNote.trim() || (isLate ? 'Ingresso posticipato' : 'Integrazione in orario'),
      isManualIntegration: true,
    };

    setAttendance((prev) => [...prev, newItem]);
    setNewStudentName('');
    setNewStudentMatricola('');
    setNewStudentDelay(0);
    setNewStudentNote('');
    setIsAddLatecomerOpen(false);
  };

  // Remove student
  const handleRemoveStudent = (id: string) => {
    setAttendance((prev) => prev.filter((item) => item.id !== id));
  };

  // Generate Email report & trigger mail client
  const handleSendEmailReport = () => {
    const report = generateAttendanceReport(payload, attendance, tutorName, tutorNotes);
    window.location.href = report.mailtoUrl;
    setEmailSentAlert(true);
    setTimeout(() => setEmailSentAlert(false), 5000);
  };

  // Copy plain text summary to clipboard
  const handleCopySummary = () => {
    const report = generateAttendanceReport(payload, attendance, tutorName, tutorNotes);
    navigator.clipboard.writeText(report.body);
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className={
        isStandalone
          ? 'min-h-screen bg-[#F7F9F8] dark:bg-stone-950 text-stone-900 dark:text-stone-100 flex flex-col items-center justify-start p-3 sm:p-6 font-sans'
          : 'fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 font-sans'
      }
    >
      <div
        className={
          isStandalone
            ? 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-4xl w-full shadow-xl overflow-hidden flex flex-col my-auto'
            : 'bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden transition-all animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[92vh]'
        }
      >
        {/* Top Header */}
        <div className="bg-[#2C4437] text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-emerald-300" />
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-200 block">
                DSV UniTO &bull; Appello Tutor
              </span>
              <h2 className="text-base sm:text-lg font-extrabold text-white leading-tight">
                Convalida Presenze
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Chiudi"
            title="Chiudi"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shift Details Banner */}
        <div className="bg-stone-50 dark:bg-stone-850 p-4 border-b border-stone-200 dark:border-stone-800 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#3E5C4B] dark:text-[#A3C2B0]" />
              <h3 className="font-extrabold text-stone-900 dark:text-white text-sm sm:text-base">
                {payload.resource}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600 dark:text-stone-400">
              <span className="flex items-center gap-1 font-semibold text-stone-800 dark:text-stone-200">
                <Calendar className="w-3.5 h-3.5 text-stone-400" />
                {formatDayNameItalian(payload.date)} {formatDateItalian(payload.date)}
              </span>
              {payload.timeSlot && (
                <span className="flex items-center gap-1 font-mono font-medium">
                  <Clock className="w-3.5 h-3.5 text-stone-400" />
                  {payload.timeSlot}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleMarkAllPresent}
              className="px-3 py-1.5 text-xs font-bold text-[#2C4437] dark:text-emerald-300 bg-[#E8EFEA] dark:bg-emerald-950/60 hover:bg-[#d5e4db] rounded-xl border border-[#C5D6CC] transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Tutti Presenti</span>
            </button>
            <button
              type="button"
              onClick={() => setIsAddLatecomerOpen(true)}
              className="px-3 py-1.5 text-xs font-bold text-stone-700 dark:text-stone-300 bg-white dark:bg-stone-800 hover:bg-stone-100 dark:hover:bg-stone-700/60 rounded-xl border border-stone-300 dark:border-stone-700 transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#3E5C4B]" />
              <span>Aggiungi Fuori Elenco</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Email Sent Confirmation Alert */}
          {emailSentAlert && (
            <div className="p-4 rounded-2xl border text-xs bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Client email aperto con il resoconto completo precompilato per <strong>{payload.recipientEmail || 'tirocini.dsv@unito.it'}</strong>.
              </span>
            </div>
          )}

          {/* Quick Counter Pills */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 rounded-2xl p-3 text-center">
              <span className="text-[10px] uppercase font-bold text-emerald-800 dark:text-emerald-300 block">
                Presenti
              </span>
              <span className="text-xl font-black text-emerald-700 dark:text-emerald-400">
                {presentCount}
              </span>
            </div>

            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-2xl p-3 text-center">
              <span className="text-[10px] uppercase font-bold text-amber-800 dark:text-amber-300 block">
                In Ritardo
              </span>
              <span className="text-xl font-black text-amber-700 dark:text-amber-400">
                {lateCount}
              </span>
            </div>

            <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 rounded-2xl p-3 text-center">
              <span className="text-[10px] uppercase font-bold text-rose-800 dark:text-rose-300 block">
                Assenti
              </span>
              <span className="text-xl font-black text-rose-700 dark:text-rose-400">
                {absentCount}
              </span>
            </div>
          </div>

          {/* Student Roster List */}
          <div className="space-y-3">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-stone-700 dark:text-stone-300">
              Elenco Tirocinanti ({attendance.length})
            </h4>

            <div className="space-y-2.5">
              {attendance.map((st, index) => (
                <div
                  key={st.id}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    st.status === 'present'
                      ? 'bg-white dark:bg-stone-900 border-stone-200 dark:border-stone-800'
                      : st.status === 'late'
                      ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-300/80 dark:border-amber-800/80'
                      : 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/60 opacity-80'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 text-xs font-mono font-bold flex items-center justify-center shrink-0">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-stone-900 dark:text-white uppercase text-xs sm:text-sm truncate">
                            {st.name}
                          </span>
                          {st.isManualIntegration && (
                            <span className="px-1.5 py-0.2 text-[9px] font-bold uppercase rounded bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200">
                              Fuori Elenco
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-[11px] text-stone-500 font-mono mt-0.5">
                          <span>Matr: <strong>{st.matricola}</strong></span>
                          {st.bookingCode && <span>Cod: {st.bookingCode}</span>}
                        </div>
                      </div>
                    </div>

                    {/* Status Toggle Buttons */}
                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStatusChange(st.id, 'present')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                          st.status === 'present'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                        }`}
                        title="Segna presente in orario"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Presente</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStatusChange(st.id, 'late')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                          st.status === 'late'
                            ? 'bg-amber-500 text-white shadow-xs'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                        }`}
                        title="Segna con ritardo / orario parziale"
                      >
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Ritardo</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStatusChange(st.id, 'absent')}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer ${
                          st.status === 'absent'
                            ? 'bg-rose-600 text-white shadow-xs'
                            : 'bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-400 hover:bg-stone-200'
                        }`}
                        title="Segna assente non presentato"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Assente</span>
                      </button>

                      {st.isManualIntegration && (
                        <button
                          type="button"
                          onClick={() => handleRemoveStudent(st.id)}
                          className="p-1.5 text-stone-400 hover:text-rose-600 transition-colors ml-1"
                          title="Rimuovi studente aggiunto"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Delay or Note Controls if applicable */}
                  {(st.status === 'late' || st.note) && (
                    <div className="mt-3 pt-2.5 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center gap-3 text-xs">
                      {st.status === 'late' && (
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span className="font-semibold text-stone-700 dark:text-stone-300">
                            Minuti di ritardo:
                          </span>
                          <input
                            type="number"
                            min={5}
                            max={240}
                            step={5}
                            value={st.delayMinutes || 15}
                            onChange={(e) =>
                              handleDelayChange(st.id, parseInt(e.target.value) || 0)
                            }
                            className="w-16 px-2 py-0.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-center font-mono font-bold"
                          />
                        </div>
                      )}

                      <div className="flex-1 min-w-[200px] flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-stone-400" />
                        <input
                          type="text"
                          value={st.note || ''}
                          onChange={(e) => handleNoteChange(st.id, e.target.value)}
                          placeholder="Nota per lo studente (es. ingresso ore 14:30)..."
                          className="flex-1 px-2.5 py-0.5 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-lg text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Optional Tutor Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-stone-50 dark:bg-stone-850 p-4 rounded-2xl border border-stone-200 dark:border-stone-800">
            <div>
              <label
                htmlFor="tutor-name-input"
                className="block text-xs font-bold text-stone-800 dark:text-stone-200 uppercase tracking-wider mb-1"
              >
                Nominativo del Tutor / Docente di Turno
              </label>
              <input
                id="tutor-name-input"
                type="text"
                value={tutorName}
                onChange={(e) => setTutorName(e.target.value)}
                placeholder="Es. Prof. Mario Rossi / Dott.ssa Laura Bianchi"
                className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-medium"
              />
            </div>

            <div>
              <label
                htmlFor="tutor-notes-input"
                className="block text-xs font-bold text-stone-800 dark:text-stone-200 uppercase tracking-wider mb-1"
              >
                Note Generali del Turno
              </label>
              <input
                id="tutor-notes-input"
                type="text"
                value={tutorNotes}
                onChange={(e) => setTutorNotes(e.target.value)}
                placeholder="Es. Attività di reparto eseguita regolarmente..."
                className="w-full px-3 py-2 bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-medium"
              />
            </div>
          </div>
        </div>

        {/* Modal Footer Actions */}
        <div className="bg-stone-50 dark:bg-stone-850 p-4 border-t border-stone-200 dark:border-stone-800 shrink-0 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySummary}
              className="px-3 py-2 bg-white dark:bg-stone-800 hover:bg-stone-100 text-stone-700 dark:text-stone-300 text-xs font-bold rounded-xl border border-stone-300 dark:border-stone-700 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              {copiedSummary ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copiato!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copia Riepilogo</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2.5 text-xs font-bold text-stone-600 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-800 rounded-xl transition-colors cursor-pointer"
            >
              {isStandalone ? 'Termina Sessione' : 'Chiudi'}
            </button>

            {/* Direct Send Email Button */}
            <button
              type="button"
              onClick={handleSendEmailReport}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#2C4437] hover:bg-[#203228] text-white text-xs font-bold rounded-xl shadow-md transition-all active:scale-98 cursor-pointer"
            >
              <Mail className="w-4 h-4 text-emerald-300" />
              <span>Invia Resoconto Email ({payload.recipientEmail || 'tirocini.dsv@unito.it'})</span>
            </button>
          </div>
        </div>

        {/* Sub-modal: Aggiungi Studente Fuori Elenco */}
        {isAddLatecomerOpen && (
          <div className="fixed inset-0 z-60 bg-stone-950/60 backdrop-blur-2xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-stone-100 dark:border-stone-800 pb-3">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#3E5C4B]" />
                  <h4 className="font-extrabold text-sm text-stone-900 dark:text-white">
                    Aggiungi Tirocinante Fuori Elenco
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddLatecomerOpen(false)}
                  className="text-stone-400 hover:text-stone-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAddLatecomer} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 uppercase text-[10px] mb-1">
                    Cognome e Nome *
                  </label>
                  <input
                    type="text"
                    value={newStudentName}
                    onChange={(e) => setNewStudentName(e.target.value)}
                    placeholder="Es. BIANCHI GIULIA"
                    required
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-bold uppercase"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-stone-700 dark:text-stone-300 uppercase text-[10px] mb-1">
                      Matricola
                    </label>
                    <input
                      type="text"
                      value={newStudentMatricola}
                      onChange={(e) => setNewStudentMatricola(e.target.value)}
                      placeholder="Es. 954321"
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-stone-700 dark:text-stone-300 uppercase text-[10px] mb-1">
                      Minuti di Ritardo (0 se puntuale)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={300}
                      step={5}
                      value={newStudentDelay}
                      onChange={(e) => setNewStudentDelay(parseInt(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs font-mono font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 dark:text-stone-300 uppercase text-[10px] mb-1">
                    Motivazione / Nota
                  </label>
                  <input
                    type="text"
                    value={newStudentNote}
                    onChange={(e) => setNewStudentNote(e.target.value)}
                    placeholder="Es. Recupero turno concordato con tutor"
                    className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded-xl text-xs"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAddLatecomerOpen(false)}
                    className="px-3 py-1.5 text-stone-500 font-bold"
                  >
                    Annulla
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#2C4437] text-white font-bold rounded-xl text-xs shadow-xs"
                  >
                    Aggiungi al Registro
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

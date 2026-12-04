import React, { useEffect, useState, useMemo } from 'react';
import QRCode from 'qrcode';
import { ShieldCheck, Smartphone } from 'lucide-react';
import { ValidationShiftPayload } from '../types';
import { generateValidationUrl } from '../utils/qrAttendance';

interface AttendanceQrCodeProps {
  payload: ValidationShiftPayload;
  size?: number; // size in px, default 90
  density?: 'simple' | 'detailed';
  className?: string;
  showDetails?: boolean;
  onOpenValidator?: (payload: ValidationShiftPayload) => void;
}

export const AttendanceQrCode: React.FC<AttendanceQrCodeProps> = ({
  payload,
  size = 90,
  density = 'simple',
  className = '',
  showDetails = true,
  onOpenValidator,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const url = useMemo(() => {
    const d: 'simple' | 'detailed' = density === 'detailed' ? 'detailed' : 'simple';
    return generateValidationUrl(payload, d);
  }, [payload, density]);

  useEffect(() => {
    let isMounted = true;
    QRCode.toDataURL(url, {
      width: Math.max(size * 2, 220),
      margin: 2, // ISO quiet zone for instant camera detection
      errorCorrectionLevel: 'L', // 'L' Low produces cleanest, largest-dot mesh
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    })
      .then((res) => {
        if (isMounted) {
          setDataUrl(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Failed to generate QR code:', err);
          setError('Errore QR');
        }
      });

    return () => {
      isMounted = false;
    };
  }, [url, size]);

  return (
    <div
      className={`w-[145px] flex flex-col items-center justify-between bg-white border border-stone-300 rounded-xl p-2 shadow-2xs print:shadow-none print:border-stone-400 text-center ${className}`}
    >
      {/* Card Header */}
      <div className="w-full flex items-center justify-center gap-1 pb-1 text-[8.5px] font-black uppercase tracking-tight text-[#2C4437] print:text-black">
        <ShieldCheck className="w-3.5 h-3.5 text-[#2C4437] print:text-black shrink-0" />
        <span className="whitespace-nowrap">QR Appello Tutor</span>
      </div>

      {/* QR Code Image Container */}
      <div
        style={{ width: `${size}px`, height: `${size}px` }}
        className="bg-white flex items-center justify-center overflow-hidden rounded-lg border border-stone-200 print:border-none my-1 shrink-0"
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt="QR Code Appello Tutor"
            style={{ width: `${size}px`, height: `${size}px` }}
            className="object-contain block"
          />
        ) : error ? (
          <span className="text-[9px] text-rose-500 text-center px-1">{error}</span>
        ) : (
          <div className="w-4 h-4 border-2 border-[#3E5C4B] border-t-transparent rounded-full animate-spin" />
        )}
      </div>

      {/* Subtitle */}
      {showDetails && (
        <div className="w-full flex flex-col items-center justify-center">
          <span className="text-[8px] leading-tight text-stone-600 print:text-stone-800 font-medium px-0.5">
            Scansiona con fotocamera per appello rapido da smartphone
          </span>
        </div>
      )}

      {/* Screen-only interactive simulation button */}
      {onOpenValidator && (
        <div className="w-full mt-1.5 flex flex-col items-center justify-center print:hidden">
          <button
            type="button"
            onClick={() => onOpenValidator(payload)}
            className="w-full text-[9px] font-bold px-2 py-1 rounded-lg bg-[#E8EFEA] hover:bg-[#d5e4db] text-[#2C4437] border border-[#C5D6CC] transition-colors flex items-center justify-center gap-1 cursor-pointer shadow-2xs"
            title="Apri schermata appello del tutor su questo schermo"
          >
            <Smartphone className="w-2.5 h-2.5 text-[#3E5C4B]" />
            <span>Simula Appello</span>
          </button>
        </div>
      )}
    </div>
  );
};

import { useState, useEffect, useCallback } from 'react';
import QRCode from 'qrcode';
import { QrCode, RefreshCw, X, ShieldCheck, Copy, Check } from 'lucide-react';
import { attendanceApi } from '@/api';
import { MEAL_TYPES, MEAL_LABELS } from '@/utils';
import toast from 'react-hot-toast';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function MealPassModal({ isOpen, onClose }: Props) {
  const [mealType, setMealType] = useState<string>('LUNCH');
  const [tokenData, setTokenData] = useState<{
    token: string;
    expiresAt: string;
    rollNumber: string;
    hostelName: string;
    qrDataUrl: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number>(0);
  const [copied, setCopied] = useState(false);

  const fetchToken = useCallback(async (selectedMeal: string) => {
    setLoading(true);
    try {
      const res = await attendanceApi.getMealPassToken(selectedMeal);
      const data = res.data;
      const qrDataUrl = await QRCode.toDataURL(data.token, {
        width: 220,
        margin: 2,
        color: { dark: '#1e1b4b', light: '#ffffff' },
      });

      setTokenData({
        token: data.token,
        expiresAt: data.expiresAt,
        rollNumber: data.student.rollNumber,
        hostelName: data.student.hostelName,
        qrDataUrl,
      });

      const expiresMs = new Date(data.expiresAt).getTime();
      const diffSec = Math.max(0, Math.floor((expiresMs - Date.now()) / 1000));
      setTimeLeft(diffSec);
    } catch {
      toast.error('Failed to generate meal pass token');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchToken(mealType);
    }
  }, [isOpen, mealType, fetchToken]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft]);

  if (!isOpen) return null;

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleCopyToken = async () => {
    if (!tokenData?.token) return;
    try {
      await navigator.clipboard.writeText(tokenData.token);
      setCopied(true);
      toast.success('Pass token copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Clipboard copy unavailable');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="relative w-full max-w-sm rounded-2xl bg-card border border-border p-6 shadow-2xl text-card-foreground">
        <button
          onClick={onClose}
          aria-label="Close Digital Pass"
          className="absolute right-4 top-4 p-1.5 text-muted-foreground hover:text-foreground rounded-full hover:bg-accent transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
            <QrCode className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold">Digital Meal Pass</h3>
            <p className="text-xs text-muted-foreground">Show QR at Mess Entry Gate</p>
          </div>
        </div>

        <div className="mb-4">
          <label htmlFor="pass-meal-type" className="text-xs font-medium text-muted-foreground block mb-1">
            Select Meal
          </label>
          <select
            id="pass-meal-type"
            value={mealType}
            onChange={(e) => setMealType(e.target.value)}
            className="w-full h-9 rounded-lg border border-input bg-background px-3 text-sm"
          >
            {MEAL_TYPES.map((m) => (
              <option key={m} value={m}>
                {MEAL_LABELS[m]}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="h-64 flex items-center justify-center">
            <RefreshCw className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : tokenData ? (
          <div className="flex flex-col items-center">
            <div className="bg-white p-3 rounded-xl shadow-inner border border-gray-200 mb-3 flex flex-col items-center">
              <img
                src={tokenData.qrDataUrl}
                alt={`Meal Pass QR for ${tokenData.rollNumber}`}
                className="w-48 h-48 rounded"
              />
              <div className="mt-1 flex items-center gap-1 text-[10px] font-mono font-bold text-emerald-700">
                <ShieldCheck className="h-3 w-3" /> VERIFIED CRYPTOGRAPHIC PASS
              </div>
            </div>

            <div className="text-center w-full mb-3 space-y-1">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                {tokenData.hostelName}
              </p>
              <p className="text-lg font-mono font-bold text-foreground">
                Roll #: {tokenData.rollNumber}
              </p>
            </div>

            <div className="flex items-center justify-between w-full p-2.5 rounded-lg bg-accent/50 text-xs mb-3">
              <span className="text-muted-foreground">Pass Valid For:</span>
              <span className={`font-mono font-bold ${timeLeft < 60 ? 'text-red-500 animate-pulse' : 'text-emerald-500'}`}>
                {timeLeft > 0 ? formatTime(timeLeft) : 'Expired'}
              </span>
            </div>

            <div className="flex gap-2 w-full">
              <button
                type="button"
                onClick={handleCopyToken}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium border border-border rounded-xl hover:bg-accent transition-colors"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Token'}
              </button>
              <button
                type="button"
                onClick={() => fetchToken(mealType)}
                disabled={loading}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-medium text-white bg-primary rounded-xl hover:bg-primary/90 transition-all shadow-md"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh Pass
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

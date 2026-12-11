import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download } from 'lucide-react';
import { reportApi } from '@/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

const REPORT_TYPES = [
  { type: 'DAILY', label: 'Daily Report', desc: 'Today\'s ratings, complaints, and skips' },
  { type: 'WEEKLY', label: 'Weekly Report', desc: '7-day summary with trends' },
  { type: 'MONTHLY', label: 'Monthly Report', desc: 'Full month analytics' },
  { type: 'SEMESTER', label: 'Semester Report', desc: 'Semester-wide overview' },
  { type: 'YEARLY', label: 'Yearly Report', desc: 'Annual performance review' },
];

const FORMAT_META: Record<string, { mime: string; ext: string }> = {
  CSV: { mime: 'text/csv', ext: 'csv' },
  PDF: { mime: 'application/pdf', ext: 'pdf' },
  EXCEL: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: 'xlsx' },
};

export default function ReportsPage() {
  const [loading, setLoading] = useState<string | null>(null);

  const generate = async (type: string, format: 'CSV' | 'PDF' | 'EXCEL') => {
    setLoading(`${type}-${format}`);
    try {
      const endDate = new Date();
      const startDate = new Date();
      switch (type) {
        case 'DAILY':
          startDate.setHours(0, 0, 0, 0);
          break;
        case 'WEEKLY':
          startDate.setDate(startDate.getDate() - 7);
          break;
        case 'MONTHLY':
          startDate.setMonth(startDate.getMonth() - 1);
          break;
        case 'SEMESTER':
          startDate.setMonth(startDate.getMonth() - 6);
          break;
        case 'YEARLY':
          startDate.setFullYear(startDate.getFullYear() - 1);
          break;
      }

      const response = await reportApi.generate({
        type,
        format,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
      });
      const meta = FORMAT_META[format];
      const blob = new Blob([response.data], { type: meta.mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cdip-${type.toLowerCase()}-report.${meta.ext}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`${format} report downloaded`);
    } catch {
      toast.error('Failed to generate report');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Reports</h2>
        <p className="text-muted-foreground">Export dining analytics and feedback data</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORT_TYPES.map((report) => (
          <Card key={report.type}>
            <CardHeader>
              <CardTitle className="text-base">{report.label}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{report.desc}</p>
              <div className="flex flex-wrap gap-2">
                {(['CSV', 'PDF', 'EXCEL'] as const).map((fmt) => (
                  <Button
                    key={fmt}
                    size="sm"
                    variant={fmt === 'CSV' ? 'default' : 'outline'}
                    onClick={() => generate(report.type, fmt)}
                    disabled={loading === `${report.type}-${fmt}`}
                  >
                    <Download className="h-4 w-4" /> {fmt === 'EXCEL' ? 'Excel' : fmt}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

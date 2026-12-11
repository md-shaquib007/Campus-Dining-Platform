import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Shield } from 'lucide-react';
import { auditApi } from '@/api';
import { Button } from '@/components/ui/Button';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';

export default function AuditLogsPage() {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page],
    queryFn: () => auditApi.getAll({ page }).then((r) => r.data),
  });

  const formatDateTime = (iso: string) => {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? 'N/A' : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Audit Logs</h2>
        <p className="text-muted-foreground">Track all administrative actions for accountability</p>
      </div>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : !data?.data?.length ? (
        <EmptyState icon={Shield} title="No audit logs" description="Actions will appear here as users interact with the system." />
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-3">Action</th>
                  <th className="text-left p-3">Entity</th>
                  <th className="text-left p-3">User</th>
                  <th className="text-left p-3">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((log) => (
                  <tr key={log.id} className="border-t border-border">
                    <td className="p-3 font-medium">{log.action}</td>
                    <td className="p-3">{log.entity}{log.entityId ? ` #${log.entityId.slice(0, 8)}` : ''}</td>
                    <td className="p-3">{log.user ? `${log.user.firstName} ${log.user.lastName}` : 'System'}</td>
                    <td className="p-3 text-muted-foreground">{formatDateTime(log.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.meta && data.meta.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <Button size="sm" variant="outline" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
              <span className="text-sm text-muted-foreground">Page {data.meta.page} of {data.meta.totalPages}</span>
              <Button size="sm" variant="outline" onClick={() => setPage((p) => Math.min(data.meta!.totalPages, p + 1))} disabled={page >= data.meta.totalPages}>Next</Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

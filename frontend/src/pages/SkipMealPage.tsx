import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { mealSkipApi } from '@/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';
import { MEAL_TYPES, MEAL_LABELS, formatDate } from '@/utils';
import { SkipForward } from 'lucide-react';

const schema = z.object({
  skipDate: z.string().min(1),
  mealType: z.enum(['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER']),
  reason: z.enum(['GOING_HOME', 'FASTING', 'MEDICAL', 'VACATION', 'OTHER']),
  notes: z.string().optional(),
});

type Form = z.infer<typeof schema>;

export default function SkipMealPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);
  const isStaff = user?.role === 'WARDEN' || user?.role === 'COLLEGE_ADMIN';

  const { data: skipsRes, isLoading } = useQuery({
    queryKey: ['meal-skips'],
    queryFn: () => mealSkipApi.getAll().then((r) => r.data),
  });

  const { register, handleSubmit, reset } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      skipDate: new Date().toISOString().split('T')[0],
      mealType: 'LUNCH',
      reason: 'GOING_HOME',
    },
  });

  const onSubmit = async (data: Form) => {
    setSubmitting(true);
    try {
      await mealSkipApi.create(data);
      toast.success('Meal skip request submitted for approval');
      queryClient.invalidateQueries({ queryKey: ['meal-skips'] });
      reset();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to submit skip request');
    } finally {
      setSubmitting(false);
    }
  };

  const approveMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      mealSkipApi.updateStatus(id, status),
    onSuccess: () => {
      toast.success('Meal skip updated');
      queryClient.invalidateQueries({ queryKey: ['meal-skips'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to update skip status'),
  });

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-2xl font-bold">Skip Meal</h2>
        <p className="text-muted-foreground">
          {isStaff ? 'Review and approve student meal skip requests' : 'Help reduce food waste by notifying in advance'}
        </p>
      </div>

      {!isStaff && (
        <Card>
          <CardHeader>
            <CardTitle>Request Meal Skip</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Date</label>
                  <input type="date" className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm" {...register('skipDate')} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Meal</label>
                  <select className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm" {...register('mealType')}>
                    {MEAL_TYPES.map((m) => (
                      <option key={m} value={m}>{MEAL_LABELS[m]}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Reason</label>
                  <select className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm" {...register('reason')}>
                    {['GOING_HOME', 'FASTING', 'MEDICAL', 'VACATION', 'OTHER'].map((r) => (
                      <option key={r} value={r}>{r.replace(/_/g, ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Notes (optional)</label>
                <textarea className="flex min-h-[70px] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" {...register('notes')} />
              </div>
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting...' : 'Submit Skip Request'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        <h3 className="text-lg font-semibold">{isStaff ? 'Student Skip Requests' : 'My Skip Requests'}</h3>
        {isLoading ? (
          <Skeleton className="h-32" />
        ) : !skipsRes?.data?.length ? (
          <EmptyState icon={SkipForward} title="No skip requests" description="Submitted meal skip requests will appear here." />
        ) : (
          <div className="space-y-2">
            {skipsRes.data.map((skip) => (
              <Card key={skip.id}>
                <CardContent className="pt-4 pb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">
                        {formatDate(skip.skipDate)} · {MEAL_LABELS[skip.mealType]}
                      </span>
                      <Badge variant={skip.status === 'APPROVED' ? 'success' : skip.status === 'REJECTED' ? 'destructive' : 'secondary'}>
                        {skip.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      Reason: {skip.reason.replace(/_/g, ' ')}
                      {skip.student?.user && ` · ${skip.student.user.firstName} ${skip.student.user.lastName} (${skip.student.rollNumber})`}
                      {skip.notes ? ` · "${skip.notes}"` : ''}
                    </p>
                  </div>
                  {isStaff && skip.status === 'PENDING' && (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => approveMutation.mutate({ id: skip.id, status: 'APPROVED' })}>
                        Approve
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => approveMutation.mutate({ id: skip.id, status: 'REJECTED' })}>
                        Reject
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

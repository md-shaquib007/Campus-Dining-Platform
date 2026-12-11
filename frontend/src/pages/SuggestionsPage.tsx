import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { ThumbsUp, Lightbulb, CheckCircle } from 'lucide-react';
import { suggestionApi } from '@/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';

const schema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  category: z.enum(['NEW_DISH', 'BETTER_TIMING', 'BETTER_QUALITY', 'FESTIVAL_MENU', 'OTHER']),
});

type Form = z.infer<typeof schema>;

export default function SuggestionsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isStudent = user?.role === 'STUDENT';
  const isStaff = user?.role === 'WARDEN' || user?.role === 'COLLEGE_ADMIN';

  const { data, isLoading } = useQuery({
    queryKey: ['suggestions'],
    queryFn: () => suggestionApi.getAll().then((r) => r.data),
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { category: 'NEW_DISH' },
  });

  const createMutation = useMutation({
    mutationFn: (d: Form) => suggestionApi.create(d),
    onSuccess: () => {
      toast.success('Suggestion submitted!');
      queryClient.invalidateQueries({ queryKey: ['suggestions'] });
      reset();
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to submit suggestion'),
  });

  const upvoteMutation = useMutation({
    mutationFn: (id: string) => suggestionApi.upvote(id),
    onSuccess: () => {
      toast.success('Upvoted!');
      queryClient.invalidateQueries({ queryKey: ['suggestions'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Already upvoted or action not permitted'),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => suggestionApi.approve(id),
    onSuccess: () => {
      toast.success('Suggestion approved!');
      queryClient.invalidateQueries({ queryKey: ['suggestions'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to approve suggestion'),
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Suggestions</h2>
        <p className="text-muted-foreground">Share ideas to improve dining experience</p>
      </div>

      {isStudent && (
        <Card>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <Input id="title" label="Title" error={errors.title?.message} {...register('title')} />
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Category</label>
                <select className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm" {...register('category')}>
                  {['NEW_DISH', 'BETTER_TIMING', 'BETTER_QUALITY', 'FESTIVAL_MENU', 'OTHER'].map((c) => (
                    <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Description</label>
                <textarea className="flex min-h-[80px] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" {...register('description')} />
                {errors.description && <p className="text-xs text-destructive">{errors.description.message}</p>}
              </div>
              <Button type="submit" disabled={createMutation.isPending}>Submit Suggestion</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : !data?.data?.length ? (
        <EmptyState icon={Lightbulb} title="No suggestions yet" description="Be the first to share an idea!" />
      ) : (
        <div className="space-y-3">
          {data.data.map((s: any) => (
            <Card key={s.id}>
              <CardContent className="pt-4 flex items-start gap-4">
                {isStudent ? (
                  <button
                    onClick={() => upvoteMutation.mutate(s.id)}
                    disabled={upvoteMutation.isPending}
                    className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-accent transition-colors"
                    aria-label="Upvote suggestion"
                  >
                    <ThumbsUp className="h-4 w-4" />
                    <span className="text-xs font-medium">{s.upvotes}</span>
                  </button>
                ) : (
                  <div className="flex flex-col items-center gap-1 p-2 rounded-lg bg-muted/50">
                    <ThumbsUp className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium">{s.upvotes}</span>
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">{s.title}</h3>
                    <Badge variant="outline">{s.category.replace(/_/g, ' ')}</Badge>
                    {s.isApproved && <Badge variant="success">Approved</Badge>}
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">{s.description}</p>
                  {s.user && <p className="text-xs text-muted-foreground mt-2">by {s.user.firstName} {s.user.lastName}</p>}
                </div>
                {isStaff && !s.isApproved && (
                  <Button size="sm" variant="outline" onClick={() => approveMutation.mutate(s.id)}>
                    <CheckCircle className="h-4 w-4" /> Approve
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

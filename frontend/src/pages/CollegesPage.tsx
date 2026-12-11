import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Plus, Building2 } from 'lucide-react';
import { collegeApi } from '@/api';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';

export default function CollegesPage() {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['colleges'],
    queryFn: () => collegeApi.getAll().then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: () => collegeApi.create({ name: name.trim(), city: city.trim() || undefined, state: state.trim() || undefined }),
    onSuccess: () => {
      toast.success('College created!');
      setName('');
      setCity('');
      setState('');
      setShowAdd(false);
      queryClient.invalidateQueries({ queryKey: ['colleges'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to create college'),
  });

  const toggleActive = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => collegeApi.update(id, { isActive }),
    onSuccess: () => {
      toast.success('College status updated');
      queryClient.invalidateQueries({ queryKey: ['colleges'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Colleges</h2>
          <p className="text-muted-foreground">Manage registered institutions</p>
        </div>
        <Button onClick={() => setShowAdd(!showAdd)}>
          <Plus className="h-4 w-4" /> Add College
        </Button>
      </div>

      {showAdd && (
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input id="col-name" label="College Name" value={name} onChange={(e) => setName(e.target.value)} />
              <Input id="col-city" label="City" value={city} onChange={(e) => setCity(e.target.value)} />
              <Input id="col-state" label="State" value={state} onChange={(e) => setState(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button disabled={name.trim().length < 2 || createMutation.isPending} onClick={() => createMutation.mutate()}>
                Create College
              </Button>
              <Button variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : !data?.data?.length ? (
        <EmptyState icon={Building2} title="No colleges registered" description="Add or onboard an institution to begin." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.data.map((college) => (
            <Card key={college.id}>
              <CardContent className="pt-6 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{college.name}</h3>
                    <p className="text-sm text-muted-foreground">{[college.city, college.state].filter(Boolean).join(', ') || '—'}</p>
                    <p className="text-xs text-muted-foreground mt-1">{college.slug}</p>
                  </div>
                  <Badge variant={college.isActive ? 'success' : 'secondary'}>
                    {college.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => toggleActive.mutate({ id: college.id, isActive: !college.isActive })}
                >
                  {college.isActive ? 'Deactivate' : 'Activate'}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

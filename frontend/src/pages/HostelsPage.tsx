import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Users, Plus, Building2 } from 'lucide-react';
import { hostelApi } from '@/api';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';

export default function HostelsPage() {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [capacity, setCapacity] = useState('200');

  const { data, isLoading } = useQuery({
    queryKey: ['hostels'],
    queryFn: () => hostelApi.getAll().then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      hostelApi.create({ name: name.trim(), code: code.trim(), capacity: Number(capacity) || 200 }),
    onSuccess: () => {
      toast.success('Hostel created!');
      setName('');
      setCode('');
      setCapacity('200');
      setShowAdd(false);
      queryClient.invalidateQueries({ queryKey: ['hostels'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to create hostel'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Hostels</h2>
          <p className="text-muted-foreground">Manage hostel blocks and capacity</p>
        </div>
        <Button onClick={() => setShowAdd(!showAdd)}>
          <Plus className="h-4 w-4" /> Add Hostel
        </Button>
      </div>

      {showAdd && (
        <Card>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input id="hostel-name" label="Hostel Name" placeholder="e.g. Girls Hostel B" value={name} onChange={(e) => setName(e.target.value)} />
              <Input id="hostel-code" label="Hostel Code" placeholder="e.g. GH-B" value={code} onChange={(e) => setCode(e.target.value)} />
              <Input id="hostel-cap" label="Capacity" type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button disabled={name.trim().length < 2 || !code.trim() || createMutation.isPending} onClick={() => createMutation.mutate()}>
                Create Hostel
              </Button>
              <Button variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : !data?.data?.length ? (
        <EmptyState icon={Building2} title="No hostels configured" description="Add your first hostel block above." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.data.map((hostel) => (
            <Card key={hostel.id}>
              <CardContent className="pt-6">
                <h3 className="font-semibold">{hostel.name}</h3>
                <p className="text-sm text-muted-foreground">Code: {hostel.code}</p>
                <div className="flex items-center gap-4 mt-3 text-sm">
                  <span className="flex items-center gap-1"><Users className="h-4 w-4" /> {hostel._count?.students ?? 0} students</span>
                  <span className="text-muted-foreground">Capacity: {hostel.capacity}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

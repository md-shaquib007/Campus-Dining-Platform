import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Users, Plus } from 'lucide-react';
import { studentApi, hostelApi } from '@/api';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';

const studentSchema = z.object({
  firstName: z.string().min(1, 'Required'),
  lastName: z.string().min(1, 'Required'),
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Min 8 characters'),
  hostelId: z.string().uuid('Select a hostel'),
  rollNumber: z.string().min(1, 'Required'),
  department: z.string().optional(),
});

type StudentForm = z.infer<typeof studentSchema>;

export default function StudentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [page, setPage] = useState(1);
  const [showAdd, setShowAdd] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['students', submitted, page],
    queryFn: () => studentApi.getAll({ search: submitted || undefined, page }).then((r) => r.data),
  });

  const { data: hostelsRes } = useQuery({
    queryKey: ['hostels'],
    queryFn: () => hostelApi.getAll().then((r) => r.data),
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<StudentForm>({
    resolver: zodResolver(studentSchema),
  });

  const createMutation = useMutation({
    mutationFn: (d: StudentForm) => studentApi.create(d),
    onSuccess: () => {
      toast.success('Student enrolled!');
      reset();
      setShowAdd(false);
      queryClient.invalidateQueries({ queryKey: ['students'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to enroll student'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Students</h2>
          <p className="text-muted-foreground">Manage enrolled students across hostels</p>
        </div>
        <Button onClick={() => setShowAdd(!showAdd)}>
          <Plus className="h-4 w-4" /> Add Student
        </Button>
      </div>

      {showAdd && (
        <Card>
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input id="stu-fn" label="First Name" error={errors.firstName?.message} {...register('firstName')} />
                <Input id="stu-ln" label="Last Name" error={errors.lastName?.message} {...register('lastName')} />
                <Input id="stu-email" label="Email" type="email" error={errors.email?.message} {...register('email')} />
                <Input id="stu-pass" label="Initial Password" type="password" error={errors.password?.message} {...register('password')} />
                <Input id="stu-roll" label="Roll Number" error={errors.rollNumber?.message} {...register('rollNumber')} />
                <Input id="stu-dept" label="Department" error={errors.department?.message} {...register('department')} />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Hostel</label>
                <select className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm" {...register('hostelId')}>
                  <option value="">Select Hostel...</option>
                  {hostelsRes?.data?.map((h) => (
                    <option key={h.id} value={h.id}>{h.name} ({h.code})</option>
                  ))}
                </select>
                {errors.hostelId && <p className="text-xs text-destructive">{errors.hostelId.message}</p>}
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={createMutation.isPending}>Enroll Student</Button>
                <Button type="button" variant="ghost" onClick={() => setShowAdd(false)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <form onSubmit={(e) => { e.preventDefault(); setSubmitted(search); setPage(1); }} className="max-w-sm">
        <Input id="search" placeholder="Search by name or email..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </form>

      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : !data?.data?.length ? (
        <EmptyState icon={Users} title="No students found" description="Enroll students using the Add Student button above." />
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-border overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-3 font-medium">Name</th>
                  <th className="text-left p-3 font-medium">Roll No.</th>
                  <th className="text-left p-3 font-medium">Hostel</th>
                  <th className="text-left p-3 font-medium">Department</th>
                </tr>
              </thead>
              <tbody>
                {data.data.map((s) => (
                  <tr key={s.id} className="border-t border-border hover:bg-muted/30">
                    <td className="p-3">
                      <p className="font-medium">{s.firstName} {s.lastName}</p>
                      <p className="text-xs text-muted-foreground">{s.email}</p>
                    </td>
                    <td className="p-3">{s.student?.rollNumber ?? '—'}</td>
                    <td className="p-3">{s.student?.hostel?.name ?? '—'}</td>
                    <td className="p-3">{s.student?.department ?? '—'}</td>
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

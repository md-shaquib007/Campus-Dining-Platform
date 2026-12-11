import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { onboardingApi } from '@/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const schema = z.object({
  name: z.string().min(2, 'College name must be at least 2 characters'),
  adminFirstName: z.string().min(1, 'First name is required'),
  adminLastName: z.string().min(1, 'Last name is required'),
  adminEmail: z.string().email('Valid email required'),
  adminPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  hostelName: z.string().min(2, 'Hostel name required'),
  hostelCode: z.string().min(1, 'Hostel code required'),
});

type Form = z.infer<typeof schema>;

export default function OnboardingPage() {
  const [done, setDone] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      adminEmail: '',
      adminPassword: '',
      adminFirstName: '',
      adminLastName: '',
      hostelName: 'Main Hostel',
      hostelCode: 'MH-1',
    },
  });

  const mutation = useMutation({
    mutationFn: (data: Form) => onboardingApi.create(data),
    onSuccess: () => {
      toast.success('College onboarded!');
      setDone(true);
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Onboarding failed'),
  });

  if (done) {
    return (
      <div className="max-w-lg mx-auto text-center py-12 space-y-4">
        <h2 className="text-2xl font-bold text-green-600">College Onboarded!</h2>
        <p className="text-muted-foreground">The college admin can now log in and configure dining halls.</p>
        <Button onClick={() => { reset(); setDone(false); }}>Onboard Another College</Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="text-2xl font-bold">College Onboarding</h2>
        <p className="text-muted-foreground">Set up a new institution in one step</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Institution Details</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-4">
            <Input id="name" label="College Name" error={errors.name?.message} {...register('name')} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input id="adminFirstName" label="Admin First Name" error={errors.adminFirstName?.message} {...register('adminFirstName')} />
              <Input id="adminLastName" label="Admin Last Name" error={errors.adminLastName?.message} {...register('adminLastName')} />
            </div>
            <Input id="adminEmail" label="Admin Email" type="email" error={errors.adminEmail?.message} {...register('adminEmail')} />
            <Input id="adminPassword" label="Admin Password" type="password" error={errors.adminPassword?.message} {...register('adminPassword')} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input id="hostelName" label="Hostel Name" error={errors.hostelName?.message} {...register('hostelName')} />
              <Input id="hostelCode" label="Hostel Code" error={errors.hostelCode?.message} {...register('hostelCode')} />
            </div>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? 'Setting up...' : 'Launch College'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

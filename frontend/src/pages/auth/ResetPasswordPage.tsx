import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { authApi } from '@/api';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AuthLayout } from '@/layouts/DashboardLayout';

const schema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string().min(8),
}).refine((d) => d.password === d.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

type Form = z.infer<typeof schema>;

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [done, setDone] = useState(false);

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (data: Form) => {
    if (!token) {
      toast.error('Reset token missing from link');
      return;
    }
    try {
      await authApi.resetPassword(token, data.password);
      setDone(true);
      toast.success('Password reset successfully');
    } catch (err: any) {
      const status = err?.response?.status;
      const msg =
        status && status >= 500
          ? 'Server error — please try again later'
          : err?.response?.data?.message || 'Invalid or expired reset token';
      toast.error(msg);
    }
  };

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold">Reset Password</h2>
          <p className="text-muted-foreground mt-1">Enter your new password below</p>
        </div>
        {done ? (
          <div className="text-center space-y-4">
            <p className="text-muted-foreground">Your password has been updated. You can now sign in.</p>
            <Button type="button" onClick={() => navigate('/login')}>Go to Login</Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input id="password" label="New Password" type="password" error={errors.password?.message} {...register('password')} />
            <Input id="confirmPassword" label="Confirm Password" type="password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Resetting...' : 'Reset Password'}
            </Button>
            <Link to="/login" className="block text-center text-sm text-primary hover:underline">Back to login</Link>
          </form>
        )}
      </div>
    </AuthLayout>
  );
}

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '@/api';
import { Button } from '@/components/ui/Button';
import { AuthLayout } from '@/layouts/DashboardLayout';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error');

  useEffect(() => {
    if (!token) return;
    authApi
      .verifyEmail(token)
      .then(() => setStatus('success'))
      .catch(() => setStatus('error'));
  }, [token]);

  return (
    <AuthLayout>
      <div className="space-y-6 text-center">
        <h2 className="text-2xl font-bold">Email Verification</h2>
        {status === 'loading' && <p className="text-muted-foreground">Verifying your email address...</p>}
        {status === 'success' && (
          <p className="text-green-600 font-medium">Your email has been verified successfully!</p>
        )}
        {status === 'error' && (
          <p className="text-destructive font-medium">Invalid or expired verification link.</p>
        )}
        <Button type="button" onClick={() => navigate('/login')}>
          Continue to Sign In
        </Button>
      </div>
    </AuthLayout>
  );
}

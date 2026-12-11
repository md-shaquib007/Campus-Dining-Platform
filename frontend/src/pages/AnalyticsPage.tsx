import { useQuery } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Building2, Users, Star, AlertTriangle } from 'lucide-react';
import { analyticsApi } from '@/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { StatCard, Skeleton } from '@/components/ui/Skeleton';

export default function AnalyticsPage() {
  const { user } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => analyticsApi.getDashboard().then((r) => r.data.data),
  });

  if (isLoading) return <Skeleton className="h-96" />;

  if (user?.role === 'SUPER_ADMIN') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-bold">Platform Analytics</h2>
          <p className="text-muted-foreground">Global metrics across all registered colleges</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard title="Active Colleges" value={data?.colleges ?? 0} icon={Building2} />
          <StatCard title="Total Users" value={data?.users ?? 0} icon={Users} />
          <StatCard title="Total Ratings" value={data?.ratings ?? 0} icon={Star} />
          <StatCard title="Open Complaints" value={data?.openComplaints ?? 0} icon={AlertTriangle} />
        </div>
      </div>
    );
  }

  const cards = data?.cards;
  const charts = data?.charts;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Analytics</h2>
        <p className="text-muted-foreground">Deep dive into dining performance metrics</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="Monthly Satisfaction" value={`${cards?.monthlySatisfaction?.toFixed(1) ?? '—'}/5`} />
        <StatCard title="Weekly Satisfaction" value={`${cards?.weeklySatisfaction?.toFixed(1) ?? '—'}/5`} />
        <StatCard title="Food Waste (approved skips/week)" value={cards?.foodWasteEstimate ?? 0} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle>Rating Trends</CardTitle></CardHeader>
          <CardContent>
            {charts?.dailyRatings?.length ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={charts.dailyRatings}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={(d) => d.slice(5)} />
                  <YAxis domain={[0, 5]} />
                  <Tooltip />
                  <Line type="monotone" dataKey="rating" stroke="var(--color-primary)" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-muted-foreground text-sm text-center py-12">No rating trend data yet</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Hostel Comparison</CardTitle></CardHeader>
          <CardContent>
            {charts?.hostelComparison?.length ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={charts.hostelComparison}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="students" fill="var(--color-primary)" name="Students" barSize={28} />
                  <Bar dataKey="skips" fill="var(--color-destructive)" name="Approved Skips" barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="text-muted-foreground text-sm text-center py-12">No hostel comparison data yet</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Pin, Plus, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import { announcementApi } from '@/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';
import { formatDate } from '@/utils';

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isStaff = user?.role === 'WARDEN' || user?.role === 'COLLEGE_ADMIN';

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState('GENERAL');
  const [isPinned, setIsPinned] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['announcements'],
    queryFn: () => announcementApi.getAll().then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: () => announcementApi.create({ title: title.trim(), content: content.trim(), type, isPinned }),
    onSuccess: () => {
      toast.success('Announcement published!');
      setTitle('');
      setContent('');
      setIsPinned(false);
      setShowCreate(false);
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to publish announcement'),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Announcements</h2>
          <p className="text-muted-foreground">Latest updates from hostel management</p>
        </div>
        {isStaff && (
          <Button onClick={() => setShowCreate(!showCreate)}>
            <Plus className="h-4 w-4" /> New Announcement
          </Button>
        )}
      </div>

      {isStaff && showCreate && (
        <Card>
          <CardContent className="pt-6 space-y-4">
            <Input id="ann-title" label="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Type</label>
                <select value={type} onChange={(e) => setType(e.target.value)} className="flex h-10 w-full rounded-lg border border-input bg-background px-3 text-sm">
                  {['GENERAL', 'HOLIDAY_MENU', 'FESTIVAL_MENU', 'TIMING_CHANGE', 'SPECIAL_MEAL'].map((t) => (
                    <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-sm pt-5">
                <input type="checkbox" checked={isPinned} onChange={(e) => setIsPinned(e.target.checked)} />
                Pin announcement to top
              </label>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Content</label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="flex min-h-[90px] w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <Button
                disabled={title.trim().length < 5 || content.trim().length < 10 || createMutation.isPending}
                onClick={() => createMutation.mutate()}
              >
                {createMutation.isPending ? 'Publishing...' : 'Publish Announcement'}
              </Button>
              <Button variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : !data?.data?.length ? (
        <EmptyState icon={MessageSquare} title="No announcements" description="Management hasn't posted any announcements yet." />
      ) : (
        <div className="space-y-3">
          {data.data.map((a) => (
            <Card key={a.id} className={a.isPinned ? 'border-primary/50' : ''}>
              <CardContent className="pt-4">
                <div className="flex items-start gap-3">
                  {a.isPinned && <Pin className="h-4 w-4 text-primary mt-1 shrink-0" />}
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="font-medium">{a.title}</h3>
                      <Badge variant="outline">{a.type.replace(/_/g, ' ')}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{a.content}</p>
                    <p className="text-xs text-muted-foreground mt-2">{formatDate(a.publishedAt)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

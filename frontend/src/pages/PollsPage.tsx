import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import toast from 'react-hot-toast';
import { Plus, Vote } from 'lucide-react';
import { pollApi } from '@/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Skeleton, EmptyState } from '@/components/ui/Skeleton';

const COLORS = ['#6366f1', '#8b5cf6', '#a78bfa', '#c4b5fd', '#ddd6fe'];

export default function PollsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isStudent = user?.role === 'STUDENT';
  const isStaff = user?.role === 'WARDEN' || user?.role === 'COLLEGE_ADMIN';

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [optionsText, setOptionsText] = useState(['', '']);

  const { data, isLoading } = useQuery({
    queryKey: ['polls'],
    queryFn: () => pollApi.getAll().then((r) => r.data.data),
  });

  const voteMutation = useMutation({
    mutationFn: ({ pollId, optionId }: { pollId: string; optionId: string }) =>
      pollApi.vote(pollId, optionId),
    onSuccess: () => {
      toast.success('Vote recorded!');
      queryClient.invalidateQueries({ queryKey: ['polls'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'You may have already voted'),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const cleanOptions = optionsText.map((o) => o.trim()).filter(Boolean);
      return pollApi.create({ title: title.trim(), description: description.trim() || undefined, options: cleanOptions });
    },
    onSuccess: () => {
      toast.success('Poll created!');
      setTitle('');
      setDescription('');
      setOptionsText(['', '']);
      setShowCreate(false);
      queryClient.invalidateQueries({ queryKey: ['polls'] });
    },
    onError: (err: any) => toast.error(err?.response?.data?.message || 'Failed to create poll'),
  });

  const validOptionsCount = optionsText.filter((o) => o.trim().length > 0).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Polls</h2>
          <p className="text-muted-foreground">Vote on menu decisions and dining preferences</p>
        </div>
        {isStaff && (
          <Button onClick={() => setShowCreate(!showCreate)}>
            <Plus className="h-4 w-4" /> Create Poll
          </Button>
        )}
      </div>

      {isStaff && showCreate && (
        <Card>
          <CardContent className="pt-6 space-y-4">
            <Input id="poll-title" label="Poll Title" placeholder="e.g. Sunday Special Lunch" value={title} onChange={(e) => setTitle(e.target.value)} />
            <Input id="poll-desc" label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
            <div className="space-y-2">
              <label className="text-sm font-medium block">Options (min 2)</label>
              {optionsText.map((opt, idx) => (
                <Input
                  key={idx}
                  placeholder={`Option ${idx + 1}`}
                  value={opt}
                  onChange={(e) => setOptionsText((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))}
                />
              ))}
              {optionsText.length < 6 && (
                <Button type="button" size="sm" variant="outline" onClick={() => setOptionsText((p) => [...p, ''])}>
                  + Add Option
                </Button>
              )}
            </div>
            <div className="flex gap-2">
              <Button
                disabled={title.trim().length < 5 || validOptionsCount < 2 || createMutation.isPending}
                onClick={() => createMutation.mutate()}
              >
                {createMutation.isPending ? 'Creating...' : 'Launch Poll'}
              </Button>
              <Button variant="ghost" onClick={() => setShowCreate(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-64" />)}
        </div>
      ) : !data?.length ? (
        <EmptyState icon={Vote} title="No active polls" description="Check back later for new polls from management." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {data.map((poll) => {
            const totalVotes = poll.options.reduce((s, o) => s + o.voteCount, 0);
            const chartData = poll.options.map((o) => ({ name: o.text, value: o.voteCount }));

            return (
              <Card key={poll.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{poll.title}</CardTitle>
                    <Badge>{poll.status}</Badge>
                  </div>
                  {poll.description && <p className="text-sm text-muted-foreground">{poll.description}</p>}
                </CardHeader>
                <CardContent className="space-y-4">
                  {poll.status === 'ACTIVE' && (
                    <div className="space-y-2">
                      {poll.options.map((option) =>
                        isStudent ? (
                          <Button
                            key={option.id}
                            variant="outline"
                            className="w-full justify-between"
                            onClick={() => voteMutation.mutate({ pollId: poll.id, optionId: option.id })}
                          >
                            {option.text}
                            <span className="text-muted-foreground">{option.voteCount} votes</span>
                          </Button>
                        ) : (
                          <div key={option.id} className="flex items-center justify-between rounded-lg border border-border px-4 py-2 text-sm">
                            <span>{option.text}</span>
                            <span className="text-muted-foreground font-medium">{option.voteCount} votes</span>
                          </div>
                        )
                      )}
                    </div>
                  )}
                  {totalVotes > 0 && (
                    <ResponsiveContainer width="100%" height={180}>
                      <PieChart>
                        <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={60}>
                          {chartData.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

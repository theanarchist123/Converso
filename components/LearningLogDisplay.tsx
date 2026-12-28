"use client";

import { useState, useEffect } from 'react';
import { ILearningLog } from '@/lib/mongodb/models/LearningLog';

interface LearningLogDisplayProps {
  companionId?: string;
  limit?: number;
}

const moods: Record<string, { label: string; color: string }> = {
  excited: { label: 'Excited', color: '#52d6a0' },
  confident: { label: 'Confident', color: '#68b8ff' },
  satisfied: { label: 'Satisfied', color: '#ffc53d' },
  confused: { label: 'Confused', color: '#ab90ff' },
  frustrated: { label: 'Frustrated', color: '#ff6a3d' },
};

export default function LearningLogDisplay({ companionId, limit = 5 }: LearningLogDisplayProps) {
  const [logs, setLogs] = useState<ILearningLog[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    try {
      const params = new URLSearchParams({
        limit: limit.toString(),
        ...(companionId && { companionId })
      });
      const response = await fetch(`/api/learning-logs?${params}`);
      const data = await response.json();
      if (data.success) setLogs(data.data);
    } catch (error) {
      console.error('Failed to fetch learning logs:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [companionId, limit]);

  if (loading) {
    return <p role="status" className="py-10 text-center text-muted-foreground">Loading your logs…</p>;
  }

  if (logs.length === 0) {
    return <p className="border-y py-16 text-center text-muted-foreground">No logs yet. Write down what clicked, or what did not.</p>;
  }

  return (
    <ul className="border-t">
      {logs.map((log) => {
        const mood = moods[log.mood] ?? moods.satisfied;
        return (
          <li key={log._id} className="grid gap-x-8 gap-y-2 border-b py-5 md:grid-cols-[11rem_minmax(0,1fr)]">
            <div className="text-[0.95rem] text-muted-foreground">
              <p>{new Date(log.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              <p className="flex items-center gap-2">
                <span className="size-2.5 rounded-full" style={{ background: mood.color }} aria-hidden="true" />
                {mood.label} · {log.rating}/5
              </p>
            </div>
            <div className="min-w-0">
              <h3 className="break-words font-semibold">{log.title}</h3>
              <p className="mt-1 break-words text-muted-foreground">{log.content}</p>
              {log.tags.length > 0 && <p className="mt-2 break-words text-[0.95rem]">{log.tags.map(tag => `#${tag}`).join('  ')}</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

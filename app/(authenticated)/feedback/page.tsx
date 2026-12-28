"use client";

import { useState } from 'react';
import FeedbackForm from '@/components/FeedbackForm';
import FeedbackDisplay from '@/components/FeedbackDisplay';

export default function FeedbackPage() {
  const [activeTab, setActiveTab] = useState<'submit' | 'view'>('submit');

  return (
    <main className="page max-w-3xl">
      <h1 className="page-title">Feedback</h1>
      <p className="mt-3 text-muted-foreground">Report a bug, ask for a feature, or rate a session.</p>
      <div role="group" aria-label="Feedback view" className="mb-8 mt-8 flex gap-2">
        {(['submit', 'view'] as const).map(tab => (
          <button key={tab} type="button" className="chip" aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}>
            {tab === 'submit' ? 'Send feedback' : 'My feedback'}
          </button>
        ))}
      </div>
      {activeTab === 'submit'
        ? <FeedbackForm onSuccess={() => setTimeout(() => setActiveTab('view'), 2000)} />
        : <FeedbackDisplay />}
    </main>
  );
}

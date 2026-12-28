"use client";

import { useState } from 'react';

interface LearningLogFormProps {
  companionId?: string;
  sessionId?: string;
  onSave?: () => void;
}

const moods = ['excited', 'confident', 'satisfied', 'confused', 'frustrated']
  .map(value => ({ value, label: value[0].toUpperCase() + value.slice(1) }));

export default function LearningLogForm({ companionId, sessionId, onSave }: LearningLogFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    tags: '',
    mood: 'satisfied',
    rating: 3,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await fetch('/api/learning-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          tags: formData.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
          companionId,
          sessionId,
        }),
      });
      if (response.ok) {
        setFormData({ title: '', content: '', tags: '', mood: 'satisfied', rating: 3 });
        setIsOpen(false);
        onSave?.();
        
      } else {
        throw new Error('Failed to save');
      }
    } catch {
      alert('Failed to save learning log. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const set = (key: keyof typeof formData, value: string | number) => setFormData(prev => ({ ...prev, [key]: value }));

  if (!isOpen) {
    return (
      <button type="button" onClick={() => setIsOpen(true)} className="btn btn-main justify-self-start">
        Write a log
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid max-w-3xl gap-5 rounded-lg border bg-card p-5 sm:p-7">
      <div>
        <label htmlFor="log-title" className="field-label">Title</label>
        <input id="log-title" value={formData.title} onChange={e => set('title', e.target.value)}
          placeholder="What did you learn today?" required maxLength={200} className="field" />
      </div>
      <div>
        <label htmlFor="log-content" className="field-label">Notes</label>
        <textarea id="log-content" value={formData.content} onChange={e => set('content', e.target.value)}
          placeholder="Insights, aha moments, open questions" required maxLength={2000} className="field" />
      </div>
      <fieldset>
        <legend className="field-label">How do you feel?</legend>
        <div className="flex flex-wrap gap-2">
          {moods.map(mood => (
            <button key={mood.value} type="button" className="chip" aria-pressed={formData.mood === mood.value}
              onClick={() => set('mood', mood.value)}>{mood.label}</button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="field-label">Rate the session</legend>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map(rating => (
            <button key={rating} type="button" className="chip w-11 justify-center !px-0" aria-pressed={formData.rating === rating}
              aria-label={`Rate ${rating} out of 5`} onClick={() => set('rating', rating)}>{rating}</button>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="log-tags" className="field-label">Tags, separated by commas</label>
        <input id="log-tags" value={formData.tags} onChange={e => set('tags', e.target.value)}
          placeholder="recursion, tricky" className="field" />
      </div>
      <div className="flex gap-3">
        <button type="submit" disabled={loading} className="btn btn-main">{loading ? 'Saving…' : 'Save log'}</button>
        <button type="button" onClick={() => setIsOpen(false)} disabled={loading} className="btn btn-line">Cancel</button>
      </div>
    </form>
  );
}

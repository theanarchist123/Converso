"use client";

import { useState } from 'react';

interface FeedbackFormProps {
  onSuccess?: () => void;
  onCancel?: () => void;
}

export default function FeedbackForm({ onSuccess, onCancel }: FeedbackFormProps) {
  const [formData, setFormData] = useState({
    feedbackType: 'general' as 'bug_report' | 'feature_request' | 'general' | 'session_review',
    title: '',
    description: '',
    rating: 0,
    tags: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitMessage('');

    try {
      const tagsArray = formData.tags
        .split(',')
        .map(tag => tag.trim())
        .filter(tag => tag.length > 0);

      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          tags: tagsArray,
          rating: formData.rating > 0 ? formData.rating : undefined
        }),
      });

      if (response.ok) {
        setSubmitMessage('Thank you for your feedback!');
        setFormData({
          feedbackType: 'general',
          title: '',
          description: '',
          rating: 0,
          tags: ''
        });
        onSuccess?.();
      } else {
        const error = await response.json();
        setSubmitMessage(`Error: ${error.error || 'Failed to submit feedback'}`);
      }
    } catch (error) {
      setSubmitMessage('Error: Failed to submit feedback');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Feedback Type */}
        <div>
          <label className="field-label">
            Feedback Type
          </label>
          <select
            value={formData.feedbackType}
            onChange={(e) => setFormData({ ...formData, feedbackType: e.target.value as any })}
            className="field"
            required
          >
            <option value="general">General Feedback</option>
            <option value="bug_report">Bug Report</option>
            <option value="feature_request">Feature Request</option>
            <option value="session_review">Session Review</option>
          </select>
        </div>

        {/* Title */}
        <div>
          <label className="field-label">
            Title
          </label>
          <input
            type="text"
            value={formData.title}
            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
            className="field"
            placeholder="Brief summary of your feedback"
            maxLength={200}
            required
          />
        </div>

        {/* Description */}
        <div>
          <label className="field-label">
            Description
          </label>
          <textarea
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="field"
            placeholder="Please provide detailed feedback..."
            maxLength={2000}
            required
          />
        </div>

        {/* Rating (for session reviews) */}
        {formData.feedbackType === 'session_review' && (
          <div>
            <label className="field-label">
              Rating
            </label>
            <div className="flex space-x-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setFormData({ ...formData, rating: star })}
                  className={`text-2xl ${
                    star <= formData.rating ? 'text-[#ffc53d]' : 'text-muted-foreground/40'
                  } hover:text-[#ffc53d] transition-colors`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tags */}
        <div>
          <label className="field-label">
            Tags (optional)
          </label>
          <input
            type="text"
            value={formData.tags}
            onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
            className="field"
            placeholder="ui, performance, mobile (comma-separated)"
          />
          <p className="text-[0.95rem] text-muted-foreground mt-1">
            Separate multiple tags with commas
          </p>
        </div>

        {/* Submit Message */}
        {submitMessage && (
          <div className={`p-3 rounded-md ${
            submitMessage.includes('Error') 
              ? 'border border-destructive/50 bg-destructive/10' 
              : 'border border-[#52d6a0]/50 bg-[#52d6a0]/10'
          }`}>
            {submitMessage}
          </div>
        )}

        {/* Buttons */}
        <div className="flex space-x-4">
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-main flex-1"
          >
            {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
          
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="btn btn-line"
            >
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
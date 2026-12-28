'use client';

import { useEffect, useState } from 'react';
import { Copy, Download } from 'lucide-react';
import Sheet from '@/components/app/Sheet';
import { subjectLook } from '@/lib/subjects';
import type { SessionRecap } from '@/types/messages';

interface SessionRecapModalProps {
    isOpen: boolean;
    onClose: () => void;
    recap: SessionRecap | null;
    companionName: string;
    subject: string;
}

const SessionRecapModal = ({ isOpen, onClose, recap, companionName, subject }: SessionRecapModalProps) => {
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!isOpen) setCopied(false);
    }, [isOpen]);

    if (!isOpen || !recap) return null;

    const look = subjectLook(subject);
    const shareText = `Just completed a learning session about "${recap.topic}" with ${companionName}!\n\nKey insights:\n${recap.bullet_points.slice(0, 2).map(point => `• ${point}`).join('\n')}\n\n#Learning #AI #Education`;

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(shareText);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy to clipboard:', err);
        }
    };

    const share = (network: 'x' | 'linkedin') => {
        window.open(network === 'x'
            ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}`
            : `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(window.location.href)}&summary=${encodeURIComponent(shareText)}`, '_blank');
    };

    const handleExport = () => {
        const content = `# Learning Recap: ${recap.topic}

**Date:** ${new Date(recap.created_at).toLocaleDateString()}  
**Companion:** ${companionName}  
**Subject:** ${subject}  
**Duration:** ${recap.messages_count || 'N/A'} messages exchanged  

## Summary
${recap.summary}

## Key Topics Covered
${recap.key_topics.map(topic => `- ${topic}`).join('\n')}

## Key Learning Points
${recap.bullet_points.map((point, i) => `${i + 1}. ${point}`).join('\n')}

---
*Generated with AI-powered learning recap*`;

        const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `${recap.topic.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_recap.md`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <Sheet open onClose={onClose} title={recap.topic}
            description={`${look.label} recap with ${companionName}, written by AI`}
            footer={<>
                <button type="button" onClick={handleExport} className="btn btn-main">
                    <Download className="size-4" aria-hidden="true" />Export
                </button>
                <button type="button" onClick={copy} className="btn btn-line">
                    <Copy className="size-4" aria-hidden="true" />{copied ? 'Copied' : 'Copy'}
                </button>
                <button type="button" onClick={() => share('x')} className="btn btn-line">Share on X</button>
                <button type="button" onClick={() => share('linkedin')} className="btn btn-line">LinkedIn</button>
            </>}>
            <p className="rounded-md p-5 text-lg leading-relaxed text-[#17111d]" style={{ background: look.color }}>{recap.summary}</p>

            <h3 className="font-wide mt-10 text-xl">What you learned</h3>
            <ol className="mt-4 border-t">
                {recap.bullet_points.map((point, index) => (
                    <li key={index} className="flex gap-4 border-b py-4">
                        <span className="w-6 shrink-0 tabular-nums text-muted-foreground">{index + 1}</span>
                        <span className="min-w-0 break-words">{point}</span>
                    </li>
                ))}
            </ol>

            <h3 className="font-wide mt-10 text-xl">Topics covered</h3>
            <ul className="mt-4 flex flex-wrap gap-2">
                {recap.key_topics.map((topic, index) => (
                    <li key={index} className="rounded-full border border-input px-4 py-1.5 text-[0.95rem]">{topic}</li>
                ))}
            </ul>
            {recap.messages_count ? <p className="mt-8 text-muted-foreground">{recap.messages_count} messages in this lesson.</p> : null}
        </Sheet>
    );
};

export default SessionRecapModal;

import { cn } from '@/lib/utils';

export default function Wordmark({ className }: { className?: string }) {
    return (
        <span className={cn('inline-flex items-center gap-2.5', className)}>
            <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden="true">
                <circle cx="16" cy="16" r="16" fill="hsl(var(--primary))" />
                <path d="M24.6 10.4a10.3 10.3 0 1 0 0 11.2M20.7 13a5.6 5.6 0 1 0 0 6" fill="none" stroke="#17111d" strokeWidth="2.6" strokeLinecap="round" />
                <circle cx="16" cy="16" r="1.9" fill="#17111d" />
            </svg>
            <span className="font-wide text-[1.15rem] leading-none">Converso</span>
        </span>
    );
}

'use client';

import type { ReactNode } from 'react';
import * as Primitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

/** Side sheet for reading a transcript or recap. Radix handles focus, Escape and scroll lock. */
export default function Sheet({ open, onClose, title, description, children, footer }: {
    open: boolean;
    onClose: () => void;
    title: string;
    description: string;
    children: ReactNode;
    footer?: ReactNode;
}) {
    return (
        <Primitive.Root open={open} onOpenChange={next => { if (!next) onClose(); }}>
            <Primitive.Portal>
                <Primitive.Overlay className="shade-in fixed inset-0 z-[10002] bg-black/70" />
                <Primitive.Content className="sheet-in fixed inset-y-0 right-0 z-[10003] flex w-full max-w-2xl flex-col border-l bg-popover text-popover-foreground focus:outline-none">
                    <header className="flex items-start justify-between gap-4 border-b px-5 py-5 sm:px-8">
                        <div className="min-w-0">
                            <Primitive.Title className="section-title break-words">{title}</Primitive.Title>
                            <Primitive.Description className="mt-1 text-muted-foreground">{description}</Primitive.Description>
                        </div>
                        <Primitive.Close className="btn btn-icon btn-line" aria-label="Close">
                            <X className="size-5" aria-hidden="true" />
                        </Primitive.Close>
                    </header>
                    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">{children}</div>
                    {footer && <footer className="flex flex-wrap gap-3 border-t px-5 py-4 sm:px-8">{footer}</footer>}
                </Primitive.Content>
            </Primitive.Portal>
        </Primitive.Root>
    );
}

'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import Wordmark from '@/components/brand/Wordmark'

const links = [
    { label: 'Subjects', href: '#subjects' },
    { label: 'A lesson', href: '#lesson' },
    { label: 'Your shelf', href: '#shelf' },
]

export default function MarketingNav() {
    const [solid, setSolid] = useState(false)

    useEffect(() => {
        // The bar stays clear over the photographs and turns solid once ordinary sections begin.
        const onScroll = () => setSolid((document.getElementById('stage')?.getBoundingClientRect().bottom ?? 0) < 72)
        onScroll()
        window.addEventListener('scroll', onScroll, { passive: true })
        return () => window.removeEventListener('scroll', onScroll)
    }, [])

    return (
        <header className={cn('fixed inset-x-0 top-0 z-50 border-b transition-colors duration-300',
            solid ? 'border-border bg-background' : 'border-transparent')}>
            <nav aria-label="Main" className="mx-auto flex h-[72px] max-w-[1500px] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
                <Link href="/marketing" aria-label="Converso home"><Wordmark /></Link>
                <div className="hidden items-center gap-8 md:flex">
                    {links.map(link => (
                        <a key={link.href} href={link.href} className="text-[0.95rem] font-medium text-foreground/80 transition-colors hover:text-foreground">
                            {link.label}
                        </a>
                    ))}
                </div>
                <div className="flex items-center gap-1 sm:gap-3">
                    <Link href="/sign-in" className="btn px-3 text-foreground/80 hover:text-foreground">Sign in</Link>
                    <Link href="/sign-up" className="btn btn-main">Start free</Link>
                </div>
            </nav>
        </header>
    )
}

'use client';

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const navItems = [
    { label: 'Home', href: '/app' },
    { label: 'Companions', href: '/companions' },
    { label: 'My Journey', href: '/my-journey' },
    { label: 'History', href: '/session-history' },
    { label: 'Recaps', href: '/recaps' },
]

const NavItems = () => {
    const pathname = usePathname();
    return (
        <nav aria-label="Main" className="no-scrollbar flex gap-6 overflow-x-auto max-lg:order-3 max-lg:-mx-5 max-lg:w-[calc(100%+2.5rem)] max-lg:border-t max-lg:px-5 sm:max-lg:-mx-8 sm:max-lg:w-[calc(100%+4rem)] sm:max-lg:px-8">
            {navItems.map(({ label, href }) => (
                <Link key={label} href={href} aria-current={pathname === href ? 'page' : undefined}
                    className={cn('flex h-12 shrink-0 items-center border-b-2 text-[0.95rem] font-medium transition-colors lg:h-[68px]',
                        pathname === href ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
                    {label}
                </Link>
            ))}
        </nav>
    )
}

export default NavItems

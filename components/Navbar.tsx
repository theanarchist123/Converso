import Link from "next/link";
import { Plus } from "lucide-react";
import { SignedIn, SignedOut, UserButton } from "@clerk/nextjs";
import NavItems from "@/components/NavItems";
import { ThemeToggle } from "@/components/ThemeToggle";
import Wordmark from "@/components/brand/Wordmark";

const Navbar = () => {
    return (
        <header className="sticky top-0 z-40 border-b bg-background/95">
            <div className="mx-auto flex max-w-[1360px] flex-wrap items-center gap-x-6 px-5 sm:px-8 lg:flex-nowrap lg:px-12">
                <Link href="/app" aria-label="Converso home" className="flex h-[68px] items-center"><Wordmark /></Link>
                <NavItems />
                <div className="ml-auto flex h-[68px] items-center gap-2">
                    <ThemeToggle />
                    <SignedIn>
                        <Link href="/companions/new" className="btn btn-main max-sm:btn-icon" aria-label="New companion">
                            <Plus className="size-5" aria-hidden="true" /><span className="max-sm:hidden">New companion</span>
                        </Link>
                        <span className="ml-2 flex size-8 items-center justify-center">
                            <UserButton afterSignOutUrl="/marketing" />
                        </span>
                    </SignedIn>
                    <SignedOut>
                        <Link href="/sign-in" className="btn btn-line">Sign in</Link>
                    </SignedOut>
                </div>
            </div>
        </header>
    )
}
export default Navbar

import { currentUser } from "@clerk/nextjs/server";
import Link from "next/link";
import CompanionCard from "@/components/CompanionCard";
import CompanionsList from "@/components/CompanionList";
import CTA from "@/components/CTA";
import HomeHeroBanner from "@/components/HomeHeroBanner";
import { getAllCompanions, getRecentSessions } from "@/lib/actions/companion.actions";

// Force dynamic rendering since this page uses headers (via Clerk auth)
export const dynamic = 'force-dynamic';

export default async function Page() {
    const user = await currentUser();
    const companions = await getAllCompanions({ limit: 3 });
    const recent = await getRecentSessions(8);

    return (
        <main className="page flex flex-col gap-20">
            <HomeHeroBanner firstName={user?.firstName} latest={recent[0] as never} />

            {companions.length > 0 && (
                <section>
                    <div className="mb-5 flex items-center justify-between gap-4">
                        <h2 className="section-title">Your companions</h2>
                        <Link href="/companions" className="btn btn-line">View all</Link>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {companions.map(companion => (
                            <CompanionCard key={companion.id} {...companion} />
                        ))}
                    </div>
                </section>
            )}

            <div className="grid gap-x-10 gap-y-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <CompanionsList title="Recently played" companions={recent as never} />
                <CTA />
            </div>
        </main>
    )
}

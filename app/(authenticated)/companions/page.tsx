import type { Metadata } from "next";
import Link from "next/link";
import { getAllCompanions } from "@/lib/actions/companion.actions";
import CompanionCard from "@/components/CompanionCard";
import SearchInput from "@/components/SearchInput";
import SubjectFilter from "@/components/SubjectFilter";
import BookmarkFilter from "@/components/BookmarkFilter";

export const metadata: Metadata = { title: "Companions" };

const CompanionsLibrary = async ({ searchParams }: SearchParams) => {
    const filters = await searchParams;
    const subject = filters.subject ? filters.subject : '';
    const topic = filters.topic ? filters.topic : '';
    const bookmarked = filters.bookmarked === 'true';
    const companions = await getAllCompanions({ subject, topic, bookmarked });
    const filtered = Boolean(subject || topic || bookmarked);

    return (
        <main className="page">
            <div className="flex flex-wrap items-end justify-between gap-6">
                <h1 className="page-title">Companion library</h1>
                <SearchInput />
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-2">
                <SubjectFilter />
                <BookmarkFilter />
            </div>

            {companions.length > 0 ? (
                <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {companions.map(companion => (
                        <CompanionCard key={companion.id} {...companion} />
                    ))}
                </section>
            ) : (
                <div className="mt-6 border-y py-20 text-center">
                    <h2 className="section-title">{filtered ? 'Nothing matches those filters' : 'Your shelf is empty'}</h2>
                    <p className="mt-3 text-muted-foreground">
                        {filtered ? 'Try another subject or a shorter search.' : 'Make a companion and it will appear here.'}
                    </p>
                    <Link href={filtered ? '/companions' : '/companions/new'} className="btn btn-main mt-6">
                        {filtered ? 'Clear filters' : 'Make a companion'}
                    </Link>
                </div>
            )}
        </main>
    )
}

export default CompanionsLibrary

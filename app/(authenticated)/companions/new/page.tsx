import type { Metadata } from "next";
import CompanionForm from "@/components/CompanionForm";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { newCompanionPermissions } from "@/lib/actions/companion.actions";
import Link from "next/link";
import Voiceprint from "@/components/brand/Voiceprint";

export const metadata: Metadata = { title: "New companion" };

const text = (value?: string | string[]) => (typeof value === 'string' ? value.slice(0, 300) : undefined);

const NewCompanion = async ({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) => {
    const { userId } = await auth();
    if (!userId) redirect('/sign-in');

    const { topic, subject } = await searchParams;
    const canCreateCompanion = await newCompanionPermissions();

    return (
        <main className="page">
            {canCreateCompanion ? (
                <CompanionForm topic={text(topic)} subject={text(subject)} />
            ) : (
                <div className="mx-auto flex max-w-xl flex-col items-center text-center">
                    <Voiceprint seed="limit reached" className="w-52 opacity-50" />
                    <h1 className="page-title mt-8">Your shelf is full</h1>
                    <p className="mt-4 text-lg text-muted-foreground">
                        You have reached the companion limit on your plan. Upgrade to make more.
                    </p>
                    <Link href="/subscription" className="btn btn-lg btn-main mt-8">See plans</Link>
                </div>
            )}
        </main>
    )
}

export default NewCompanion

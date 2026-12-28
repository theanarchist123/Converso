import type { Metadata } from "next";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
    getUserCompanions,
    getUserSessions,
    getBookmarkedCompanions,
} from "@/lib/actions/companion.actions";
import Image from "next/image";
import JourneyTabs from "@/components/JourneyTabs";

export const metadata: Metadata = { title: "My Journey" };

const Profile = async () => {
    const user = await currentUser();
    if (!user) redirect("/sign-in");

    const companions = await getUserCompanions(user.id);
    const sessionHistory = await getUserSessions(user.id);
    const bookmarkedCompanions = await getBookmarkedCompanions(user.id);

    const subjectCount = new Set(companions.map((c: { subject?: string }) => c.subject)).size;

    const stats = [
        // The history query returns at most 10 lessons.
        { value: sessionHistory.length >= 10 ? '10+' : sessionHistory.length, label: 'Lessons played' },
        { value: companions.length, label: 'Companions made' },
        { value: subjectCount, label: 'Subjects explored' },
        { value: bookmarkedCompanions.length, label: 'Bookmarked' },
    ];

    return (
        <main className="page">
            <div className="flex flex-wrap items-center gap-6">
                <Image src={user.imageUrl} alt="" width={96} height={96} className="size-20 rounded-full sm:size-24" />
                <div className="min-w-0">
                    <h1 className="page-title break-words">{user.firstName} {user.lastName}</h1>
                    <p className="mt-2 break-all text-muted-foreground">{user.emailAddresses[0].emailAddress}</p>
                </div>
            </div>

            <dl className="mt-10 grid grid-cols-2 border-y lg:grid-cols-4">
                {stats.map(stat => (
                    <div key={stat.label} className="flex flex-col-reverse py-6 pr-4">
                        <dt className="text-muted-foreground">{stat.label}</dt>
                        <dd className="font-wide tabular-nums" style={{ fontSize: 'clamp(3rem, 7vw, 6rem)', lineHeight: 1 }}>{stat.value}</dd>
                    </div>
                ))}
            </dl>

            <JourneyTabs
                bookmarkedCompanions={bookmarkedCompanions as never}
                sessionHistory={sessionHistory as never}
                companions={companions}
            />
        </main>
    );
};

export default Profile;

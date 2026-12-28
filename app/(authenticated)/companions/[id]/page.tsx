import { getCompanion } from "@/lib/actions/companion.actions";
import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import CompanionComponent from "@/components/CompanionComponent";

interface CompanionSessionPageProps {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ continue?: string }>;
}

const CompanionSession = async ({ params, searchParams }: CompanionSessionPageProps) => {
    const { id } = await params;
    const { continue: continueSession } = await searchParams;
    const companion = await getCompanion(id);
    const user = await currentUser();

    const { name } = companion;

    if (!user) redirect('/sign-in');
    if (!name) redirect('/companions')

    const isDevelopment = process.env.NODE_ENV === 'development';
    const classroomSetting = process.env.NEXT_PUBLIC_VISUAL_CLASSROOM_ENABLED;
    const classroomEnabled = classroomSetting === 'true' || (isDevelopment && classroomSetting === undefined);

    return (
        <CompanionComponent
            key={id}
            {...companion}
            companionId={id}
            userName={user.firstName!}
            userImage={user.imageUrl!}
            continueFromSession={continueSession === 'true'}
            classroomEnabled={classroomEnabled}
            initialMode={classroomEnabled && isDevelopment ? 'classroom' : 'voice'}
        />
    )
}

export default CompanionSession

import Link from 'next/link'
import Voiceprint from '@/components/brand/Voiceprint'
import { subjectLook } from '@/lib/subjects'

interface JourneyCompanionCardProps {
    id: string
    name: string
    topic: string
    subject: string
    duration: number
}

const JourneyCompanionCard = ({ id, name, topic, subject, duration }: JourneyCompanionCardProps) => {
    const look = subjectLook(subject)
    return (
        <Link href={`/companions/${id}`} className="group block min-w-0">
            <span className="sleeve block aspect-square" style={{ '--c': look.color } as React.CSSProperties}>
                <span className="absolute left-[10%] top-[10%] w-[80%]">
                    <Voiceprint seed={name + topic} subject={subject} className="sleeve-disc block w-full" />
                </span>
            </span>
            <span className="mt-3 block truncate font-semibold group-hover:text-primary">{name}</span>
            <span className="block truncate text-[0.95rem] text-muted-foreground">{topic}</span>
            <span className="block text-[0.95rem] text-muted-foreground">{look.label} · {duration} min</span>
        </Link>
    )
}

export default JourneyCompanionCard

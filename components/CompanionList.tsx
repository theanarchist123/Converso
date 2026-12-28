import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import Voiceprint from "@/components/brand/Voiceprint";
import { subjectLook } from "@/lib/subjects";

interface ListedCompanion {
    id: string;
    name: string;
    topic: string;
    subject: string;
    duration: number;
}

interface CompanionsListProps {
    title: string;
    companions?: ListedCompanion[];
    classNames?: string;
}

/** Recent lessons, set like the track list on the back of a record. */
const CompanionList = ({ title, companions, classNames }: CompanionsListProps) => (
    <section className={cn('min-w-0', classNames)}>
        <h2 className="section-title mb-4">{title}</h2>
        {!companions?.length ? (
            <p className="border-t py-8 text-muted-foreground">
                No lessons yet. <Link href="/companions" className="font-semibold text-foreground underline underline-offset-4">Pick a companion</Link> and start talking.
            </p>
        ) : (
            <ul className="border-t">
                {companions.map(({ id, subject, name, topic, duration }, index) => (
                    <li key={`${id}-${index}`} className="border-b">
                        <Link href={`/companions/${id}`} className="group flex items-center gap-4 py-4 transition-colors hover:bg-card sm:px-3">
                            <Voiceprint seed={name + topic} subject={subject} rings={6} className="size-12 shrink-0 transition-transform duration-500 group-hover:rotate-90" />
                            <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold">{name}</span>
                                <span className="block truncate text-[0.95rem] text-muted-foreground">{topic}</span>
                            </span>
                            <span className="shrink-0 text-right text-[0.95rem] text-muted-foreground">
                                <span className="block font-semibold max-sm:hidden" style={{ color: subjectLook(subject).color }}>{subjectLook(subject).label}</span>
                                <span className="block tabular-nums">{duration} min</span>
                            </span>
                            <ArrowUpRight className="size-5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary max-sm:hidden" aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ul>
        )}
    </section>
)
export default CompanionList

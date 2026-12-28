"use client";

import type { CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { formUrlQuery, removeKeysFromUrlQuery } from "@jsmastery/utils";
import { subjects } from "@/constants";
import { subjectLook } from "@/lib/subjects";

const SubjectFilter = () => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const current = searchParams.get("subject") || "all";

    const choose = (subject: string) => {
        const params = searchParams.toString();
        router.push(subject === "all"
            ? removeKeysFromUrlQuery({ params, keysToRemove: ["subject"] })
            : formUrlQuery({ params, key: "subject", value: subject }), { scroll: false });
    };

    return (
        <div role="group" aria-label="Filter by subject" className="no-scrollbar flex max-w-full gap-2 overflow-x-auto p-1">
            {["all", ...subjects].map(subject => (
                <button key={subject} type="button" aria-pressed={current === subject} onClick={() => choose(subject)} className="chip"
                    style={subject === "all" ? undefined : { '--c': subjectLook(subject).color, '--c-ink': '#17111d' } as CSSProperties}>
                    {subject === "all" ? "All" : subjectLook(subject).label}
                </button>
            ))}
        </div>
    );
};

export default SubjectFilter;

'use client';

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { formUrlQuery, removeKeysFromUrlQuery } from "@jsmastery/utils";

const SearchInput = () => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const current = searchParams.get('topic') || '';
    const [query, setQuery] = useState(current);

    useEffect(() => {
        if (query === current) return;
        const timer = setTimeout(() => {
            const params = searchParams.toString();
            router.push(query
                ? formUrlQuery({ params, key: "topic", value: query })
                : removeKeysFromUrlQuery({ params, keysToRemove: ["topic"] }), { scroll: false });
        }, 400);
        return () => clearTimeout(timer);
    }, [query, current, router, searchParams]);

    return (
        <label className="relative block w-full sm:w-[340px]">
            <span className="sr-only">Search companions</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input type="search" placeholder="Search by name or topic" value={query}
                onChange={e => setQuery(e.target.value)} className="field !rounded-full !pl-11" />
        </label>
    )
}
export default SearchInput

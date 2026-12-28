'use client';

import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark } from "lucide-react";

const BookmarkFilter = () => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const isBookmarked = searchParams.get('bookmarked') === 'true';

    const toggle = () => {
        const params = new URLSearchParams(searchParams);
        if (isBookmarked) params.delete('bookmarked');
        else params.set('bookmarked', 'true');
        router.push(`/companions?${params.toString()}`, { scroll: false });
    };

    return (
        <button type="button" onClick={toggle} aria-pressed={isBookmarked} className="chip">
            <Bookmark className="size-4" fill={isBookmarked ? 'currentColor' : 'none'} aria-hidden="true" />
            Bookmarked
        </button>
    );
};

export default BookmarkFilter;

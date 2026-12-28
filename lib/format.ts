export function timeAgo(dateString: string) {
    const date = new Date(dateString);
    const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
    const days = Math.floor(hours / 24);
    if (days < 7) return days === 1 ? 'Yesterday' : `${days} days ago`;
    return date.toLocaleDateString(undefined, {
        day: 'numeric', month: 'short',
        ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
    });
}

export function monthOf(dateString: string) {
    return new Date(dateString).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

/** "NIKHIL" reads as shouting in a greeting; mixed-case names are left exactly as typed. */
export function greetingName(name?: string | null) {
    if (!name) return '';
    return name.length > 3 && name === name.toUpperCase() ? name[0] + name.slice(1).toLowerCase() : name;
}

export function plural(count: number, one: string, many = `${one}s`) {
    return `${count} ${count === 1 ? one : many}`;
}

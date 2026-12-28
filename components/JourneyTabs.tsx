'use client'

import { useState } from 'react'
import LearningLogForm from '@/components/LearningLogForm'
import LearningLogDisplay from '@/components/LearningLogDisplay'
import JourneyCompanionCard from '@/components/JourneyCompanionCard'

interface Companion {
    id: string
    name: string
    topic: string
    subject: string
    duration: number
}

interface JourneyTabsProps {
    bookmarkedCompanions: Companion[]
    sessionHistory: Companion[]
    companions: Companion[]
}

const tabs = [
    { key: 'bookmarks', label: 'Bookmarks' },
    { key: 'sessions', label: 'Recent sessions' },
    { key: 'companions', label: 'My companions' },
    { key: 'logs', label: 'Learning logs' },
]

export default function JourneyTabs({ bookmarkedCompanions, sessionHistory, companions }: JourneyTabsProps) {
    const [activeTab, setActiveTab] = useState('bookmarks')
    const [logVersion, setLogVersion] = useState(0)

    const lists: Record<string, { items: Companion[]; empty: string }> = {
        bookmarks: { items: bookmarkedCompanions, empty: 'Bookmark a companion and it will sit here.' },
        sessions: { items: sessionHistory, empty: 'Finish a lesson and it will show up here.' },
        companions: { items: companions, empty: 'Make your first companion to get started.' },
    }
    const list = lists[activeTab]

    return (
        <section className="mt-10">
            <div role="tablist" aria-label="Your library" className="no-scrollbar flex gap-2 overflow-x-auto p-1">
                {tabs.map(tab => (
                    <button key={tab.key} type="button" role="tab" id={`tab-${tab.key}`} aria-selected={activeTab === tab.key}
                        aria-controls="journey-panel" onClick={() => setActiveTab(tab.key)}
                        className="chip aria-selected:border-foreground aria-selected:bg-foreground aria-selected:text-background">
                        {tab.label}
                    </button>
                ))}
            </div>

            <div role="tabpanel" id="journey-panel" aria-labelledby={`tab-${activeTab}`} className="mt-8">
                {activeTab === 'logs' ? (
                    <div className="grid gap-6">
                        <LearningLogForm onSave={() => setLogVersion(v => v + 1)} />
                        <LearningLogDisplay key={logVersion} limit={10} />
                    </div>
                ) : list.items.length === 0 ? (
                    <p className="border-y py-16 text-center text-muted-foreground">{list.empty}</p>
                ) : (
                    <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
                        {list.items.map((item, index) => (
                            <JourneyCompanionCard key={`${item.id}-${index}`} {...item} />
                        ))}
                    </div>
                )}
            </div>
        </section>
    )
}

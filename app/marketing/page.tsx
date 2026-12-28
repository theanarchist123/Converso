import LessonScene from '@/components/marketing/LessonScene'
import LessonShelf from '@/components/marketing/LessonShelf'
import MarketingFooter from '@/components/marketing/MarketingFooter'
import MarketingNav from '@/components/marketing/MarketingNav'
import RecordStage from '@/components/marketing/RecordStage'
import SayItBack from '@/components/marketing/SayItBack'

export default function LandingPage() {
    return (
        // The landing page is always dark, whatever theme the app is in.
        <div className="dark bg-background text-foreground [color-scheme:dark]">
            <MarketingNav />
            <main>
                <RecordStage />
                <SayItBack />
                <LessonScene />
                <LessonShelf />
            </main>
            <MarketingFooter />
        </div>
    )
}

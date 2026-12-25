import Benefits from '@/components/Home/Benefits';
import { requireGuestAccess } from '@/lib/api/auth';
import ClosingCta from '@/components/Home/ClosingCta';
import CounselorShowcase from '@/components/Home/CounselorShowcase';
import CrisisNotice from '@/components/Home/CrisisNotice';
import ForProfessionals from '@/components/Home/ForProfessionals';
import Hero from '@/components/Home/Hero';
import HowItWorks from '@/components/Home/HowItWorks';
import TrustHighlights from '@/components/Home/TrustHighlights';

export default async function Home() {
    await requireGuestAccess();
    return (
        <>
            <Hero />
            <TrustHighlights />
            <HowItWorks />
            <Benefits />
            <CounselorShowcase />
            <ForProfessionals />
            <ClosingCta />
            <CrisisNotice />
        </>
    );
}

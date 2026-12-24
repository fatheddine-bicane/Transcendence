import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { Link } from '@/i18n/navigation';

type LegalSection = {
    title: string;
    body: string;
};

type LegalDocumentPageProps = {
    eyebrow: string;
    title: string;
    lastUpdated: string;
    intro: string;
    backHomeLabel: string;
    crossLinkLabel: string;
    crossLinkHref: '/privacy' | '/terms';
    sections: readonly LegalSection[];
};

function LegalDocumentPage({
    eyebrow,
    title,
    lastUpdated,
    intro,
    backHomeLabel,
    crossLinkLabel,
    crossLinkHref,
    sections,
}: LegalDocumentPageProps) {
    return (
        <section className="bg-background py-12 md:py-16">
            <div className="mx-auto max-w-4xl px-4 md:px-6 lg:px-8">
                <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                    <Link
                        href="/"
                        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm font-medium transition-colors"
                    >
                        <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden />
                        {backHomeLabel}
                    </Link>

                    <Link
                        href={crossLinkHref}
                        className="text-primary hover:text-primary/80 inline-flex items-center gap-1.5 text-sm font-medium transition-colors"
                    >
                        {crossLinkLabel}
                        <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                    </Link>
                </div>

                <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-black/5 sm:p-10">
                    <div className="border-b border-black/5 pb-6">
                        <span className="bg-primary-lighter text-primary inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold">
                            <ShieldCheck className="size-3.5" aria-hidden />
                            {eyebrow}
                        </span>
                        <h1 className="text-input mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                            {title}
                        </h1>
                        <p className="text-muted-foreground mt-2 text-xs font-medium">
                            {lastUpdated}
                        </p>
                        <p className="text-foreground mt-4 text-base leading-7">{intro}</p>
                    </div>

                    <div className="mt-8 space-y-8">
                        {sections.map((section) => (
                            <article key={section.title} className="space-y-2">
                                <h2 className="text-input text-lg font-semibold">
                                    {section.title}
                                </h2>
                                <p className="text-foreground text-sm leading-7 sm:text-base">
                                    {section.body}
                                </p>
                            </article>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}

export { LegalDocumentPage };

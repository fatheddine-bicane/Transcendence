import { getTranslations } from 'next-intl/server';
import { LegalDocumentPage } from '@/components/Legal/LegalDocumentPage';

const TERMS_SECTIONS = ['scope', 'accounts', 'appointments', 'liability'] as const;

export default async function TermsPage() {
    const t = await getTranslations('termsPage');

    return (
        <LegalDocumentPage
            eyebrow={t('eyebrow')}
            title={t('title')}
            lastUpdated={t('lastUpdated')}
            intro={t('intro')}
            backHomeLabel={t('backHome')}
            crossLinkLabel={t('crossLinkLabel')}
            crossLinkHref="/privacy"
            sections={TERMS_SECTIONS.map((key) => ({
                title: t(`sections.${key}.title`),
                body: t(`sections.${key}.body`),
            }))}
        />
    );
}

import { getTranslations } from 'next-intl/server';
import { LegalDocumentPage } from '@/components/Legal/LegalDocumentPage';

const PRIVACY_SECTIONS = ['collection', 'usage', 'security', 'retention'] as const;

export default async function PrivacyPage() {
    const t = await getTranslations('privacyPage');

    return (
        <LegalDocumentPage
            eyebrow={t('eyebrow')}
            title={t('title')}
            lastUpdated={t('lastUpdated')}
            intro={t('intro')}
            backHomeLabel={t('backHome')}
            crossLinkLabel={t('crossLinkLabel')}
            crossLinkHref="/terms"
            sections={PRIVACY_SECTIONS.map((key) => ({
                title: t(`sections.${key}.title`),
                body: t(`sections.${key}.body`),
            }))}
        />
    );
}

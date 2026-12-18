import { getTranslations } from 'next-intl/server';

async function CounselorDashboard() {
    const t = await getTranslations('dashboardPage.counselor');

    return (
        <main className="flex flex-1 flex-col gap-3">
            <h1 className="font-jakarta text-neutral-light text-3xl font-semibold tracking-tight">
                {t('title')}
            </h1>
            <p className="text-foreground max-w-2xl text-base leading-7">{t('description')}</p>
        </main>
    );
}

export { CounselorDashboard };

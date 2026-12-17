import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { requirePatientAccess } from '@/lib/api/auth';

async function CounselorsLayout({ children }: LayoutProps<'/[locale]/dashboard/counselors'>) {
    await requirePatientAccess();

    const t = await getTranslations('counselorsPage');

    return (
        <div className="space-y-6">
            <header className="flex flex-col gap-3">
                <p className="bg-primary-lighter text-primary-light inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium tracking-[0.02em]">
                    <Image
                        src="/icons/cndp-shield.svg"
                        alt=""
                        width={12}
                        height={15}
                        className="shrink-0"
                        aria-hidden
                    />
                    {t('badge')}
                </p>
                <h1 className="font-jakarta text-neutral-light text-4xl font-semibold tracking-tight">
                    {t('title')}
                </h1>
                <p className="text-foreground max-w-3xl text-lg leading-7">{t('description')}</p>
            </header>
            {children}
        </div>
    );
}

export default CounselorsLayout;

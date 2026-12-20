import type { LucideIcon } from 'lucide-react';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';

type OnboardingSectionCardProps = {
    eyebrow: string;
    title: string;
    description?: string;
    icon: LucideIcon;
    children: React.ReactNode;
};

function OnboardingSectionCard({
    eyebrow,
    title,
    description,
    icon: Icon,
    children,
}: OnboardingSectionCardProps) {
    return (
        <Card className="border-0 shadow-xs">
            <CardHeader className="gap-1">
                <span className="text-secondary text-[11px] font-semibold tracking-[0.05em] uppercase">
                    {eyebrow}
                </span>
                <CardTitle className="text-xl">{title}</CardTitle>
                {description && <CardDescription>{description}</CardDescription>}
                <CardAction>
                    <Icon className="text-secondary size-5 shrink-0" aria-hidden />
                </CardAction>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">{children}</CardContent>
        </Card>
    );
}

export { OnboardingSectionCard };

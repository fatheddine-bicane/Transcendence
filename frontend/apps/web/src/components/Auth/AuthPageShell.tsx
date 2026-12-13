import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@repo/ui/components/ui/card';

type AuthPageShellProps = {
    title: string;
    description?: string;
    children: React.ReactNode;
    footer?: React.ReactNode;
};

function AuthPageShell({ title, description, children, footer }: AuthPageShellProps) {
    return (
        <section className="bg-accent w-full py-10 lg:py-16">
            <div className="mx-auto w-full max-w-md px-4 md:px-6">
                <Card className="relative gap-3 sm:py-10 sm:[--card-spacing:--spacing(8)]">
                    <CardHeader className="relative">
                        <CardTitle className="text-[1.875rem] leading-9.5">{title}</CardTitle>
                        {description ? (
                            <CardDescription className="text-base">{description}</CardDescription>
                        ) : null}
                    </CardHeader>
                    <CardContent className="relative">{children}</CardContent>
                    {footer ? (
                        <CardFooter className="relative flex-col items-stretch pt-2">
                            {footer}
                        </CardFooter>
                    ) : null}
                </Card>
            </div>
        </section>
    );
}

export { AuthPageShell };
export type { AuthPageShellProps };

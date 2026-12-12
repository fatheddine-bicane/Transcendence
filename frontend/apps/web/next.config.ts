import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { env } from '@/lib/env';

const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
    output: 'standalone',
    serverExternalPackages: ['pino', 'pino-pretty'],
    /* config options here */
    cacheComponents: true,
    partialPrefetching: true,
    reactCompiler: true,
    transpilePackages: ['@repo/api', '@repo/constants', '@repo/logger', '@repo/ui'],
    turbopack: {
        rules: {
            '*.css': {
                loaders: ['@tailwindcss/turbopack'],
                as: '*.css',
            },
        },
    },
    async rewrites() {
        return [
            {
                source: '/auth/refresh',
                destination: `${env.API_URL}/auth/refresh`,
            },
        ];
    },
};

export default withNextIntl(nextConfig);

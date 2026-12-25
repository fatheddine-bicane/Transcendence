import type { NextConfig } from 'next';
import { env } from '@/lib/env';

const nextConfig: NextConfig = {
    output: 'standalone',
    allowedDevOrigins: ['127.0.0.1'],
    serverExternalPackages: ['pino', 'pino-pretty'],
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

export default nextConfig;

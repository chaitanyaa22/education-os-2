import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  rewrites: async () => {
    return {
      beforeFiles: [
        {
          source: '/api/:path*',
          destination: 'http://localhost:4000/:path*',
        },
      ],
    };
  },
};

export default nextConfig;

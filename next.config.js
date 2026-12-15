const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: 'https', hostname: 'avatars.githubusercontent.com', pathname: '/**' },
    ],
  },
  // Renamed from experimental.serverComponentsExternalPackages in Next 15
  serverExternalPackages: ['mongodb'],
  async headers() {
    // The app is served and consumed from one origin: browsers only ever call
    // /api on this same host. Framing it elsewhere and answering every origin
    // turned the whole CRM into a clickjacking and token-replay target, so the
    // wildcard CORS and "frame anything" headers are gone.
    const headers = [
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Content-Security-Policy', value: "frame-ancestors 'self';" },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
      { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
    ];
    // Only widen CORS when someone deliberately names the allowed origins.
    // A wildcard value is ignored: this app is same-origin, and answering every
    // origin lets any page replay a token it gets hold of.
    const allowedOrigins = (process.env.CORS_ORIGINS || '').trim();
    if (allowedOrigins && allowedOrigins !== '*') {
      headers.push(
        { key: 'Access-Control-Allow-Origin', value: allowedOrigins },
        { key: 'Access-Control-Allow-Methods', value: 'GET, POST, PUT, DELETE, OPTIONS' },
        { key: 'Access-Control-Allow-Headers', value: 'Authorization, Content-Type, X-Org-Id' },
        { key: 'Vary', value: 'Origin' }
      );
    }
    return [{ source: '/:path*', headers }];
  },
};

module.exports = nextConfig;

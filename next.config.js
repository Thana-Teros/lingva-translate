const withPWA = require("next-pwa");
const defaultCache = require("next-pwa/cache");

module.exports = withPWA({
    env: {
        LT_CHAR_LIMIT: process.env.LT_CHAR_LIMIT || "-1",
        LINGVA_DOCUMENT_MIB: process.env.LINGVA_DOCUMENT_MIB || "20"
    },
    ...(process.env.LINGVA_BUILD_CPUS ? { experimental: { cpus: Number(process.env.LINGVA_BUILD_CPUS) } } : {}),
    async headers() {
        return [
            {
                source: "/(.*)",
                headers: [
                    {
                        key: "Permissions-Policy",
                        value: "interest-cohort=()"
                    },
                    { key: "X-Content-Type-Options", value: "nosniff" },
                    { key: "X-Frame-Options", value: "SAMEORIGIN" },
                    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }
                ]
            }
        ]
    }
});

// next-pwa 5 reads this option from the webpack context. Next.js 15 validates
// top-level configuration keys, so provide it only to the plugin's hook.
const pwaWebpack = module.exports.webpack;
delete module.exports.pwa;
module.exports.webpack = (config, options) => {
    options.config.pwa = {
        dest: "public",
        runtimeCaching: [
            {
                urlPattern: ({ url, request }) => url.origin === self.origin &&
                    (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/data/") ||
                     (request.mode === "navigate" && url.pathname !== "/")),
                handler: "NetworkOnly"
            },
            ...defaultCache
        ]
    };
    return pwaWebpack(config, options);
};

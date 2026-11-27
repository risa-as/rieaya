import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // نظام إداري: كل الصفحات ديناميكية وخاصة بالمستخدم، لذلك لا نستخدم Cache Components.
  serverExternalPackages: ["pg", "@prisma/adapter-pg"],
  experimental: {
    serverActions: {
      // رفع صور الأدوية والمرضى وشعار الصيدلية (حتى 8MB للصورة + هامش لبقية حقول النموذج)
      bodySizeLimit: "10mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

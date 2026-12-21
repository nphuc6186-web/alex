/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['@remotion/bundler', '@remotion/renderer', '@remotion/cli'],
};

module.exports = nextConfig;

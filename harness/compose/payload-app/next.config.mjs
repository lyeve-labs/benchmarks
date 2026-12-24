import { withPayload } from '@payloadcms/next/withPayload';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // This is a throwaway benchmark app, not a codebase we ship. Skip the type-check
  // at build time: it adds minutes and isn't what we're testing. The
  // `@payload-config` import resolves through the paths in tsconfig.json.
  typescript: { ignoreBuildErrors: true },
};

export default withPayload(nextConfig);

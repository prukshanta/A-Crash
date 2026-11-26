/** @type {import('next').NextConfig} */
const nextConfig = {
  // The game owns the DOM (canvas + HUD) and starts once; StrictMode's double-mount in dev would try to start it twice.
  reactStrictMode: false,
};
export default nextConfig;

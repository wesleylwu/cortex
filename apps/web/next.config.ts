export default {
  devIndicators: false,
  async redirects() {
    return [{ source: "/", destination: "/account", permanent: false }];
  },
  async rewrites() {
    return [
      "/home",
      "/library",
      "/courses",
      "/courses/:id",
      "/folders",
      "/folders/:id",
      "/create",
      "/guides/:id",
    ].map((source) => ({ source, destination: "/account" }));
  },
};

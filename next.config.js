/** @type {import("next").NextConfig} */
module.exports = {
  async rewrites() {
    return [
      {
        source: "/harbour-signal-flags",
        destination: "/assets/harbour-signal-flags/index.html",
      },
    ];
  },
};

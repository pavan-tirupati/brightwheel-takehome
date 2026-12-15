module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: "#eef0fb", 100: "#dfe2f7", 500: "#6470d6", 600: "#5762cf", 700: "#4652b8", 900: "#262d6b", sky: "#418dd0", violet: "#5e54d2" },
        line: "#eaecef",
      },
    },
  },
  plugins: [],
};

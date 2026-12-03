import dx from "@eoussama/dx";



export default dx(
  {
    svelte: true,
  },
  {
    // Text comes from ~/lib/i18n, which follows the language picked in the settings; `#i18n` only knows the browser's.
    files: ["src/**"],
    rules: {
      "no-restricted-imports": ["error", { paths: [{ name: "#i18n", message: "Import i18n from ~/lib/i18n, which follows the language picked in the settings." }] }],
    },
  },
);

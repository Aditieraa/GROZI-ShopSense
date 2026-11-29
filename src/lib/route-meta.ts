export const pageMeta = (title: string, description: string) => ({
  meta: [
    { title: "GROZI | Smart Inventory" },
    { name: "description", content: description },
    { property: "og:title", content: `GROZI | ${title}` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});

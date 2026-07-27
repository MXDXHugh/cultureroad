import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "艺途 CulturePath",
    short_name: "艺途",
    description: "艺术、文化、创意与遗产行业求职招聘平台",
    start_url: "/",
    display: "standalone",
    background_color: "#f3efe6",
    theme_color: "#b53d2a",
    lang: "zh-CN",
  };
}

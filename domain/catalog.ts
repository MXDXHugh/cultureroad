export type LocalizedOption = {
  id: string;
  slug: string;
  zh: string;
  en: string;
  order: number;
};

export const ORGANIZATION_DISCIPLINES: LocalizedOption[] = [
  ["visual-arts-craft", "视觉艺术与工艺", "Visual arts & craft"],
  ["museums-galleries-heritage", "博物馆、画廊与遗产", "Museums, galleries & heritage"],
  ["public-art", "公共艺术", "Public art"],
  ["theatre-performing-arts", "剧场与表演艺术", "Theatre & performing arts"],
  ["dance", "舞蹈", "Dance"],
  ["music-sound", "音乐与声音", "Music & sound"],
  ["film-tv-moving-image", "电影、电视与影像", "Film, television & moving image"],
  ["photography", "摄影", "Photography"],
  ["design-advertising", "设计与广告", "Design & advertising"],
  ["digital-interactive-games", "数字媒体、互动与游戏", "Digital media, interactive & games"],
  ["literature-publishing-editorial", "文学、出版与编辑", "Literature, publishing & editorial"],
  ["libraries-archives", "图书馆与档案", "Libraries & archives"],
  ["architecture-spatial-exhibition", "建筑、空间与展览", "Architecture, spatial & exhibition"],
  ["arts-education", "艺术教育", "Arts education"],
  ["festivals-events-cultural-tourism", "节庆、活动与文化旅游", "Festivals, events & cultural tourism"],
  ["cultural-policy-research-funding", "文化政策、研究与资助", "Cultural policy, research & funding"],
  ["arts-service-organizations", "艺术服务机构", "Arts service organizations"],
  ["interdisciplinary-creative-practice", "跨学科创意实践", "Interdisciplinary creative practice"],
].map(([slug, zh, en], index) => ({ id: `disc-${index + 1}`, slug, zh, en, order: index + 1 }));

export const JOB_FUNCTIONS: LocalizedOption[] = [
  ["artistic-practice", "艺术创作", "Artistic practice"],
  ["curatorial-exhibitions", "策展与展览", "Curatorial & exhibitions"],
  ["collections-archives-research", "藏品、档案与研究", "Collections, archives & research"],
  ["conservation-restoration", "文物保护与修复", "Conservation & restoration"],
  ["arts-learning-public-programmes", "艺术教育与公共项目", "Arts learning & public programmes"],
  ["production-stage-technical", "制作、舞台与技术", "Production, stage & technical"],
  ["design-brand-visual-communication", "设计、品牌与视觉传播", "Design, brand & visual communication"],
  ["digital-product-interactive-games", "数字产品、互动与游戏", "Digital product, interactive & games"],
  ["film-photo-content", "影像、摄影与内容制作", "Film, photography & content production"],
  ["writing-editing-publishing", "写作、编辑与出版", "Writing, editing & publishing"],
  ["project-event-management", "项目与活动管理", "Project & event management"],
  ["marketing-pr-communications", "市场、公关与传播", "Marketing, PR & communications"],
  ["development-fundraising-sponsorship", "发展、筹款与赞助", "Development, fundraising & sponsorship"],
  ["audience-community-membership", "观众、社区与会员服务", "Audience, community & membership"],
  ["ticketing-front-of-house-retail", "票务、前台与零售", "Ticketing, front of house & retail"],
  ["administration-people-finance", "行政、人力与财务", "Administration, people & finance"],
  ["leadership-strategy-governance", "领导、战略与治理", "Leadership, strategy & governance"],
  ["internships-entry-level", "实习与初级机会", "Internships & entry-level"],
].map(([slug, zh, en], index) => ({ id: `func-${index + 1}`, slug, zh, en, order: index + 1 }));

export const EMPLOYMENT_TYPES = [
  ["full_time", "全职", "Full-time"],
  ["part_time", "兼职", "Part-time"],
  ["fixed_term", "固定期限", "Fixed-term"],
  ["contract", "合同", "Contract"],
  ["temporary", "临时", "Temporary"],
  ["seasonal", "季节", "Seasonal"],
  ["freelance", "自由职业", "Freelance"],
  ["paid_internship", "带薪实习", "Paid internship"],
] as const;

export const EXPERIENCE_LEVELS = [
  ["entry", "入门", "Entry"],
  ["junior", "初级", "Junior"],
  ["mid", "中级", "Mid-level"],
  ["senior", "高级", "Senior"],
  ["manager", "主管", "Manager"],
  ["director", "负责人 / 高管", "Director / Executive"],
] as const;

export const WORK_MODES = [
  ["onsite", "现场", "On-site"],
  ["hybrid", "混合", "Hybrid"],
  ["remote", "远程", "Remote"],
] as const;

export const PAY_PERIODS = [
  ["hour", "小时", "hour"],
  ["month", "月", "month"],
  ["year", "年", "year"],
  ["project", "项目", "project"],
] as const;

const intrinsicallyCulturalFunctionIds = new Set(
  Array.from({ length: 10 }, (_, index) => `func-${index + 1}`),
);
const explicitCultureContext =
  /(艺术|文化|创意|策展|展览|博物馆|遗产|出版|影像|剧场|舞蹈|音乐|档案|art|cultur|creative|curat|museum|heritage|publishing|film|theatre|dance|music|archive)/i;

export function isCulturalFunctionForNonCulturalOrganization(
  functionId: string,
  text: string,
) {
  return (
    intrinsicallyCulturalFunctionIds.has(functionId) ||
    (functionId === "func-11" && explicitCultureContext.test(text))
  );
}

export function optionLabel(
  options: readonly (readonly [string, string, string])[],
  value: string,
  locale: "zh-CN" | "en",
) {
  const option = options.find(([id]) => id === value);
  return option ? option[locale === "en" ? 2 : 1] : value;
}

export function catalogLabel(
  options: LocalizedOption[],
  value: string,
  locale: "zh-CN" | "en",
) {
  const option = options.find((item) => item.id === value || item.slug === value);
  return option ? option[locale === "en" ? "en" : "zh"] : value;
}

export type DemoOrganization = {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
  disciplineId: string;
  type: string;
  size: string;
  country: string;
  city: string;
  website: string;
  summary: string;
  mission: string;
  accessibility: string;
};

export type DemoJob = {
  id: string;
  slug: string;
  organizationId: string;
  title: string;
  functionId: string;
  employmentType: string;
  experienceLevel: string;
  country: string;
  city: string;
  workMode: "onsite" | "hybrid" | "remote";
  weeklyHours: number;
  salaryMin: number;
  salaryMax: number;
  currency: string;
  payPeriod: "hour" | "month" | "year" | "project";
  publishedAt: string;
  applicationDeadline: string;
  expectedStartDate: string;
  summary: string;
  responsibilities: string;
  requirements: string;
  preferredQualifications: string;
  benefits: string;
  skills: string[];
  applicationMethod: "internal" | "external_url" | "email";
  hiringProcess: string;
  visaSupport: boolean;
  accessibilitySupport: string;
  ediStatement: string;
  featured: boolean;
};

export const DEMO_ORGANIZATIONS: DemoOrganization[] = [
  {
    id: "org-fold",
    slug: "fold-contemporary-demo",
    name: "折页当代艺术中心（Demo）",
    nameEn: "Fold Contemporary (Demo)",
    disciplineId: "disc-2",
    type: "非营利艺术机构",
    size: "11–50",
    country: "中国",
    city: "上海",
    website: "https://example.org/fold-contemporary",
    summary:
      "一间虚构的非营利当代艺术空间，围绕新媒体实践、研究型展览与公众学习开展项目。本页面为产品演示数据。",
    mission:
      "通过长期研究、开放合作和可进入的公共项目，让不同背景的创作者与观众共同参与当代文化讨论。",
    accessibility:
      "演示说明：场馆主入口无台阶，可预约手语翻译与安静参观时段；面试可提供线上或线下选择。",
  },
  {
    id: "org-echo",
    slug: "echo-stage-lab-demo",
    name: "回声剧场实验室（Demo）",
    nameEn: "Echo Stage Lab (Demo)",
    disciplineId: "disc-4",
    type: "独立表演艺术机构",
    size: "11–50",
    country: "中国",
    city: "成都",
    website: "https://example.org/echo-stage-lab",
    summary:
      "一间虚构的跨学科表演艺术制作机构，与导演、舞者、声音艺术家和舞台技术团队共同开发新作品。",
    mission: "为实验性现场创作提供稳定、尊重劳动且可持续的制作环境。",
    accessibility:
      "演示说明：排练空间设有无障碍卫生间；可为面试与入职提供合理便利安排。",
  },
  {
    id: "org-mist",
    slug: "mist-harbour-archive-demo",
    name: "岚港影像档案馆（Demo）",
    nameEn: "Mist Harbour Moving Image Archive (Demo)",
    disciplineId: "disc-12",
    type: "独立档案与研究机构",
    size: "1–10",
    country: "新加坡",
    city: "Singapore",
    website: "https://example.org/mist-harbour",
    summary:
      "一个虚构的区域影像档案项目，关注独立电影、口述史、数字保存与研究者访问。",
    mission: "保存容易被忽视的影像记忆，并以尊重创作者权利的方式促进研究与公共使用。",
    accessibility: "演示说明：远程优先招聘，可提供文字版面试题和延长作答时间。",
  },
  {
    id: "org-northstar",
    slug: "northstar-technology-demo",
    name: "北辰协作科技（Demo）",
    nameEn: "Northstar Collaboration Tech (Demo)",
    disciplineId: "disc-10",
    type: "科技企业",
    size: "51–200",
    country: "中国",
    city: "深圳",
    website: "https://example.org/northstar",
    summary:
      "一家虚构的协作软件公司。该组织不属于文化行业，因此只能发布职责本身明确属于艺术、创意或文化职能的职位。",
    mission: "让跨地域团队更清晰、更包容地协作。",
    accessibility: "演示说明：支持远程面试、字幕与屏幕阅读器友好材料。",
  },
];

export const DEMO_JOBS: DemoJob[] = [
  {
    id: "job-curatorial-producer",
    slug: "curatorial-producer-fold-demo",
    organizationId: "org-fold",
    title: "策展制作人 Curatorial Producer（Demo）",
    functionId: "func-2",
    employmentType: "full_time",
    experienceLevel: "mid",
    country: "中国",
    city: "上海",
    workMode: "hybrid",
    weeklyHours: 40,
    salaryMin: 180000,
    salaryMax: 240000,
    currency: "CNY",
    payPeriod: "year",
    publishedAt: "2026-07-24T02:00:00.000Z",
    applicationDeadline: "2026-08-28T10:00:00.000Z",
    expectedStartDate: "2026-10-12",
    summary:
      "与艺术总监、艺术家和制作伙伴共同推进两项研究型展览，从早期研究、预算与时间表到布展、公共项目和结项评估。",
    responsibilities:
      "统筹展览制作计划、预算和风险登记；协调艺术家、借展方、设计与技术供应商；维护双语项目文档；参与公众项目策划；确保合同、保险、运输与无障碍要求被落实。",
    requirements:
      "三年以上展览或文化项目制作经验；能够管理多方协作、预算和复杂时间线；中英文书面与口头沟通能力；理解艺术家权益、合理便利与安全制作实践。",
    preferredQualifications:
      "有新媒体作品安装、国际运输或公共项目经验；熟悉基础版权与借展流程。",
    benefits:
      "五险一金；年度学习预算；每周一天远程工作；加班调休；心理健康支持。",
    skills: ["展览制作", "预算管理", "艺术家联络", "双语沟通"],
    applicationMethod: "internal",
    hiringProcess: "材料初审 → 45 分钟线上交流 → 带薪案例讨论 → 最终面谈。可申请无障碍安排。",
    visaSupport: false,
    accessibilitySupport: "可提供线上面试、实时字幕、延长案例准备时间或其他合理便利。",
    ediStatement: "我们欢迎不同年龄、性别、残障经验、文化与教育背景的申请者。",
    featured: true,
  },
  {
    id: "job-archive-metadata",
    slug: "moving-image-metadata-specialist-demo",
    organizationId: "org-mist",
    title: "影像元数据与数字保存专员（Demo）",
    functionId: "func-3",
    employmentType: "fixed_term",
    experienceLevel: "junior",
    country: "新加坡",
    city: "Singapore",
    workMode: "remote",
    weeklyHours: 32,
    salaryMin: 4200,
    salaryMax: 5600,
    currency: "SGD",
    payPeriod: "month",
    publishedAt: "2026-07-22T03:30:00.000Z",
    applicationDeadline: "2026-08-20T09:00:00.000Z",
    expectedStartDate: "2026-09-21",
    summary:
      "为区域独立影像收藏建立一致、可检索且尊重权利信息的元数据，并参与数字文件检查、迁移与研究者访问工作。",
    responsibilities:
      "整理片目与权利元数据；执行校验和检查与文件清单维护；记录数字迁移流程；协助研究者检索；与捐赠者确认名称、语种和使用限制。",
    requirements:
      "理解档案描述或图书馆元数据基础；能够细致处理表格与结构化数据；具备英文工作能力；尊重敏感文化材料与访问限制。",
    preferredQualifications: "了解 PBCore、Dublin Core、PREMIS 或基础命令行文件校验工具。",
    benefits: "远程优先；设备补贴；每周四天工作制；专业培训经费。",
    skills: ["元数据", "数字保存", "档案描述", "研究服务"],
    applicationMethod: "internal",
    hiringProcess: "书面材料 → 结构化线上面试 → 推荐人核验。",
    visaSupport: false,
    accessibilitySupport: "提供文字版问题，可使用摄像头关闭的面试方式。",
    ediStatement: "我们尤其鼓励对区域影像史有生活经验或社群联系的申请者。",
    featured: false,
  },
  {
    id: "job-stage-technician",
    slug: "stage-technician-echo-demo",
    organizationId: "org-echo",
    title: "舞台技术员 / 灯光方向（Demo）",
    functionId: "func-6",
    employmentType: "full_time",
    experienceLevel: "junior",
    country: "中国",
    city: "成都",
    workMode: "onsite",
    weeklyHours: 40,
    salaryMin: 100000,
    salaryMax: 140000,
    currency: "CNY",
    payPeriod: "year",
    publishedAt: "2026-07-20T01:00:00.000Z",
    applicationDeadline: "2026-08-16T10:00:00.000Z",
    expectedStartDate: "2026-09-15",
    summary:
      "加入小型制作团队，负责排练、演出和巡演中的灯光系统准备、操作与维护，并参与安全、节能和设备可访问性改进。",
    responsibilities:
      "根据灯光图完成搭建与调试；操作控台；执行设备检查；记录技术变更；与舞台监督、声音与场地团队协调；遵守高空、用电与搬运安全要求。",
    requirements:
      "有剧场、演出或活动灯光基础经验；能阅读基础灯光图；具备安全意识和团队沟通能力；可参与排班及少量巡演。",
    preferredQualifications: "熟悉 ETC 或 MA 控台；有低压电工或高空作业相关培训。",
    benefits: "五险一金；演出补贴；夜班交通；年度体检；技术培训。",
    skills: ["舞台灯光", "控台操作", "演出安全", "技术文档"],
    applicationMethod: "internal",
    hiringProcess: "材料筛选 → 技术交流 → 场地参观与实操（不超过 60 分钟，不承担生产性工作）。",
    visaSupport: false,
    accessibilitySupport: "可提前提供场地图、文字版流程，并就岗位核心体力要求讨论合理便利。",
    ediStatement: "我们以岗位实际职责评估申请者，不要求与工作无关的个人信息。",
    featured: false,
  },
  {
    id: "job-brand-designer",
    slug: "visual-brand-designer-northstar-demo",
    organizationId: "org-northstar",
    title: "视觉品牌设计师（文化合作方向，Demo）",
    functionId: "func-7",
    employmentType: "full_time",
    experienceLevel: "mid",
    country: "中国",
    city: "深圳",
    workMode: "hybrid",
    weeklyHours: 40,
    salaryMin: 240000,
    salaryMax: 330000,
    currency: "CNY",
    payPeriod: "year",
    publishedAt: "2026-07-19T04:00:00.000Z",
    applicationDeadline: "2026-08-31T10:00:00.000Z",
    expectedStartDate: "2026-10-19",
    summary:
      "为公司与文化机构共同开展的数字公共项目建立视觉系统，涵盖编辑设计、活动传播、无障碍数字素材与合作方工具包。",
    responsibilities:
      "从研究与概念开始建立视觉方向；设计中英双语编辑与数字传播材料；维护组件和模板；与文化合作伙伴、内容与产品团队共同评审；确保 WCAG 对比度和可读性。",
    requirements:
      "三年以上视觉或品牌设计经验；作品集体现概念、版式与跨媒介系统能力；能清晰说明设计决策；理解无障碍设计与版权合规。",
    preferredQualifications: "有文化、教育或公共项目经验；熟悉基础动效与网页实现。",
    benefits: "五险一金；混合办公；年度创作假；学习经费；补充医疗。",
    skills: ["视觉系统", "编辑设计", "无障碍设计", "品牌治理"],
    applicationMethod: "external_url",
    hiringProcess: "离开艺途后在招聘组织的演示申请页提交。本平台只记录外链已打开，不会记录为已申请。",
    visaSupport: true,
    accessibilitySupport: "面试可提供字幕、文字沟通或延长作业时间。",
    ediStatement: "欢迎非传统教育路径与跨行业背景的设计者。",
    featured: true,
  },
  {
    id: "job-audience-coordinator",
    slug: "audience-access-coordinator-fold-demo",
    organizationId: "org-fold",
    title: "观众与无障碍项目协调员（Demo）",
    functionId: "func-14",
    employmentType: "part_time",
    experienceLevel: "entry",
    country: "中国",
    city: "上海",
    workMode: "hybrid",
    weeklyHours: 24,
    salaryMin: 80,
    salaryMax: 110,
    currency: "CNY",
    payPeriod: "hour",
    publishedAt: "2026-07-18T02:00:00.000Z",
    applicationDeadline: "2026-08-14T10:00:00.000Z",
    expectedStartDate: "2026-09-07",
    summary:
      "协助设计和执行更可进入的观众体验，包括易读信息、安静时段、社群合作与活动反馈。",
    responsibilities:
      "维护参观信息；协调字幕、手语与安静时段；支持社群伙伴沟通；收集并整理反馈；协助前台培训。",
    requirements:
      "关注文化空间的公平进入；沟通细致；能处理基本排期与文档；无需特定学历或既往艺术机构经验。",
    preferredQualifications: "具备无障碍倡导、社群服务或活动支持经验。",
    benefits: "按小时支付；排班提前四周公布；培训计入工时；交通补贴。",
    skills: ["观众服务", "无障碍", "社群合作", "活动支持"],
    applicationMethod: "internal",
    hiringProcess: "简短申请 → 30 分钟结构化交流 → 场馆介绍。",
    visaSupport: false,
    accessibilitySupport: "申请表可使用文字、音频或视频回答；不要求个人照片。",
    ediStatement: "有残障生活经验的申请者可自愿分享相关经验，但绝非申请要求。",
    featured: false,
  },
];

export const DEMO_RESOURCE = {
  id: "resource-salary-conversation",
  slug: "reading-a-cultural-job-offer",
  titleZh: "读懂一份文化行业录用条件：薪酬之外的七个问题",
  titleEn: "Reading a cultural job offer: seven questions beyond salary",
  excerptZh: "从工时、合同期限、署名权到加班与无障碍安排，建立一份可以实际使用的核对清单。",
  excerptEn:
    "A practical checklist covering hours, contract terms, credit, overtime and accessibility.",
  bodyZh:
    "录用条件不只是一个数字。确认薪酬的计薪周期、税前税后口径与发放方式；核对每周工时、加班补偿和试用期；了解合同期限、续约条件与提前终止安排；确认作品或项目署名、知识产权和作品集使用边界；询问设备、差旅与居家办公成本由谁承担；记录团队能够提供的无障碍安排；最后，把口头承诺写入正式文件。本文是通用职业信息，不构成法律意见。",
  bodyEn:
    "An offer is more than a number. Confirm the pay period and whether figures are gross or net; check weekly hours, overtime and probation; understand the contract term and termination terms; clarify credit, intellectual property and portfolio use; establish who covers equipment, travel and remote-work costs; record accessibility arrangements; and put verbal commitments in writing. This is general career information, not legal advice.",
  author: "艺途编辑部（Demo）",
  publishedAt: "2026-07-16T03:00:00.000Z",
};

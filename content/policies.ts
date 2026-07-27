export type PolicySection = {
  headingZh: string;
  headingEn: string;
  paragraphsZh: string[];
  paragraphsEn: string[];
};

export type PolicyDocument = {
  slug: string;
  titleZh: string;
  titleEn: string;
  summaryZh: string;
  summaryEn: string;
  updated: string;
  sections: PolicySection[];
};

export const POLICY_DRAFT_NOTICE = {
  zh: "通用产品草案：本页面用于说明平台拟采用的产品规则，不构成法律意见。正式上线前必须根据首发司法辖区、业务模式和数据流进行法律审查。",
  en: "General product draft: this page describes intended platform rules and is not legal advice. It must be reviewed for the launch jurisdiction, business model and data flows before production launch.",
};

export const POLICIES: PolicyDocument[] = [
  {
    slug: "eligibility",
    titleZh: "职位发布资格与审核政策",
    titleEn: "Job eligibility and review policy",
    summaryZh: "解释哪些岗位属于平台范围、如何审核，以及被拒绝后的申诉路径。",
    summaryEn: "What belongs on CulturePath, how listings are reviewed and how decisions can be appealed.",
    updated: "2026-07-27",
    sections: [
      {
        headingZh: "1. 行业准入",
        headingEn: "1. Sector eligibility",
        paragraphsZh: [
          "规则 A：属于艺术、文化、创意、博物馆、遗产、图书馆、档案或相关行业的组织，可以发布其真实需要的各类岗位，包括财务、行政、票务、技术与运营。",
          "规则 B：不属于文化行业的组织，只能发布职责本身明确属于艺术、创意或文化职能的岗位。A 与 B 满足任一即可提交人工审核，但不等于自动批准。",
        ],
        paragraphsEn: [
          "Rule A: organizations in arts, culture, creative practice, museums, heritage, libraries, archives or related fields may post any genuine role they need, including finance, administration, ticketing, technical and operations work.",
          "Rule B: organizations outside the cultural sector may only post roles whose work is clearly artistic, creative or cultural. Meeting either rule allows human review; it does not guarantee approval.",
        ],
      },
      {
        headingZh: "2. 不可伪装为职位的机会",
        headingEn: "2. Opportunities that are not jobs",
        paragraphsZh: [
          "志愿者、艺术家征集、驻留、展览开放申请、培训和行业活动必须进入独立的职业发展机会模块，不能与带薪就业职位混合。Beta 阶段该模块默认关闭。",
          "正式就业职位不得无薪，不得要求应聘者支付申请费、押金、培训费或购买与职位无关的服务。",
        ],
        paragraphsEn: [
          "Volunteer roles, artist calls, residencies, exhibition open calls, training and events belong in a separate career-opportunities module and must not be mixed with paid employment. That module is disabled by default during beta.",
          "Employment listings must be paid and must never require candidates to pay application fees, deposits, training charges or unrelated service costs.",
        ],
      },
      {
        headingZh: "3. 审核与风险提示",
        headingEn: "3. Review and risk signals",
        paragraphsZh: [
          "系统会提示缺失薪酬、异常薪酬、可疑域名、重复发布、要求付款、行业相关性不足和可能的排他性措辞。风险提示只辅助管理员，不由 AI 自动作出不可申诉的最终拒绝。",
          "管理员核验组织真实性、职位真实性、薪酬、申请方式与合规内容。批准、要求修改、拒绝或暂停均必须记录理由与操作者。",
        ],
        paragraphsEn: [
          "Automated checks flag missing or unusual pay, suspicious domains, duplicate posts, candidate-payment requests, weak sector relevance and potentially exclusionary wording. These signals assist administrators; AI does not make unappealable final rejections.",
          "Administrators review organization identity, role authenticity, pay, application method and compliance. Approval, change requests, rejection and suspension require a recorded reason and actor.",
        ],
      },
      {
        headingZh: "4. 申诉与复核",
        headingEn: "4. Appeals and review",
        paragraphsZh: [
          "提交者可在收到决定后 30 天内通过工作台申诉，说明事实错误、补充材料或已完成的修改。申诉由未参与原决定的管理员优先复核。",
          "举报方、招聘组织和受影响用户均会收到适当范围内的结果通知，但平台不会披露举报者身份、内部安全信息或第三方隐私资料。",
        ],
        paragraphsEn: [
          "Submitters may appeal within 30 days through their dashboard, identifying factual errors, additional evidence or completed changes. Where possible, an administrator not involved in the original decision reviews the appeal.",
          "Reporters, organizations and affected users receive an appropriately scoped outcome notice, without disclosure of reporter identity, internal security data or third-party private information.",
        ],
      },
    ],
  },
  {
    slug: "pay-transparency",
    titleZh: "薪酬透明政策",
    titleEn: "Pay transparency policy",
    summaryZh: "正式职位必须提供可比较的完整薪酬信息，禁止以“面议”替代。",
    summaryEn: "Paid jobs must disclose complete, comparable compensation information.",
    updated: "2026-07-27",
    sections: [
      {
        headingZh: "1. 必填信息",
        headingEn: "1. Required information",
        paragraphsZh: [
          "每个正式职位必须填写薪酬下限、上限、三字母货币代码和计薪周期（小时、月、年或项目）。下限不得高于上限，“面议”“视经验而定”或只写总收入可能性不能代替完整区间。",
          "招聘方应说明该区间是税前还是税后、是否包含固定津贴，以及自由职业或按项目岗位的交付范围。",
        ],
        paragraphsEn: [
          "Every employment listing must include a minimum, maximum, three-letter currency code and pay period (hour, month, year or project). The minimum cannot exceed the maximum. 'Negotiable', 'depending on experience' or total earning potential cannot replace a complete range.",
          "Employers should state whether figures are gross or net, whether fixed allowances are included, and the deliverable scope for freelance or project work.",
        ],
      },
      {
        headingZh: "2. 公平与异常处理",
        headingEn: "2. Fairness and anomalies",
        paragraphsZh: [
          "区间应反映招聘方愿意为该岗位实际支付的范围。过宽、明显低于适用最低工资或与工时、地区和级别不一致的区间会进入人工复核。",
          "福利、奖金、加班费、差旅和设备支持应与基本薪酬分开描述，不能用不确定的福利抵消不合理的基本薪酬。",
        ],
        paragraphsEn: [
          "The range must reflect what the employer is genuinely prepared to pay. Excessively broad ranges, figures apparently below applicable minimum wage, or pay inconsistent with hours, location or seniority are reviewed manually.",
          "Benefits, bonuses, overtime, travel and equipment support must be described separately from base pay and cannot be used to offset an unreasonable base range.",
        ],
      },
    ],
  },
  {
    slug: "privacy",
    titleZh: "隐私政策",
    titleEn: "Privacy policy",
    summaryZh: "说明平台处理账户、职业档案、申请与审核数据的基本原则。",
    summaryEn: "How the platform handles account, career profile, application and review data.",
    updated: "2026-07-27",
    sections: [
      {
        headingZh: "1. 数据与目的",
        headingEn: "1. Data and purpose",
        paragraphsZh: [
          "平台处理账户标识、登录安全记录、职业档案、简历与作品集、收藏、搜索提醒、申请材料、组织验证资料、招聘团队协作记录、举报、支付元数据和审计日志。数据仅用于提供、保护、审核和改进明确的产品功能。",
          "平台不会出售个人资料，也不会把简历正文、验证文件或申请内容用于无关广告。生产日志不得记录这些敏感正文。",
        ],
        paragraphsEn: [
          "The platform processes account identifiers, sign-in security records, career profiles, resumes and portfolios, saved items, alerts, application materials, organization verification evidence, recruiting collaboration records, reports, payment metadata and audit logs. Data is used only to provide, protect, review and improve defined product functions.",
          "Personal data is not sold. Resume content, verification documents and applications are not used for unrelated advertising and must not be written into production logs.",
        ],
      },
      {
        headingZh: "2. 可见性与访问",
        headingEn: "2. Visibility and access",
        paragraphsZh: [
          "求职者档案默认仅在申请时可见，也可设为私密或对已验证招聘方可搜索。简历和验证材料保存在私有存储中，通过短时、权限校验的服务端访问提供。",
          "招聘方只能查看投递到其所属组织职位的申请；团队内部备注不会向申请者显示。管理员仅在审核、安全、支持或法律义务需要时访问相应数据。",
        ],
        paragraphsEn: [
          "Seeker profiles default to application-only visibility and may be private or searchable by verified recruiters. Resumes and verification evidence use private storage and short-lived, server-authorized access.",
          "Recruiters can view only applications to jobs owned by their organizations. Internal team notes are never shown to applicants. Administrators access relevant data only for review, safety, support or legal obligations.",
        ],
      },
      {
        headingZh: "3. 保留、导出与删除",
        headingEn: "3. Retention, export and deletion",
        paragraphsZh: [
          "用户可以请求导出或删除数据。删除账户后，职业档案和可识别申请资料按既定保留期删除或匿名化；为争议、安全、财务与审计所必需的最小记录可在限定时间内保留。",
          "具体保留期限、跨境传输机制、数据控制者信息与法定权利将在首发市场确定后补充，并接受当地法律审查。",
        ],
        paragraphsEn: [
          "Users may request an export or deletion. After account deletion, career profiles and identifiable application materials are deleted or anonymized according to defined retention periods; minimal records needed for disputes, safety, finance and audit may be retained for a limited period.",
          "Exact retention periods, cross-border transfer mechanisms, controller details and statutory rights will be completed after the launch market is selected and legally reviewed.",
        ],
      },
    ],
  },
  {
    slug: "terms",
    titleZh: "服务条款",
    titleEn: "Terms of service",
    summaryZh: "平台账户、内容、招聘活动与责任边界的产品草案。",
    summaryEn: "Draft terms for accounts, content, recruitment conduct and service boundaries.",
    updated: "2026-07-27",
    sections: [
      {
        headingZh: "1. 账户与授权",
        headingEn: "1. Accounts and authority",
        paragraphsZh: [
          "用户应提供准确资料、保护账户安全，并只在获得授权时代表组织操作。管理员角色不能通过公开注册获得。组织 Owner 对成员邀请、权限和所有权转移负责。",
          "平台可在安全、欺诈、违法、严重违反政策或审核需要时限制、暂停或终止账户，并提供与风险相称的通知与申诉渠道。",
        ],
        paragraphsEn: [
          "Users must provide accurate information, protect account security and act for organizations only when authorized. Administrator roles cannot be obtained through public registration. Organization Owners are responsible for invitations, permissions and ownership transfer.",
          "The platform may restrict, suspend or terminate accounts for security, fraud, illegality, serious policy violations or review needs, with notice and appeal proportionate to the risk.",
        ],
      },
      {
        headingZh: "2. 招聘活动",
        headingEn: "2. Recruiting conduct",
        paragraphsZh: [
          "招聘组织保证职位真实、薪酬准确、具备招聘授权，并遵守适用的劳动、反歧视、隐私、移民和消费者保护法律。不得索取与工作无关的敏感信息或要求应聘者付款。",
          "平台提供信息与工作流，不是用人单位、招聘代理或法律顾问。招聘决定由组织作出，但平台会执行发布、审核和安全规则。",
        ],
        paragraphsEn: [
          "Hiring organizations warrant that roles are genuine, pay is accurate and they are authorized to recruit. They must follow applicable employment, anti-discrimination, privacy, immigration and consumer-protection law. They must not request irrelevant sensitive information or candidate payment.",
          "The platform provides information and workflows; it is not the employer, recruitment agent or legal adviser. Organizations make hiring decisions while the platform enforces publishing, review and safety rules.",
        ],
      },
    ],
  },
  {
    slug: "reporting-appeals",
    titleZh: "举报与申诉流程",
    titleEn: "Reporting and appeals process",
    summaryZh: "如何举报职位或组织、平台如何处理，以及怎样对决定提出复核。",
    summaryEn: "How to report a role or organization, how cases are handled and how to request review.",
    updated: "2026-07-27",
    sections: [
      {
        headingZh: "1. 提交举报",
        headingEn: "1. Submit a report",
        paragraphsZh: [
          "可举报虚假职位、要求付款、歧视或骚扰、冒充组织、可疑链接、隐私违规、薪酬不实或其他安全问题。请提供具体事实与必要证据，不要提交与案件无关的第三方敏感资料。",
          "紧急人身安全事件应优先联系当地紧急服务；本平台举报队列不是紧急响应渠道。",
        ],
        paragraphsEn: [
          "Reports may cover fake jobs, candidate-payment demands, discrimination or harassment, impersonation, suspicious links, privacy violations, inaccurate pay or other safety concerns. Provide specific facts and necessary evidence without unrelated third-party sensitive data.",
          "For immediate danger, contact local emergency services first. The platform report queue is not an emergency channel.",
        ],
      },
      {
        headingZh: "2. 分级处理",
        headingEn: "2. Triage and handling",
        paragraphsZh: [
          "系统记录举报并创建审核案件。高风险案件可先暂停职位以防继续造成损害；管理员随后核验材料、联系相关方，并记录批准、整改、拒绝、暂停或关闭的理由。",
          "平台会限制举报资料的访问，不向被举报方披露举报者身份，除非法律要求或举报者明确同意。",
        ],
        paragraphsEn: [
          "A report creates a moderation case. High-risk content may be temporarily paused to prevent further harm; administrators then verify evidence, contact relevant parties and record reasons for approval, remediation, rejection, suspension or closure.",
          "Access to report data is restricted. Reporter identity is not disclosed to the reported party unless legally required or expressly authorized by the reporter.",
        ],
      },
      {
        headingZh: "3. 申诉",
        headingEn: "3. Appeals",
        paragraphsZh: [
          "受影响的用户或组织可在决定通知中的期限内申诉。申诉应说明争议点、事实错误、补充证据或整改结果。平台记录复核过程和最终理由。",
        ],
        paragraphsEn: [
          "Affected users or organizations may appeal within the period stated in the decision notice. Appeals should identify disputed points, factual errors, new evidence or remediation. The review and final reason are recorded.",
        ],
      },
    ],
  },
];

export function getPolicy(slug: string) {
  return POLICIES.find((policy) => policy.slug === slug);
}

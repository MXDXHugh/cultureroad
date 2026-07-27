const baseUrl = process.env.ACCEPTANCE_BASE_URL ?? "http://localhost:3000";

const checks = [];

async function request(path, options = {}) {
  return fetch(new URL(path, baseUrl), { redirect: "manual", ...options });
}

function assert(condition, name, details = "") {
  if (!condition) throw new Error(`${name}${details ? `: ${details}` : ""}`);
  checks.push(name);
}

function cookieFrom(response) {
  return response.headers.get("set-cookie")?.split(";")[0] ?? "";
}

function formHeaders(cookie = "") {
  return {
    origin: baseUrl,
    ...(cookie ? { cookie } : {}),
    "content-type": "application/x-www-form-urlencoded",
  };
}

function buildJobForm({ organizationId, title, deadline, saveAction = "submit" }) {
  return new URLSearchParams({
    organizationId,
    title,
    functionId: "func-2",
    employmentType: "full_time",
    experienceLevel: "mid",
    vacancyCount: "1",
    country: "中国",
    city: "上海",
    address: "",
    workMode: "hybrid",
    remoteRegions: "",
    weeklyHours: "40",
    salaryMin: "180000",
    salaryMax: "240000",
    currency: "CNY",
    payPeriod: "year",
    benefits: "五险一金、年度学习预算、合理便利安排与带薪休假。",
    contractStartDate: "",
    contractEndDate: "",
    expectedStartDate: "2026-10-01",
    applicationDeadline: deadline,
    summary: "负责推动研究型展览与公共文化项目，从前期研究、预算和排期一直协作到无障碍交付与项目复盘。",
    responsibilities: "统筹项目计划、预算、合同与风险记录；协调策展、艺术家、设计和技术伙伴；维护清晰的双语项目文档。",
    requirements: "具备文化项目制作经验，能够管理多方协作、预算和复杂时间线，并理解平等、多元与无障碍招聘。",
    preferredQualifications: "具有公共项目、数字内容或跨地区合作经验。",
    skills: "展览制作,预算管理,无障碍协作",
    applicationMethod: "internal",
    externalApplicationUrl: "",
    applicationEmail: "",
    contactName: "Demo Recruitment",
    hiringProcess: "材料初审、结构化面试、带薪案例讨论和最终沟通；可申请合理便利安排。",
    accessibilitySupport: "可提供线上面试、实时字幕、文字版问题或延长准备时间。",
    ediStatement: "我们依据岗位相关能力评估申请者，不收集与工作无关的敏感信息。",
    screeningQuestions: "",
    saveAction,
  });
}

async function devSession(role) {
  const response = await request("/api/dev/access", {
    method: "POST",
    headers: {
      origin: baseUrl,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ role }),
  });
  assert(response.status === 303, `建立 ${role} Demo 会话`, `status ${response.status}`);
  const cookie = cookieFrom(response);
  assert(Boolean(cookie), `${role} 会话使用 HttpOnly cookie`);
  return cookie;
}

const home = await request("/");
const homeHtml = await home.text();
assert(home.status === 200, "首页返回 200");
assert(homeHtml.includes("CulturePath"), "首页渲染品牌");
assert(homeHtml.includes("Demo"), "首页渲染明确 Demo 数据");
assert(homeHtml.includes("/jobs?"), "首页搜索连接真实职位路由");

const search = await request("/jobs?q=Demo&workMode=hybrid&sort=newest&page=1");
const searchHtml = await search.text();
assert(search.status === 200, "组合筛选返回 200");
assert(searchHtml.includes('name="q"'), "筛选状态写入表单");
assert(searchHtml.includes('value="Demo"'), "关键词从 URL 恢复");
assert(searchHtml.includes('value="hybrid"'), "工作方式从 URL 恢复");

const detail = await request("/jobs/curatorial-producer-fold-demo");
const detailHtml = await detail.text();
assert(detail.status === 200, "职位详情返回 200");
assert(detailHtml.includes("application/ld+json"), "职位详情包含 JobPosting 结构化数据");
assert(detailHtml.includes("validThrough"), "JobPosting 包含 validThrough");
assert(detailHtml.includes("baseSalary"), "JobPosting 包含薪酬");

const anonymousPrivate = await request("/api/private-files/resumes/not-owned");
assert(anonymousPrivate.status === 401, "匿名私有文件请求被 401 拒绝");

const seekerCookie = await devSession("seeker");
const seekerDashboard = await request("/dashboard/seeker", { headers: { cookie: seekerCookie } });
assert(seekerDashboard.status === 200, "求职者可访问自己的工作台");
const seekerAdmin = await request("/dashboard/admin", { headers: { cookie: seekerCookie } });
assert(
  [307, 308].includes(seekerAdmin.status) && seekerAdmin.headers.get("location")?.endsWith("/forbidden"),
  "非管理员被服务端拒绝后台访问",
  `status ${seekerAdmin.status}`,
);

const savedBeforeResponse = await request("/dashboard/seeker/saved", { headers: { cookie: seekerCookie } });
const savedBeforeHtml = await savedBeforeResponse.text();
const wasSaved = savedBeforeHtml.includes("curatorial-producer-fold-demo");
const save = await request(
  "/api/jobs/job-curatorial-producer/save?returnTo=/dashboard/seeker/saved",
  {
    method: "POST",
    headers: { cookie: seekerCookie, origin: baseUrl },
  },
);
assert(save.status === 303, "求职者可真实收藏职位");
const saved = await request("/dashboard/seeker/saved", { headers: { cookie: seekerCookie } });
const savedHtml = await saved.text();
assert(
  saved.status === 200 && savedHtml.includes("curatorial-producer-fold-demo") !== wasSaved,
  "收藏/取消收藏真实切换数据库状态",
);
const restore = await request(
  "/api/jobs/job-curatorial-producer/save?returnTo=/dashboard/seeker/saved",
  {
    method: "POST",
    headers: { cookie: seekerCookie, origin: baseUrl },
  },
);
assert(restore.status === 303, "验收后恢复收藏初始状态");

const recruiterCookie = await devSession("recruiter");
const recruiterDashboard = await request("/dashboard/recruiter", { headers: { cookie: recruiterCookie } });
assert(recruiterDashboard.status === 200, "招聘方可访问招聘工作台");
const recruiterSeeker = await request("/dashboard/seeker", { headers: { cookie: recruiterCookie } });
assert([307, 308].includes(recruiterSeeker.status), "招聘方不能访问求职者工作台");

const adminCookie = await devSession("admin");
const adminDashboard = await request("/dashboard/admin", { headers: { cookie: adminCookie } });
assert(adminDashboard.status === 200, "管理员后台由服务端角色放行");

const marker = String(Date.now());
const organizationCreate = await request("/api/organizations", {
  method: "POST",
  headers: formHeaders(recruiterCookie),
  body: new URLSearchParams({
    name: `Acceptance Culture Lab ${marker}`,
    nameEn: `Acceptance Culture Lab ${marker}`,
    disciplineId: "disc-2",
    organizationType: "Nonprofit cultural organization",
    sizeBand: "1–10",
    country: "中国",
    city: "上海",
    websiteUrl: "https://example.org/acceptance-culture-lab",
    emailDomain: "example.org",
    summary: "用于本地端到端验收的虚构文化机构，专注研究型展览、公共文化项目和无障碍观众体验，不代表真实合作。",
    mission: "通过透明、尊重劳动且可访问的方式支持当代文化项目与公众参与。",
    accessibilityStatement: "场地与面试流程均可按申请者需要提供合理便利安排。",
    isCulturalSector: "1",
  }),
});
assert(organizationCreate.status === 303, "招聘方创建组织写入数据库");
const organizationLocation = organizationCreate.headers.get("location") ?? "";
const organizationId = new URL(organizationLocation, baseUrl).searchParams.get("organization") ?? "";
assert(Boolean(organizationId), "创建组织返回可继续验证的真实标识");

const recruiterAutosave = await request("/api/jobs/autosave", {
  method: "PUT",
  headers: {
    cookie: recruiterCookie,
    origin: baseUrl,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    organizationId,
    payload: { organizationId, title: `Autosaved role ${marker}` },
  }),
});
assert(recruiterAutosave.status === 200, "招聘方职位表单自动保存写入受保护数据库");
const seekerAutosave = await request("/api/jobs/autosave", {
  method: "PUT",
  headers: {
    cookie: seekerCookie,
    origin: baseUrl,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    organizationId,
    payload: { organizationId, title: "Unauthorized autosave" },
  }),
});
assert(seekerAutosave.status === 403, "求职者不能写入招聘组织职位自动保存");

const unverifiedAttempt = await request("/api/jobs", {
  method: "POST",
  headers: formHeaders(recruiterCookie),
  body: buildJobForm({
    organizationId,
    title: `Unverified Curatorial Role ${marker}`,
    deadline: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  }),
});
assert(
  unverifiedAttempt.status === 303 &&
    (unverifiedAttempt.headers.get("location") ?? "").includes("error="),
  "未验证组织不能直接提交职位审核",
);

const verification = await request(`/api/organizations/${organizationId}/verification`, {
  method: "POST",
  headers: formHeaders(recruiterCookie),
  body: new URLSearchParams({
    organizationId,
    registrationInfo: "这是本地验收使用的虚构组织。管理员可依据测试域名、声明和审计事件完成人工复核。",
    declaration: "on",
  }),
});
assert(verification.status === 303, "招聘方提交组织验证");

const organizationApproval = await request(`/api/admin/organizations/${organizationId}/review`, {
  method: "POST",
  headers: formHeaders(adminCookie),
  body: new URLSearchParams({
    action: "approve",
    reason: "验收流程：测试材料、域名和声明已由管理员人工复核。",
  }),
});
assert(organizationApproval.status === 303, "管理员批准组织验证");

const primaryJobTitle = `Acceptance Curatorial Producer ${marker}`;
const jobCreate = await request("/api/jobs", {
  method: "POST",
  headers: formHeaders(recruiterCookie),
  body: buildJobForm({
    organizationId,
    title: primaryJobTitle,
    deadline: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  }),
});
assert(jobCreate.status === 303, "已验证组织提交职位审核");
const jobLocation = jobCreate.headers.get("location") ?? "";
const jobId = jobLocation.match(/\/jobs\/([^/]+)\/preview/)?.[1] ?? "";
assert(Boolean(jobId), "职位草稿/提交返回真实职位标识");
const jobPreview = await request(`/dashboard/recruiter/jobs/${jobId}/preview`, {
  headers: { cookie: recruiterCookie },
});
assert(jobPreview.status === 200, "招聘方可预览自己组织的职位");

const jobApproval = await request(`/api/admin/jobs/${jobId}/review`, {
  method: "POST",
  headers: formHeaders(adminCookie),
  body: new URLSearchParams({
    action: "approve",
    reason: "验收流程：行业准入、薪酬、截止日期与组织真实性均已人工复核。",
  }),
});
assert(jobApproval.status === 303, "管理员批准后职位发布");
const publicPrimary = await request(`/jobs?q=${encodeURIComponent(primaryJobTitle)}`);
const publicPrimaryHtml = await publicPrimary.text();
assert(publicPrimary.status === 200 && publicPrimaryHtml.includes(primaryJobTitle), "审核后职位进入公开数据库搜索");

const resumeForm = new FormData();
resumeForm.set("name", `Acceptance CV ${marker}`);
resumeForm.set(
  "file",
  new File(
    [new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF")],
    "acceptance-cv.pdf",
    { type: "application/pdf" },
  ),
);
resumeForm.set("isDefault", "on");
const resumeUpload = await request("/api/seeker/resumes", {
  method: "POST",
  headers: { cookie: seekerCookie, origin: baseUrl },
  body: resumeForm,
});
assert(resumeUpload.status === 303, "求职者上传通过 MIME/扩展名/magic bytes 校验的 PDF");
const resumeId = new URL(resumeUpload.headers.get("location") ?? "", baseUrl).searchParams.get("resume") ?? "";
assert(Boolean(resumeId), "私有简历获得不可猜测数据库标识");
const privateResume = await request(`/api/private-files/resumes/${resumeId}`, {
  headers: { cookie: seekerCookie },
});
assert(privateResume.status === 200 && privateResume.headers.get("cache-control")?.includes("no-store"), "本人通过授权路由短时读取私有简历");
const recruiterBeforeApplication = await request(`/api/private-files/resumes/${resumeId}`, {
  headers: { cookie: recruiterCookie },
});
assert(
  recruiterBeforeApplication.status === 403,
  "尚未收到已提交申请的招聘方不能读取求职者简历",
  `status ${recruiterBeforeApplication.status}`,
);

const invalidResumeForm = new FormData();
invalidResumeForm.set("name", "Invalid file");
invalidResumeForm.set("file", new File(["not a pdf"], "invalid.pdf", { type: "text/plain" }));
const invalidResume = await request("/api/seeker/resumes", {
  method: "POST",
  headers: { cookie: seekerCookie, origin: baseUrl },
  body: invalidResumeForm,
});
assert(
  invalidResume.status === 303 && (invalidResume.headers.get("location") ?? "").includes("error="),
  "非法文件被服务端拒绝",
);

const applicationDraft = await request("/api/applications/draft", {
  method: "POST",
  headers: formHeaders(seekerCookie),
  body: new URLSearchParams({
    jobId,
    resumeId,
    coverLetter: "我具备研究型展览与文化项目制作经验，能够管理预算、多方协作和无障碍交付，希望参与这一虚构 Demo 职位的完整验收流程。",
  }),
});
assert(applicationDraft.status === 303, "求职者创建申请草稿");
const applicationLocation = applicationDraft.headers.get("location") ?? "";
const applicationId = applicationLocation.match(/\/applications\/([^/?]+)/)?.[1] ?? "";
assert(Boolean(applicationId), "申请草稿返回真实申请标识");
const applicationPreview = await request(`/dashboard/seeker/applications/${applicationId}`, {
  headers: { cookie: seekerCookie },
});
assert(applicationPreview.status === 200, "求职者提交前可预览申请");
const applicationSubmit = await request(`/api/applications/${applicationId}/submit`, {
  method: "POST",
  headers: { cookie: seekerCookie, origin: baseUrl },
});
assert(applicationSubmit.status === 303, "求职者提交内部申请");
const recruiterAfterApplication = await request(`/api/private-files/resumes/${resumeId}`, {
  headers: { cookie: recruiterCookie },
});
assert(
  recruiterAfterApplication.status === 200,
  "招聘方仅在收到已提交申请后可读取对应简历",
  `status ${recruiterAfterApplication.status}`,
);

const internalNoteText = `INTERNAL-ONLY-${marker}`;
const internalNote = await request(`/api/recruiter/applications/${applicationId}/notes`, {
  method: "POST",
  headers: formHeaders(recruiterCookie),
  body: new URLSearchParams({ body: internalNoteText }),
});
assert(internalNote.status === 303, "招聘团队添加内部备注");
const stageChange = await request(`/api/recruiter/applications/${applicationId}/stage`, {
  method: "POST",
  headers: formHeaders(recruiterCookie),
  body: new URLSearchParams({
    stage: "reviewing",
    reason: "材料已收到，招聘团队正在进行结构化审核。",
  }),
});
assert(
  stageChange.status === 303 && !(stageChange.headers.get("location") ?? "").includes("error="),
  "招聘方移动申请阶段并生成通知事件",
);
const seekerTimeline = await request(`/dashboard/seeker/applications/${applicationId}`, {
  headers: { cookie: `${seekerCookie}; culturepath_locale=en` },
});
const seekerTimelineHtml = await seekerTimeline.text();
assert(seekerTimelineHtml.includes("Under review"), "求职者看到申请状态时间线更新");
assert(!seekerTimelineHtml.includes(internalNoteText), "求职者无法看到招聘内部备注");

const cronSecret = process.env.ACCEPTANCE_CRON_SECRET;
if (cronSecret) {
  const expiringJobTitle = `Acceptance Expiring Producer ${marker}`;
  const deadline = new Date(Date.now() + 12_000);
  const expiringCreate = await request("/api/jobs", {
    method: "POST",
    headers: formHeaders(recruiterCookie),
    body: buildJobForm({
      organizationId,
      title: expiringJobTitle,
      deadline: deadline.toISOString(),
    }),
  });
  const expiringJobId =
    (expiringCreate.headers.get("location") ?? "").match(/\/jobs\/([^/]+)\/preview/)?.[1] ?? "";
  assert(expiringCreate.status === 303 && Boolean(expiringJobId), "创建临近截止的验收职位");
  const expiringApproval = await request(`/api/admin/jobs/${expiringJobId}/review`, {
    method: "POST",
    headers: formHeaders(adminCookie),
    body: new URLSearchParams({
      action: "approve",
      reason: "验收职位：薪酬与组织均合规，用于验证自动过期。",
    }),
  });
  assert(
    expiringApproval.status === 303 &&
      !(expiringApproval.headers.get("location") ?? "").includes("error="),
    "临近截止职位经管理员批准后公开",
  );
  const beforeExpiry = await request(`/jobs?q=${encodeURIComponent(expiringJobTitle)}`);
  const beforeExpiryHtml = await beforeExpiry.text();
  assert(beforeExpiryHtml.includes(expiringJobTitle), "截止前职位出现在有效搜索");
  const waitMs = Math.max(0, deadline.getTime() - Date.now() + 1_200);
  await new Promise((resolve) => setTimeout(resolve, waitMs));
  const cron = await request("/api/cron/run", {
    method: "POST",
    headers: { authorization: `Bearer ${cronSecret}` },
  });
  const cronResult = await cron.json();
  assert(cron.status === 200 && Number(cronResult.expiredJobs) >= 1, "幂等定时任务自动标记到期职位");
  const afterExpiry = await request(`/jobs?q=${encodeURIComponent(expiringJobTitle)}`);
  const afterExpiryHtml = await afterExpiry.text();
  assert(!afterExpiryHtml.includes('<article class="job-card'), "过期职位不再出现在有效职位搜索");
  const expiredPreview = await request(`/dashboard/recruiter/jobs/${expiringJobId}/preview`, {
    headers: { cookie: recruiterCookie },
  });
  const expiredPreviewHtml = await expiredPreview.text();
  assert(expiredPreview.status === 200 && expiredPreviewHtml.includes("expired"), "过期职位保留历史状态且关闭申请");
}

const external = await request("/api/jobs/job-brand-designer/external");
assert([302, 303, 307, 308].includes(external.status), "外部申请入口只执行跳转");
assert(
  external.headers.get("location")?.startsWith("https://"),
  "外部申请跳向清晰的 HTTPS 目标",
);

console.log(`Acceptance checks passed: ${checks.length}`);
for (const check of checks) console.log(`  ✓ ${check}`);

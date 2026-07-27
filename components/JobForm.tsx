import {
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  PAY_PERIODS,
  WORK_MODES,
} from "@/domain/catalog";
import { JobDraftAutosave } from "@/components/JobDraftAutosave";
import type { Locale } from "@/lib/i18n";
import type { TaxonomyOption } from "@/db/repository";

type OrganizationOption = {
  id: string;
  name: string;
  verificationStatus: string;
  disciplineName: string | null;
};

export function JobForm({
  organizations,
  locale,
  error,
  functions,
}: {
  organizations: OrganizationOption[];
  locale: Locale;
  error?: string;
  functions: TaxonomyOption[];
}) {
  const en = locale === "en";
  const label = (zh: string, enText: string) => (en ? enText : zh);

  return (
    <>
      {error && <div className="status-message status-message-error" role="alert">{error}</div>}
      <JobDraftAutosave formId="job-wizard-form" locale={locale} />
      <ol className="wizard-steps" aria-label={label("职位发布步骤", "Job posting steps")}>
        {[
          ["基本信息", "Basics"],
          ["地点与方式", "Location"],
          ["合同与薪酬", "Contract & pay"],
          ["职责与要求", "Role content"],
          ["申请方式", "Application"],
          ["多元与合规", "Access & compliance"],
          ["预览与提交", "Review"],
        ].map(([zh, enText], index) => (
          <li key={zh}><span>{index + 1}</span>{en ? enText : zh}</li>
        ))}
      </ol>
      <form id="job-wizard-form" className="job-wizard" action="/api/jobs" method="post">
        <section className="form-section">
          <div className="form-section-heading">
            <span>01</span>
            <div><h2>{label("基本信息", "Basics")}</h2><p>{label("先确认组织与职位职能。", "Start with the organization and job function.")}</p></div>
          </div>
          <div className="form-field">
            <label htmlFor="organizationId">{label("招聘组织", "Hiring organization")}</label>
            <select id="organizationId" name="organizationId" required>
              {organizations.map((organization) => (
                <option key={organization.id} value={organization.id}>
                  {organization.name} · {organization.disciplineName} · {organization.verificationStatus}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="title">{label("职位标题", "Job title")}</label>
            <input id="title" name="title" minLength={3} maxLength={120} required />
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="functionId">{label("职位职能", "Job function")}</label>
              <select id="functionId" name="functionId" required>
                {functions.map((item) => <option key={item.id} value={item.id}>{en ? item.nameEn : item.nameZh}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="vacancyCount">{label("空缺人数", "Vacancies")}</label>
              <input id="vacancyCount" name="vacancyCount" type="number" min="1" max="100" defaultValue="1" required />
            </div>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <span>02</span>
            <div><h2>{label("地点与工作方式", "Location and work mode")}</h2><p>{label("远程职位也应说明可申请地区。", "Remote roles must state eligible regions.")}</p></div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="country">{label("国家 / 地区", "Country / region")}</label>
              <input id="country" name="country" required />
            </div>
            <div className="form-field">
              <label htmlFor="city">{label("城市", "City")}</label>
              <input id="city" name="city" />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="address">{label("详细地址（可选）", "Street address (optional)")}</label>
            <input id="address" name="address" />
          </div>
          <label className="checkbox-row">
            <input type="checkbox" name="isAddressPublic" />
            <span>{label("在公开职位页显示详细地址", "Show the street address publicly")}</span>
          </label>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="workMode">{label("工作方式", "Work mode")}</label>
              <select id="workMode" name="workMode" required>
                {WORK_MODES.map(([value, zh, enText]) => <option key={value} value={value}>{label(zh, enText)}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="remoteRegions">{label("远程可申请地区", "Eligible remote regions")}</label>
              <input id="remoteRegions" name="remoteRegions" placeholder={label("例如：中国大陆、新加坡", "e.g. Mainland China, Singapore")} />
            </div>
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <span>03</span>
            <div><h2>{label("合同与薪酬", "Contract and pay")}</h2><p>{label("完整薪酬区间是正式职位提交审核的硬性条件。", "A complete pay range is mandatory for review.")}</p></div>
          </div>
          <div className="form-row form-row-3">
            <div className="form-field">
              <label htmlFor="employmentType">{label("工作类型", "Employment type")}</label>
              <select id="employmentType" name="employmentType" required>
                {EMPLOYMENT_TYPES.map(([value, zh, enText]) => <option key={value} value={value}>{label(zh, enText)}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="experienceLevel">{label("经验级别", "Experience level")}</label>
              <select id="experienceLevel" name="experienceLevel" required>
                {EXPERIENCE_LEVELS.map(([value, zh, enText]) => <option key={value} value={value}>{label(zh, enText)}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="weeklyHours">{label("每周工时", "Weekly hours")}</label>
              <input id="weeklyHours" name="weeklyHours" type="number" min="1" max="168" step="0.5" defaultValue="40" required />
            </div>
          </div>
          <div className="form-row form-row-3">
            <div className="form-field">
              <label htmlFor="salaryMin">{label("薪酬下限", "Minimum pay")}</label>
              <input id="salaryMin" name="salaryMin" type="number" min="0" step="0.01" required />
            </div>
            <div className="form-field">
              <label htmlFor="salaryMax">{label("薪酬上限", "Maximum pay")}</label>
              <input id="salaryMax" name="salaryMax" type="number" min="0" step="0.01" required />
            </div>
            <div className="form-field">
              <label htmlFor="currency">{label("币种", "Currency")}</label>
              <select id="currency" name="currency" defaultValue="CNY" required>
                {["CNY", "HKD", "SGD", "USD", "GBP", "EUR"].map((currency) => <option key={currency}>{currency}</option>)}
              </select>
            </div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="payPeriod">{label("计薪周期", "Pay period")}</label>
              <select id="payPeriod" name="payPeriod" required>
                {PAY_PERIODS.map(([value, zh, enText]) => <option key={value} value={value}>{label(zh, enText)}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="applicationDeadline">{label("申请截止时间", "Application deadline")}</label>
              <input id="applicationDeadline" name="applicationDeadline" type="datetime-local" required />
            </div>
          </div>
          <div className="form-row form-row-3">
            <div className="form-field"><label htmlFor="contractStartDate">{label("合同开始", "Contract start")}</label><input id="contractStartDate" name="contractStartDate" type="date" /></div>
            <div className="form-field"><label htmlFor="contractEndDate">{label("合同结束", "Contract end")}</label><input id="contractEndDate" name="contractEndDate" type="date" /></div>
            <div className="form-field"><label htmlFor="expectedStartDate">{label("预计开始", "Expected start")}</label><input id="expectedStartDate" name="expectedStartDate" type="date" /></div>
          </div>
          <div className="form-field"><label htmlFor="benefits">{label("福利", "Benefits")}</label><textarea id="benefits" name="benefits" /></div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <span>04</span>
            <div><h2>{label("职责与要求", "Role content")}</h2><p>{label("只接受受限纯文本；脚本、任意 HTML 与危险嵌入会被移除。", "Restricted plain text only; scripts and arbitrary HTML are removed.")}</p></div>
          </div>
          <div className="form-field"><label htmlFor="summary">{label("职位概述", "Summary")}</label><textarea id="summary" name="summary" minLength={40} required /></div>
          <div className="form-field"><label htmlFor="responsibilities">{label("工作职责", "Responsibilities")}</label><textarea id="responsibilities" name="responsibilities" minLength={40} required /></div>
          <div className="form-field"><label htmlFor="requirements">{label("必备条件", "Essential criteria")}</label><textarea id="requirements" name="requirements" minLength={20} required /></div>
          <div className="form-field"><label htmlFor="preferredQualifications">{label("加分条件", "Desirable criteria")}</label><textarea id="preferredQualifications" name="preferredQualifications" /></div>
          <div className="form-field"><label htmlFor="skills">{label("技能（逗号分隔）", "Skills (comma-separated)")}</label><input id="skills" name="skills" /></div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <span>05</span>
            <div><h2>{label("申请方式与筛选问题", "Application method and questions")}</h2><p>{label("敏感且与工作无关的问题会被拒绝。", "Irrelevant sensitive questions are rejected.")}</p></div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="applicationMethod">{label("申请方式", "Application method")}</label>
              <select id="applicationMethod" name="applicationMethod">
                <option value="internal">{label("平台内部申请", "Internal application")}</option>
                <option value="external_url">{label("外部 URL", "External URL")}</option>
                <option value="email">{label("指定邮箱", "Designated email")}</option>
              </select>
            </div>
            <div className="form-field"><label htmlFor="externalApplicationUrl">{label("外部申请 URL", "External application URL")}</label><input id="externalApplicationUrl" name="externalApplicationUrl" type="url" /></div>
          </div>
          <div className="form-row">
            <div className="form-field"><label htmlFor="applicationEmail">{label("申请邮箱", "Application email")}</label><input id="applicationEmail" name="applicationEmail" type="email" /></div>
            <div className="form-field"><label htmlFor="contactName">{label("联系人", "Contact person")}</label><input id="contactName" name="contactName" /></div>
          </div>
          <label className="checkbox-row"><input type="checkbox" name="isContactPublic" /><span>{label("公开联系人信息", "Show contact information publicly")}</span></label>
          <div className="form-field"><label htmlFor="hiringProcess">{label("招聘流程说明", "Hiring process")}</label><textarea id="hiringProcess" name="hiringProcess" /></div>
          <div className="form-field">
            <label htmlFor="screeningQuestions">{label("筛选问题（每行一个）", "Screening questions (one per line)")}</label>
            <textarea id="screeningQuestions" name="screeningQuestions" placeholder={label("你是否具备该地区合法工作授权？", "Do you have legal authorization to work in this region?")} />
          </div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <span>06</span>
            <div><h2>{label("多元、无障碍与合规", "Equity, accessibility and compliance")}</h2><p>{label("不得要求婚育、宗教、身体照片等无关敏感信息。", "Do not request marital, religious, body-photo or other irrelevant sensitive information.")}</p></div>
          </div>
          <label className="checkbox-row"><input type="checkbox" name="visaSupport" /><span>{label("可能提供签证或工作授权支持", "Visa or work authorization support may be available")}</span></label>
          <div className="form-field"><label htmlFor="accessibilitySupport">{label("无障碍安排", "Recruitment adjustments")}</label><textarea id="accessibilitySupport" name="accessibilitySupport" /></div>
          <div className="form-field"><label htmlFor="ediStatement">{label("平等、多元与包容声明", "Equity, diversity and inclusion statement")}</label><textarea id="ediStatement" name="ediStatement" /></div>
        </section>

        <section className="form-section">
          <div className="form-section-heading">
            <span>07</span>
            <div><h2>{label("预览与提交", "Review and submit")}</h2><p>{label("保存草稿不会公开。提交审核后，由管理员作出最终决定。", "Saving a draft never publishes it. An administrator makes the final review decision.")}</p></div>
          </div>
          <label className="checkbox-row compliance-check">
            <input type="checkbox" name="complianceDeclaration" required />
            <span>{label("我确认职位真实、薪酬准确、不要求应聘者付款，且未索取与工作无关的敏感信息。", "I confirm the role is genuine, pay is accurate, no candidate payment is required, and no irrelevant sensitive information is requested.")}</span>
          </label>
          <div className="form-submit-row">
            <button className="button button-outline" type="submit" name="saveAction" value="draft">{label("保存草稿并预览", "Save draft and preview")}</button>
            <button className="button button-accent" type="submit" name="saveAction" value="submit">{label("提交人工审核", "Submit for human review")}</button>
          </div>
        </section>
      </form>
    </>
  );
}

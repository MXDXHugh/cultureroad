import { ensureDatabase } from "@/db/bootstrap";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SeekerProfilePage({ searchParams }: Props) {
  const [user, { locale }, params] = await Promise.all([
    requireUser("/dashboard/seeker/profile", ["seeker"]),
    getDictionary(),
    searchParams,
  ]);
  const db = await ensureDatabase();
  const profile = await db
    .prepare(
      `SELECT p.display_name AS displayName, s.professional_title AS professionalTitle,
       s.country, s.city, s.bio, s.skills_json AS skillsJson, s.languages_json AS languagesJson,
       s.work_authorization AS workAuthorization, s.available_from AS availableFrom,
       s.website_url AS websiteUrl, s.visibility
       FROM user_profiles p JOIN seeker_profiles s ON s.user_id = p.user_id
       WHERE p.user_id = ?`,
    )
    .bind(user.id)
    .first<{
      displayName: string;
      professionalTitle: string | null;
      country: string | null;
      city: string | null;
      bio: string | null;
      skillsJson: string;
      languagesJson: string;
      workAuthorization: string | null;
      availableFrom: string | null;
      websiteUrl: string | null;
      visibility: string;
    }>();
  const en = locale === "en";
  const saved = params.saved === "1";
  const error = typeof params.error === "string" ? params.error : "";

  return (
    <>
      <header className="dashboard-header">
        <div>
          <p className="section-kicker">Career profile</p>
          <h1>{en ? "Your professional profile" : "职业档案"}</h1>
        </div>
        <p>{en ? "Default visibility: applications only" : "默认可见性：仅申请时可见"}</p>
      </header>
      {saved && <div className="status-message" role="status">{en ? "Profile saved." : "档案已保存。"}</div>}
      {error && <div className="status-message status-message-error" role="alert">{error}</div>}
      <form className="dashboard-form" action="/api/seeker/profile" method="post">
        <section className="form-section">
          <div className="form-section-heading">
            <span>01</span>
            <div>
              <h2>{en ? "Identity and direction" : "身份与职业方向"}</h2>
              <p>{en ? "Use information relevant to your work." : "只填写与职业相关的信息。"}</p>
            </div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="displayName">{en ? "Name" : "姓名"}</label>
              <input id="displayName" name="displayName" defaultValue={profile?.displayName} required />
            </div>
            <div className="form-field">
              <label htmlFor="professionalTitle">{en ? "Professional title" : "职业标题"}</label>
              <input
                id="professionalTitle"
                name="professionalTitle"
                defaultValue={profile?.professionalTitle ?? ""}
                placeholder={en ? "e.g. Curatorial producer" : "例如：策展制作人"}
                required
              />
            </div>
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="country">{en ? "Country / region" : "国家 / 地区"}</label>
              <input id="country" name="country" defaultValue={profile?.country ?? ""} required />
            </div>
            <div className="form-field">
              <label htmlFor="city">{en ? "City" : "城市"}</label>
              <input id="city" name="city" defaultValue={profile?.city ?? ""} />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="bio">{en ? "Professional bio" : "个人简介"}</label>
            <textarea id="bio" name="bio" defaultValue={profile?.bio ?? ""} required />
          </div>
        </section>
        <section className="form-section">
          <div className="form-section-heading">
            <span>02</span>
            <div>
              <h2>{en ? "Skills and availability" : "技能与可入职信息"}</h2>
              <p>{en ? "Comma-separated entries are stored as structured lists." : "使用逗号分隔，服务端会保存为结构化列表。"}</p>
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="skills">{en ? "Skills" : "技能"}</label>
            <input
              id="skills"
              name="skills"
              defaultValue={safeList(profile?.skillsJson).join(", ")}
              placeholder={en ? "Exhibition production, budgeting" : "展览制作，预算管理"}
            />
          </div>
          <div className="form-field">
            <label htmlFor="languages">{en ? "Languages" : "语言"}</label>
            <input
              id="languages"
              name="languages"
              defaultValue={safeList(profile?.languagesJson).join(", ")}
            />
          </div>
          <div className="form-field">
            <label htmlFor="workAuthorization">{en ? "Work authorization" : "工作授权"}</label>
            <input
              id="workAuthorization"
              name="workAuthorization"
              defaultValue={profile?.workAuthorization ?? ""}
            />
          </div>
          <div className="form-row">
            <div className="form-field">
              <label htmlFor="availableFrom">{en ? "Available from" : "可入职时间"}</label>
              <input id="availableFrom" name="availableFrom" type="date" defaultValue={profile?.availableFrom ?? ""} />
            </div>
            <div className="form-field">
              <label htmlFor="websiteUrl">{en ? "Personal website" : "个人网站"}</label>
              <input id="websiteUrl" name="websiteUrl" type="url" defaultValue={profile?.websiteUrl ?? ""} />
            </div>
          </div>
        </section>
        <section className="form-section">
          <div className="form-section-heading">
            <span>03</span>
            <div>
              <h2>{en ? "Visibility" : "档案可见性"}</h2>
              <p>{en ? "Choose the narrowest access that works for you." : "请选择满足需要的最小可见范围。"}</p>
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="visibility">{en ? "Profile visibility" : "档案可见范围"}</label>
            <select id="visibility" name="visibility" defaultValue={profile?.visibility ?? "applications_only"}>
              <option value="private">{en ? "Private" : "私密"}</option>
              <option value="applications_only">{en ? "Visible only with applications" : "仅申请时可见"}</option>
              <option value="verified_recruiters">{en ? "Searchable by verified recruiters" : "已验证招聘方可搜索"}</option>
            </select>
          </div>
        </section>
        <button className="button button-accent" type="submit">{en ? "Save profile" : "保存档案"}</button>
      </form>
    </>
  );
}

function safeList(value?: string | null): string[] {
  try {
    const parsed = JSON.parse(value ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

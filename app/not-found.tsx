import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main id="main-content" className="page-shell">
      <div className="container empty-state">
        <p className="section-kicker">404 / Not found</p>
        <h1>这页内容不存在或已永久下线。</h1>
        <p>已归档职位会保留明确状态；永久删除的内容不会被软跳转到首页。</p>
        <Link className="button button-dark" href="/jobs">
          浏览公开职位
        </Link>
      </div>
    </main>
  );
}

import json
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:4189"
coverage = []
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={"width": 1440, "height": 950}, accept_downloads=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(f"{BASE}/materials", wait_until="networkidle")
    rail = page.locator(".strata-rail")
    assert rail.get_by_role("link").count() == 5
    assert rail.get_by_role("link", name="项目库", exact=True).count() == 1
    coverage.append("five navigation items")

    page.goto(f"{BASE}/preferences", wait_until="networkidle")
    assert "pref=open" in page.url
    drawer = page.get_by_role("dialog", name="推荐设置")
    drawer.wait_for()
    drawer.get_by_role("button", name="北京", exact=True).click()
    include = drawer.locator("input[placeholder='回车添加']").first
    include.fill("验收关键词")
    include.press("Enter")
    include.fill("验收关键词")
    include.press("Enter")
    assert drawer.get_by_text("验收关键词", exact=True).count() == 1
    drawer.get_by_role("button", name="关闭", exact=True).click()
    page.get_by_role("alertdialog").wait_for()
    page.get_by_role("button", name="继续编辑", exact=True).click()
    drawer.get_by_role("button", name="保存偏好", exact=True).click()
    drawer.get_by_role("button", name="已保存", exact=True).wait_for()
    drawer.get_by_role("button", name="关闭", exact=True).click()
    coverage.append("preference redirect, chips, dirty close, save")

    page.goto(f"{BASE}/jobs?focus=10000000-0000-4000-8000-000000000002", wait_until="networkidle")
    deep_link = page.get_by_role("complementary", name="岗位详情")
    deep_link.wait_for()
    assert deep_link.get_by_text("数据产品经理（指标体系）", exact=True).count() == 1
    deep_link.get_by_role("button", name="关闭详情", exact=True).click()
    page.goto(f"{BASE}/jobs", wait_until="networkidle")
    for label in ["推荐岗位", "感兴趣", "已投递", "不合适"]:
        assert page.get_by_role("tab", name=label, exact=False).count() == 1
    search = page.get_by_role("textbox", name="搜索岗位")
    search.fill("北辰")
    assert page.get_by_text("AI 产品经理（Agent 评测）", exact=True).count() == 1
    assert page.get_by_text("商业分析师（增长方向）", exact=True).count() == 0
    search.fill("")
    page.get_by_text("AI 产品经理（Agent 评测）", exact=True).click()
    details = page.get_by_role("complementary", name="岗位详情")
    details.wait_for()
    details.get_by_role("button", name="感兴趣", exact=True).click()
    page.get_by_role("dialog").get_by_role("button", name="确认", exact=True).click()
    page.get_by_role("dialog").wait_for(state="hidden")
    assert page.get_by_text("AI 产品经理（Agent 评测）", exact=True).count() == 2
    page.reload(wait_until="networkidle")
    assert page.get_by_text("AI 产品经理（Agent 评测）", exact=True).count() == 0
    coverage.append("tabs, filters, desktop detail, sticky feedback then refresh")

    rail.get_by_role("button", name="设置", exact=True).click()
    settings = page.get_by_role("dialog", name="设置")
    settings.get_by_role("button", name="个人空间", exact=False).click()
    page.keyboard.press("Escape")
    assert rail.get_by_role("link", name="岗位流", exact=True).count() == 0
    assert rail.get_by_role("link", name="历史对话", exact=True).count() == 0
    page.goto(f"{BASE}/jobs", wait_until="networkidle")
    assert page.url.endswith("/materials")
    page.goto(f"{BASE}/", wait_until="networkidle")
    assert page.url.endswith("/materials")
    coverage.append("work mode, hidden navigation, route and restore fallback")

    rail.get_by_role("button", name="设置", exact=True).click()
    settings = page.get_by_role("dialog", name="设置")
    settings.get_by_label("项目库", exact=True).uncheck()
    page.keyboard.press("Escape")
    page.get_by_role("button", name="调整上下文", exact=True).click()
    context_dialog = page.get_by_role("dialog", name="本次上下文")
    context_dialog.wait_for()
    assert context_dialog.get_by_text("素材故事", exact=True).count() == 0
    assert context_dialog.get_by_text("岗位", exact=True).count() == 0
    context_dialog.get_by_role("button", name="关闭", exact=True).click()
    coverage.append("AI context follows hidden modules")

    rail.get_by_role("button", name="设置", exact=True).click()
    settings = page.get_by_role("dialog", name="设置")
    settings.get_by_role("button", name="恢复默认", exact=True).click()
    settings.get_by_role("button", name="数据管理", exact=True).click()
    with page.expect_download() as download_info:
        settings.get_by_role("button", name="导出 JSON", exact=True).click()
    download = download_info.value
    assert download.suggested_filename.startswith("strata-export-")
    data = json.loads(Path(download.path()).read_text())
    assert set(data["data"]) == {"jobs", "feedback_events", "preferences", "materials", "interview_questions", "inspirations", "conversations", "resume_strategy_reports"}
    assert "model_usage_requests" not in data["data"]
    settings.get_by_role("button", name="AI 设置", exact=True).click()
    assert settings.get_by_text("fake-provider", exact=True).count() == 1
    settings.get_by_role("button", name="关于", exact=True).click()
    assert settings.get_by_text("长期职业资产积累与管理工作台", exact=True).count() == 1
    page.keyboard.press("Escape")
    coverage.append("settings groups, export, AI read-only, about")

    mobile = browser.new_context(viewport={"width": 390, "height": 844})
    m = mobile.new_page()
    m.goto(f"{BASE}/jobs", wait_until="networkidle")
    assert m.get_by_role("complementary", name="岗位详情").count() == 0
    m.get_by_role("button", name="展开详情", exact=True).first.click()
    assert m.get_by_role("button", name="收起详情", exact=True).count() == 1
    assert m.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
    coverage.append("mobile inline details and no overflow")
    assert not errors, errors
    browser.close()
print(json.dumps({"ok": True, "coverage": coverage}, ensure_ascii=False))

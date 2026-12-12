import os

from playwright.sync_api import sync_playwright


BASE_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:4187")


def main():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        attempts = []

        def handler(route):
            attempts.append(1)
            if len(attempts) == 1:
                route.fulfill(status=500, content_type="application/json", body='{"error":"fake feedback failure"}')
            else:
                route.fulfill(status=201, content_type="application/json", body='{"id":"fake-event","ok":true}')

        page.route("**/api/jobs/*/feedback", handler)
        page.goto(f"{BASE_URL}/jobs")
        page.get_by_role("button", name="查看岗位：", exact=False).first.click()
        page.get_by_role("complementary", name="岗位详情").get_by_role("button", name="感兴趣", exact=True).click()
        page.get_by_role("button", name="确认", exact=True).click()
        alert = page.get_by_role("alert")
        alert.wait_for(timeout=10000)
        assert "500" in alert.text_content()
        assert page.get_by_role("dialog").count() == 1
        page.get_by_role("button", name="确认", exact=True).click()
        page.get_by_role("dialog").wait_for(state="hidden", timeout=10000)
        assert not errors, errors
        print('{"ok":true,"coverage":["feedback error visible","retry succeeds","no unhandled rejection"]}')


if __name__ == "__main__":
    main()

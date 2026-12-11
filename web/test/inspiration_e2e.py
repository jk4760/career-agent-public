import json
import os
import time
import urllib.request
import uuid

from playwright.sync_api import sync_playwright


if os.environ.get("NEXTCAREER_E2E") != "1":
    raise SystemExit("Set NEXTCAREER_E2E=1 explicitly; this test writes and deletes a record in the configured real database")

BASE_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:4187")
API_BASE = os.environ.get("E2E_API_BASE", "http://127.0.0.1:3001/api")
TITLE = f"灵感真实验收-{uuid.uuid4()}"
BODY = "仅用于真实环境端到端验收，完成后自动清理。"
record_id = None


def api(path, method="GET", payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    request = urllib.request.Request(
        f"{API_BASE}{path}",
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        return json.load(response)


def find_record():
    matches = [item for item in api("/inspirations") if item["title"] == TITLE]
    return matches[0] if matches else None


def text_content(node):
    if not isinstance(node, dict):
        return ""
    own = node.get("text", "") if isinstance(node.get("text"), str) else ""
    return own + "".join(text_content(child) for child in node.get("content", []))


def wait_for_record():
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        record = find_record()
        if record and text_content(record["content"]) == BODY:
            return record
        time.sleep(0.25)
    raise AssertionError("Record with complete title and body was not saved")


try:
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        try:
            initial_list = []

            def delay_initial_list(route):
                if not initial_list:
                    initial_list.append(True)
                    time.sleep(1)
                route.continue_()

            page.route("**/api/inspirations", delay_initial_list)
            page.goto(f"{BASE_URL}/inspirations")
            page.get_by_role("button", name="新建灵感", exact=True).first.click()
            page.get_by_role("textbox", name="灵感标题").fill(TITLE)
            page.locator('[aria-label="灵感正文"]:visible').fill(BODY)
            page.locator('span:visible:text("已自动保存")').first.wait_for(timeout=15000)
            saved = wait_for_record()
            record_id = saved["id"]

            page.reload()
            page.get_by_text(TITLE, exact=True).first.wait_for(timeout=15000)
            updated_body = BODY + " 保存失败重试后仍保留。"
            attempts = []

            def fail_first_update(route):
                if route.request.method == "POST" and not attempts:
                    attempts.append(1)
                    route.fulfill(status=500, content_type="application/json", body='{"error":"fake autosave failure"}')
                else:
                    route.continue_()

            page.route("**/api/inspirations", fail_first_update)
            page.locator('[aria-label="灵感正文"]:visible').fill(updated_body)
            retry = page.get_by_role("button", name="重试", exact=True)
            retry.wait_for(timeout=15000)
            assert page.locator('[aria-label="灵感正文"]:visible').inner_text() == updated_body
            retry.click()
            page.locator('span:visible:text("已自动保存")').first.wait_for(timeout=15000)
            deadline = time.monotonic() + 15
            while time.monotonic() < deadline:
                record = find_record()
                if record and text_content(record["content"]) == updated_body:
                    break
                time.sleep(0.25)
            assert find_record() and text_content(find_record()["content"]) == updated_body

            page.get_by_role("button", name="删除灵感", exact=True).click()
            dialog = page.get_by_role("alertdialog")
            dialog.get_by_role("button", name="删除", exact=True).click()
            deadline = time.monotonic() + 15
            while find_record() and time.monotonic() < deadline:
                time.sleep(0.25)
            assert find_record() is None, "Record still exists after UI deletion"
            record_id = None
            print(json.dumps({"ok": True, "coverage": ["create", "autosave", "database read", "reload", "delete"]}, ensure_ascii=False))
        except Exception:
            page.screenshot(path="/tmp/nextcareer-inspiration-e2e-failure.png", full_page=True)
            raise
        finally:
            browser.close()
finally:
    if not record_id:
        try:
            leftover = find_record()
            record_id = leftover["id"] if leftover else None
        except Exception:
            record_id = None
    if record_id:
        api(f"/inspirations/{record_id}", method="DELETE")

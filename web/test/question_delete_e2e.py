import datetime
import json
import os
import urllib.error
import urllib.request
import uuid

from playwright.sync_api import sync_playwright


if os.environ.get("NEXTCAREER_E2E") != "1":
    raise SystemExit("Set NEXTCAREER_E2E=1 explicitly; this test writes and deletes a record in the configured real database")

BASE_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:4187")
API_BASE = os.environ.get("E2E_API_BASE", "http://127.0.0.1:3001/api")
QUESTION_ID = str(uuid.uuid4())
QUESTION = f"问题删除真实验收-{uuid.uuid4()}"


def api(path, method="GET", payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    request = urllib.request.Request(
        f"{API_BASE}{path}", data=data, method=method,
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=10) as response:
        return json.load(response)


def exists():
    return any(item["id"] == QUESTION_ID for item in api("/questions"))


try:
    api("/questions", "POST", {
        "id": QUESTION_ID,
        "category": "行为面",
        "question": QUESTION,
        "answerDraft": "虚构回答，仅用于删除验收。",
        "linkedMaterialId": None,
        "confidence": None,
        "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    })
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 900})
        errors = []
        attempts = []
        page.on("pageerror", lambda error: errors.append(str(error)))

        def fail_first_delete(route):
            if route.request.method == "DELETE" and not attempts:
                attempts.append(1)
                route.fulfill(status=500, content_type="application/json", body='{"error":"fake delete failure"}')
            else:
                route.continue_()

        page.route(f"**/api/questions/{QUESTION_ID}", fail_first_delete)
        page.goto(f"{BASE_URL}/questions?focus={QUESTION_ID}")
        page.get_by_role("button", name="删除当前问题", exact=True).wait_for(timeout=15000)
        page.screenshot(path="/tmp/nextcareer-question-delete-visible.png", full_page=True)
        page.get_by_role("button", name="删除当前问题", exact=True).click()
        dialog = page.get_by_role("alertdialog")
        dialog.get_by_role("button", name="删除", exact=True).click()
        dialog.get_by_role("alert").wait_for(timeout=10000)
        assert "问题仍保留" in dialog.get_by_role("alert").text_content()
        assert exists()
        dialog.get_by_role("button", name="重试删除", exact=True).click()
        dialog.wait_for(state="hidden", timeout=10000)
        assert not exists()
        assert not errors, errors
        browser.close()
        print(json.dumps({"ok": True, "coverage": ["visible delete", "delete failure stays visible", "retry deletes", "database removed"]}, ensure_ascii=False))
finally:
    try:
        if exists():
            api(f"/questions/{QUESTION_ID}", "DELETE")
    except (urllib.error.URLError, urllib.error.HTTPError):
        pass

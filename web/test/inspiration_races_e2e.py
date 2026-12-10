import asyncio
import json
import os
import urllib.request
import uuid

from playwright.async_api import async_playwright


BASE_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:4187")
API_BASE = os.environ.get("E2E_API_BASE", "http://127.0.0.1:3001/api")
PREFIX = "竞态测试-"


def api_sync(path, method="GET", payload=None):
    data = None if payload is None else json.dumps(payload).encode()
    request = urllib.request.Request(
        f"{API_BASE}{path}",
        data=data,
        method=method,
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(request, timeout=15) as response:
        return json.load(response)


async def api(path, method="GET", payload=None):
    return await asyncio.to_thread(api_sync, path, method, payload)


async def cleanup():
    for item in await api("/inspirations"):
        if item["title"].startswith(PREFIX):
            await api(f"/inspirations/{item['id']}", method="DELETE")


def doc(text):
    return {"type": "doc", "content": [{"type": "paragraph", "content": [{"type": "text", "text": text}]}]}


async def create(title, text="旧版本"):
    return await api("/inspirations", "POST", {"id": str(uuid.uuid4()), "title": title, "content": doc(text)})


async def find(title):
    return next((item for item in await api("/inspirations") if item["title"] == title), None)


async def new_draft(page, title, text):
    await page.get_by_role("button", name="新建灵感", exact=True).first.click()
    await page.get_by_role("textbox", name="灵感标题").fill(title)
    await page.locator('[aria-label="灵感正文"]:visible').fill(text)


async def delete_current(page):
    await page.get_by_role("button", name="更多操作", exact=True).click()
    await page.get_by_role("button", name="删除灵感", exact=True).click()
    await page.get_by_role("alertdialog").get_by_role("button", name="删除", exact=True).click()


async def wait_for_record(title, present=True):
    for _ in range(150):
        record = await find(title)
        if (record is not None) == present:
            return record
        await asyncio.sleep(0.1)
    raise AssertionError(f"Record state did not reach present={present}: {title}")


async def test_insert_inflight_delete(page):
    inserted = asyncio.Event()
    release = asyncio.Event()
    handled = asyncio.Event()

    async def handler(route):
        response = await route.fetch()
        inserted.set()
        await release.wait()
        await route.fulfill(response=response)
        handled.set()

    title = f"{PREFIX}创建在途删除"
    await page.route("**/api/inspirations", handler)
    await page.goto(f"{BASE_URL}/inspirations")
    await new_draft(page, title, "响应在途正文")
    await inserted.wait()
    await delete_current(page)
    release.set()
    await handled.wait()
    await page.unroute("**/api/inspirations", handler)
    await wait_for_record(title, present=False)
    await page.reload()
    assert not await page.get_by_text(title, exact=True).count()


async def test_initial_merge(page):
    old_response = asyncio.Event()
    release = asyncio.Event()
    handled = asyncio.Event()

    async def handler(route):
        if route.request.method != "GET":
            await route.continue_()
            return
        response = await route.fetch()
        old_response.set()
        await release.wait()
        await route.fulfill(response=response)
        handled.set()

    title = f"{PREFIX}初次旧列表合并"
    await page.route("**/api/inspirations", handler)
    await page.goto(f"{BASE_URL}/inspirations")
    await new_draft(page, title, "新保存正文")
    await wait_for_record(title)
    release.set()
    await handled.wait()
    await page.unroute("**/api/inspirations", handler)
    await page.get_by_text(title, exact=True).first.wait_for(timeout=15000)
    await page.reload()
    await page.get_by_text(title, exact=True).first.wait_for(timeout=15000)
    assert await find(title)


async def test_initial_deleted_merge(page):
    title = f"{PREFIX}初次旧列表已删除"
    created = await create(title)
    old_response = asyncio.Event()
    release = asyncio.Event()
    handled = asyncio.Event()

    async def handler(route):
        if route.request.method != "GET":
            await route.continue_()
            return
        response = await route.fetch()
        old_response.set()
        await release.wait()
        await route.fulfill(response=response)
        handled.set()

    await page.route("**/api/inspirations", handler)
    await page.goto(f"{BASE_URL}/inspirations")
    await api(f"/inspirations/{created['id']}", method="DELETE")
    await wait_for_record(title, present=False)
    release.set()
    await handled.wait()
    await page.unroute("**/api/inspirations", handler)
    assert not await page.get_by_text(title, exact=True).count()
    assert not await find(title)


async def test_conflict_load_remote(page):
    title = f"{PREFIX}冲突加载远端"
    created = await create(title, "本地 v1")
    await page.goto(f"{BASE_URL}/inspirations")
    await page.get_by_text(title, exact=True).first.wait_for(timeout=15000)
    await page.get_by_role("textbox", name="灵感标题").fill(f"{title}·本地旧修改")
    await api("/inspirations", "POST", {"id": created["id"], "title": f"{title}·远端 v2", "content": doc("远端 v2 正文"), "expectedVersion": 1})
    await page.get_by_role("button", name="查看冲突", exact=True).wait_for(timeout=15000)
    assert (await find(f"{title}·远端 v2"))["version"] == 2
    await page.get_by_role("button", name="查看冲突", exact=True).click()
    await page.get_by_role("button", name="加载远端并保留本地副本", exact=True).click()
    await wait_for_record(f"{title}·本地旧修改（本地副本）")
    assert (await find(f"{title}·远端 v2"))["version"] == 2
    await page.get_by_text(f"{title}·远端 v2", exact=True).first.wait_for(timeout=15000)


async def test_conflict_overwrite(page):
    title = f"{PREFIX}冲突显式覆盖"
    created = await create(title, "本地 v1")
    await page.goto(f"{BASE_URL}/inspirations")
    await page.get_by_text(title, exact=True).first.wait_for(timeout=15000)
    local_title = f"{title}·本地覆盖"
    await page.get_by_role("textbox", name="灵感标题").fill(local_title)
    await api("/inspirations", "POST", {"id": created["id"], "title": f"{title}·远端 v2", "content": doc("远端 v2 正文"), "expectedVersion": 1})
    await page.get_by_role("button", name="查看冲突", exact=True).wait_for(timeout=15000)
    await page.get_by_role("button", name="查看冲突", exact=True).click()
    await page.get_by_role("button", name="用我的内容覆盖远端", exact=True).click()
    current = await wait_for_record(local_title)
    assert current["version"] == 3


async def main():
    await cleanup()
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        page = await browser.new_page(viewport={"width": 1280, "height": 800})
        try:
            for scenario in [
                test_insert_inflight_delete,
                test_initial_merge,
                test_initial_deleted_merge,
                test_conflict_load_remote,
                test_conflict_overwrite,
            ]:
                await scenario(page)
                print(json.dumps({"ok": True, "scenario": scenario.__name__}, ensure_ascii=False))
        finally:
            await browser.close()
            await cleanup()


if __name__ == "__main__":
    asyncio.run(main())

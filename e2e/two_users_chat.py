"""End-to-end check of the normal `npm run dev` setup.

Two separate browsers (like two people on two devices) each register a new account,
one starts a chat with the other, and both send and receive messages in real time.
Run with the app already started via `npm run dev` (client on http://localhost:5173).
"""
import os
import sys
import time
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('BASE_URL', 'http://localhost:5173')
RUN = str(int(time.time()))[-6:]
USERS = [
    {'name': 'Test Alpha', 'email': f'alpha{RUN}@e2e.test', 'phone': f'+92300{RUN}1'[:14], 'password': 'Passw0rd!e2e'},
    {'name': 'Test Bravo', 'email': f'bravo{RUN}@e2e.test', 'phone': f'+92301{RUN}2'[:14], 'password': 'Passw0rd!e2e'},
]


def register(page, u):
    page.goto(BASE + '/register')
    for field in ('name', 'email', 'phone', 'password'):
        page.locator(f'input[name="{field}"]').fill(u[field])
    page.locator('input[name="confirmPassword"]').fill(u['password'])
    page.get_by_role('button', name='Create account').click()
    page.wait_for_selector('text=No chats yet', timeout=30000)
    # the socket must connect (the welcome pane says so)
    expect(page.get_by_text('🟢 Connected').first).to_be_visible(timeout=30000)


def send(page, text):
    box = page.locator('textarea[placeholder="Type a message"]')
    box.click()
    box.fill(text)
    page.keyboard.press('Enter')


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        logs = []
        pages = []
        for u in USERS:
            ctx = browser.new_context()  # separate cookies = separate person
            pg = ctx.new_page()
            pg.on('console', lambda m, n=u['name']: logs.append(f'[{n}] {m.type}: {m.text}'))
            pages.append(pg)
        a, b = pages
        try:
            register(a, USERS[0])
            register(b, USERS[1])
            print('both registered and connected')

            a.locator('[aria-label="New chat"]:visible').first.click()
            search = a.locator('input[placeholder="Search name, username, email or phone"]')
            search.fill('Bravo')
            a.locator('button', has_text=USERS[1]['name']).first.click(timeout=15000)

            send(a, 'hello from alpha')
            expect(a.locator('[data-mid]', has_text='hello from alpha')).to_be_visible(timeout=20000)
            # no error toast on the sender
            if a.get_by_text('Connection problem').count():
                raise AssertionError('sender saw "Connection problem"')

            # receiver gets it in real time
            row = b.locator('div[role="button"]', has=b.get_by_text(USERS[0]['name'], exact=True)).first
            row.wait_for(timeout=20000)
            row.click()
            expect(b.locator('[data-mid]', has_text='hello from alpha')).to_be_visible(timeout=20000)

            send(b, 'hi alpha, bravo here')
            expect(a.locator('[data-mid]', has_text='hi alpha, bravo here')).to_be_visible(timeout=20000)
            print('PASS: two users chatted in real time through the Vite dev server')
        except Exception:
            for i, pg in enumerate(pages):
                pg.screenshot(path=f'e2e-failure-{i}.png', full_page=True)
            print('\n'.join(logs[-60:]))
            raise
        finally:
            browser.close()


if __name__ == '__main__':
    sys.exit(main())

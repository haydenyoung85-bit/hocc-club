#!/usr/bin/env python3
"""Lightweight checks for the club website. Run from the site folder."""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
errors = []

def fail(msg):
    errors.append(msg)

def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()

# Content file
try:
    data = json.load(open("content/site.json", encoding="utf-8"))
except Exception as e:
    fail("content/site.json is not valid JSON: %s" % e)
    data = {}

home = data.get("home") or {}
if home.get("heroButtonText") != "REGISTER":
    fail("home.heroButtonText should be REGISTER, got %r" % home.get("heroButtonText"))
if (data.get("settings") or {}).get("headerButtonText") != "REGISTER":
    fail("settings.headerButtonText should stay REGISTER")
if (data.get("registration") or {}).get("enabled") is not False:
    fail("registration.enabled should stay false")
past_note = ((data.get("carShow") or {}).get("pastNote") or "")
if "not open yet" not in past_note.lower() and "check back" not in past_note.lower():
    fail("car show past note should still say registration is not open yet")

# Public pages: absolute social image, relative internal links
html_files = [fn for fn in os.listdir(".") if fn.endswith(".html")]
for fn in html_files:
    text = read(fn)
    if 'property="og:image"' in text:
        if 'content="https://hocc.club/images/42bc1aed-CS-1.jpg"' not in text:
            fail("%s og:image is not the absolute hocc.club URL" % fn)
        if re.search(r'property="og:image" content="images/', text):
            fail("%s still has a relative og:image" % fn)
    if 'href="/' in text or 'src="/' in text:
        fail("%s uses a leading-slash path" % fn)

# robots and sitemap
if not os.path.isfile("robots.txt"):
    fail("robots.txt is missing")
else:
    robots = read("robots.txt")
    if "Disallow: /admin" not in robots:
        fail("robots.txt should disallow /admin")
    if "members.html" not in robots:
        fail("robots.txt should exclude the members page")
    if "Sitemap: https://hocc.club/sitemap.xml" not in robots:
        fail("robots.txt should point at the sitemap")
    if "Disallow: /members\n" in robots or robots.strip().endswith("Disallow: /members"):
        fail("robots.txt should not disallow the /members prefix, which would also hide the old signup redirect")

if not os.path.isfile("sitemap.xml"):
    fail("sitemap.xml is missing")
else:
    sm = read("sitemap.xml")
    for loc in [
        "https://hocc.club/",
        "https://hocc.club/about.html",
        "https://hocc.club/events.html",
        "https://hocc.club/car-show.html",
        "https://hocc.club/gallery.html",
        "https://hocc.club/for-sale.html",
        "https://hocc.club/apparel.html",
        "https://hocc.club/contact.html",
        "https://hocc.club/membership.html",
        "https://hocc.club/charities.html",
    ]:
        if loc not in sm:
            fail("sitemap.xml is missing %s" % loc)
    for banned in ["/admin", "members.html", "thanks"]:
        if banned in sm:
            fail("sitemap.xml should not include %s" % banned)

# Old Squarespace addresses and the existing members signup redirect
redirects = {
    "upcoming-events/index.html": "../events.html",
    "upcoming-events.html": "events.html",
    "2026-car-show-registration/index.html": "../car-show.html",
    "2026-car-show-registration.html": "car-show.html",
    "store/index.html": "../apparel.html",
    "store.html": "apparel.html",
    "newsletter/index.html": "../members.html",
    "newsletter.html": "members.html",
    "meeting-minutes/index.html": "../members.html",
    "meeting-minutes.html": "members.html",
    "members-sign-up-block-page.html": "members.html#signup",
    "members-sign-up-block-page/index.html": "../members.html#signup",
    "members/index.html": "../members.html",
}
for path, target in redirects.items():
    if not os.path.isfile(path):
        fail("missing redirect page %s" % path)
        continue
    text = read(path)
    if target not in text:
        fail("%s should send visitors to %s" % (path, target))

# Date reload safeguard
site_js = read("site.js")
if "watchCentralDateChange" not in site_js or "pageBusyForReload" not in site_js:
    fail("site.js should defer the overnight reload while a form is in use")
if "location.reload()" in site_js and "pageBusyForReload" not in site_js:
    fail("site.js still reloads without checking for unsaved form input")
admin_js = read("admin/admin.js")
if "S.dirty" not in admin_js or "watchAdminDate" not in admin_js:
    fail("admin.js should skip the overnight reload while edits are unsaved")
if "files/members/" in admin_js:
    fail("admin.js should never write member files into the public website folder")
if "That file is too big. Members Only files must stay private, so please use a file under 3 MB, or paste a private https link instead." not in admin_js:
    fail("admin.js should show the plain-English 3 MB member-file message")
if "memberFileTooBig" not in admin_js:
    fail("admin.js should reject member files over 3 MB before saving anything")

if errors:
    print("FAILED")
    for e in errors:
        print(" -", e)
    sys.exit(1)
print("All site checks passed")

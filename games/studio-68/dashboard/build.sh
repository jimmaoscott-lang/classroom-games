#!/bin/bash
# Builds the teacher dashboard page: dashboard/index.html (served from GitHub)
# and apps-script/Dashboard.html (the backup copy pasted into Apps Script).
cd "$(dirname "$0")"
{
cat <<'HEAD'
<!DOCTYPE html>
<!-- STUDIO68_DASHBOARD -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base target="_top">
<title>Studio '68 Teacher Dashboard</title>
<link href="https://fonts.googleapis.com/css2?family=Righteous&family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
HEAD
sed -n '/<style>/,/<\/style>/p' mockup.html
echo '</head>'
echo '<body>'
cat src/body.html
echo '<script>'
cat src/guide.js src/app.js
echo '</script>'
echo '</body>'
echo '</html>'
} > index.html
cp index.html ../apps-script/Dashboard.html
echo "built index.html ($(wc -c < index.html) bytes) and apps-script/Dashboard.html"

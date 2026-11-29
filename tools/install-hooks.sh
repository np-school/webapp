#!/bin/sh
# ติดตั้ง pre-commit hook ในเครื่อง (hook ไม่ติดไปกับ git clone ต้องรันเองทุกเครื่อง)
# หมายเหตุ: ข้ามได้ด้วย git commit --no-verify — ตัวที่เชื่อถือได้จริงคือ GitHub Actions (css-guard.yml)
set -e
cd "$(dirname "$0")/.."
HOOK=.git/hooks/pre-commit
cat > "$HOOK" <<'H'
#!/bin/sh
node tools/check-css-vars.js && node tools/check-css-guard.js
H
chmod +x "$HOOK"
echo "ติดตั้ง pre-commit hook แล้ว ($HOOK)"
